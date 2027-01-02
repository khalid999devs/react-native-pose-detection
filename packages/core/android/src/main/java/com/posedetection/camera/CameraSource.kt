package com.posedetection.camera

import android.content.Context
import android.util.Range
import android.util.Size
import android.view.Surface
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.core.SessionConfig
import androidx.camera.core.UseCase
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionFilter
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.posedetection.ErrorCode
import com.posedetection.LogCategory
import com.posedetection.PoseLog
import java.util.concurrent.Executor

internal enum class Facing { FRONT, BACK }

/** Reported as CAMERA_UNAVAILABLE rather than CAMERA_START_FAILED. */
internal class CameraMissing(
    facing: Facing,
) : IllegalStateException("this device has no $facing camera")

/** Main thread only: CameraX binds on main, so main is the session queue. */
internal class CameraSource(
    private val context: Context,
    private val previewView: PreviewView,
    private val analysisExecutor: Executor,
) {
    private var provider: ProcessCameraProvider? = null
    private var analysis: ImageAnalysis? = null

    /** All a stop unbinds: the provider is per process and may already hold a newer view's session. */
    private var boundConfig: SessionConfig? = null
    private var analyzer: ImageAnalysis.Analyzer? = null
    private var lifecycleOwner: LifecycleOwner? = null

    var facing: Facing = Facing.FRONT
        private set

    /** Asked of CameraX, not remembered: another view's camera ends this session without telling it. */
    val isBound: Boolean
        get() = boundConfig?.let { provider?.isBound(it) } ?: false

    var previewSize: Size = Size(1280, 720)
    var analysisSize: Size = Size(640, 480)

    /** What the bound session delivers; CameraX settles near the asked size. Null until bound. */
    var boundPreviewSize: Size? = null
        private set
    var boundAnalysisSize: Size? = null
        private set

    /** True for `auto`; a pinned lens fails instead of falling back. */
    var facingFallbackAllowed: Boolean = false

    /** Called on main with the frame rate the bound session delivers. */
    var onFrameRate: ((Int) -> Unit)? = null

    /** Bumped by every start, pause and release, so a late provider callback can tell it is stale. */
    private var startToken = 0

    private var onBound: (() -> Unit)? = null

    private val mainExecutor: Executor = ContextCompat.getMainExecutor(context)

    fun setAnalyzer(analyzer: ImageAnalysis.Analyzer?) {
        this.analyzer = analyzer
        val analysis = this.analysis ?: return
        if (analyzer == null) {
            analysis.clearAnalyzer()
        } else {
            analysis.setAnalyzer(analysisExecutor, analyzer)
        }
    }

    fun start(
        owner: LifecycleOwner,
        facing: Facing,
        onBound: () -> Unit,
        onFailed: (ErrorCode, Throwable?) -> Unit,
    ) {
        val token = ++startToken
        this.lifecycleOwner = owner
        this.facing = facing
        this.onBound = onBound

        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            if (token != startToken) {
                PoseLog.debug(LogCategory.CAMERA) { "ignoring a stale camera provider callback" }
                return@addListener
            }
            try {
                provider = future.get()
                bind(this.facing)
                onBound()
            } catch (error: Throwable) {
                PoseLog.error(LogCategory.CAMERA) { "camera provider failed: ${error.message}" }
                onFailed(startFailure(error), error)
            }
        }, mainExecutor)
    }

    /** Rebinds, restoring the old lens on failure. `onDone` reports the lens actually bound. */
    fun switchTo(
        target: Facing,
        onDone: (Facing) -> Unit,
        onFailed: (ErrorCode, Throwable?) -> Unit,
    ) {
        if (!isBound) {
            onFailed(ErrorCode.CAMERA_SWITCH_FAILED, IllegalStateException("camera is not running"))
            return
        }
        if (target == facing) {
            onDone(facing)
            return
        }
        // Checked here: bind()'s `auto` fallback would rebind the current lens and report success.
        val available = provider?.let { hasCamera(it, target) } ?: false
        if (!available) {
            onFailed(
                ErrorCode.CAMERA_SWITCH_FAILED,
                IllegalStateException("this device has no $target camera"),
            )
            return
        }

        val previous = facing
        try {
            bind(target)
            PoseLog.debug(LogCategory.CAMERA) { "switched $previous to $facing" }
            onDone(facing)
        } catch (error: Throwable) {
            PoseLog.warn(LogCategory.CAMERA) { "switch to $target failed, rolling back: ${error.message}" }
            try {
                bind(previous)
                onFailed(ErrorCode.CAMERA_SWITCH_FAILED, error)
            } catch (rollbackError: Throwable) {
                onFailed(ErrorCode.CAMERA_UNAVAILABLE, rollbackError)
            }
        }
    }

    fun updateTargetRotation() {
        val rotation = currentRotation()
        analysis?.targetRotation = rotation
        PoseLog.debug(LogCategory.CAMERA) { "target rotation now $rotation" }
    }

    fun setPendingFacing(target: Facing) {
        if (isBound) return
        facing = target
    }

    fun pause() {
        startToken++
        if (!isBound) return
        unbindOwn()
        PoseLog.info(LogCategory.CAMERA) { "session stopped" }
    }

    fun resume(onFailed: (ErrorCode, Throwable?) -> Unit) {
        if (isBound) return
        val owner = lifecycleOwner ?: return

        // A pause during the provider fetch cancelled that start, so issue it again.
        if (provider == null) {
            start(owner, facing, onBound ?: {}, onFailed)
            return
        }
        try {
            bind(facing)
            onBound?.invoke()
        } catch (error: Throwable) {
            onFailed(startFailure(error), error)
        }
    }

    fun release() {
        startToken++
        analysis?.clearAnalyzer()
        unbindOwn()
        analysis = null
        analyzer = null
        provider = null
        lifecycleOwner = null
        onBound = null
    }

    private fun unbindOwn() {
        val config = boundConfig ?: return
        boundConfig = null
        runCatching { provider?.unbind(config) }
            .onFailure { PoseLog.warn(LogCategory.CAMERA) { "unbinding the session threw: ${it.message}" } }
    }

    private fun bind(target: Facing) {
        val provider = this.provider ?: throw IllegalStateException("no camera provider")
        val owner = this.lifecycleOwner ?: throw IllegalStateException("no lifecycle owner")

        val lens = resolveAvailable(provider, target)
        // Binding a lens that is not there throws something generic from deep inside CameraX.
        if (!hasCamera(provider, lens)) throw CameraMissing(lens)
        val rotation = currentRotation()

        // No target rotation: with one, a TextureView preview no longer follows the display.
        val preview =
            Preview
                .Builder()
                .setResolutionSelector(previewSelector(previewSize))
                .build()
        // Before the bind, so the session opens once: adding it after forced a reopen that lost the camera.
        preview.surfaceProvider = previewView.surfaceProvider

        // RGBA_8888: CameraX converts natively, far cheaper than a YUV-to-RGB pass in Kotlin.
        val analysis =
            ImageAnalysis
                .Builder()
                .setResolutionSelector(analysisSelector(analysisSize))
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                .setTargetRotation(rotation)
                .build()

        analyzer?.let { analysis.setAnalyzer(analysisExecutor, it) }

        val selector = selectorFor(lens)
        val useCases = listOf<UseCase>(preview, analysis)
        val range = pinnedRange(provider, selector, useCases)
        val config =
            if (range !=
                null
            ) {
                SessionConfig(useCases = useCases, frameRateRange = range)
            } else {
                SessionConfig(useCases)
            }

        // All: one lifecycle owner holds one camera, and another view's session would make this throw.
        provider.unbindAll()
        boundConfig = null
        provider.bindToLifecycle(owner, selector, config)
        boundConfig = config
        boundPreviewSize = preview.resolutionInfo?.resolution
        boundAnalysisSize = analysis.resolutionInfo?.resolution
        val delivered = range?.upper ?: PINNED_FPS
        onFrameRate?.invoke(delivered)

        this.analysis = analysis
        this.facing = lens

        PoseLog.info(LogCategory.CAMERA) {
            "bound $lens preview=${sizeText(boundPreviewSize, previewSize)} " +
                "analysis=${sizeText(boundAnalysisSize, analysisSize)} rotation=$rotation " +
                "frames=${range?.let { "${it.lower}-${it.upper}" } ?: "default"} fps"
        }
    }

    /** Pinned so auto-exposure cannot drop to a few fps in a dim room; null keeps the default. */
    private fun pinnedRange(
        provider: ProcessCameraProvider,
        selector: CameraSelector,
        useCases: List<UseCase>,
    ): Range<Int>? {
        val supported =
            runCatching { provider.getCameraInfo(selector).getSupportedFrameRateRanges(SessionConfig(useCases)) }
                .getOrDefault(emptySet())
        val chosen = FrameRates.choose(supported.map { it.lower to it.upper }, PINNED_FPS) ?: return null
        val range = Range(chosen.first, chosen.second)
        val supportedAsSession =
            runCatching {
                provider
                    .getCameraInfo(selector)
                    .isSessionConfigSupported(SessionConfig(useCases = useCases, frameRateRange = range))
            }.getOrDefault(false)
        return range.takeIf { supportedAsSession }
    }

    private fun startFailure(error: Throwable): ErrorCode =
        if (error is CameraMissing) ErrorCode.CAMERA_UNAVAILABLE else ErrorCode.CAMERA_START_FAILED

    private fun resolveAvailable(
        provider: ProcessCameraProvider,
        target: Facing,
    ): Facing {
        if (!facingFallbackAllowed || hasCamera(provider, target)) return target
        val fallback = if (target == Facing.FRONT) Facing.BACK else Facing.FRONT
        if (!hasCamera(provider, fallback)) return target
        PoseLog.info(LogCategory.CAMERA) { "no $target camera on this device, using $fallback" }
        return fallback
    }

    private fun sizeText(
        bound: Size?,
        asked: Size,
    ): String =
        if (bound == null || bound == asked) {
            "${asked.width}x${asked.height}"
        } else {
            "${bound.width}x${bound.height} (asked ${asked.width}x${asked.height})"
        }

    // hasCamera throws CameraInfoUnavailableException, which is the same answer as false here.
    private fun hasCamera(
        provider: ProcessCameraProvider,
        target: Facing,
    ): Boolean = runCatching { provider.hasCamera(selectorFor(target)) }.getOrDefault(false)

    private fun selectorFor(target: Facing): CameraSelector =
        CameraSelector
            .Builder()
            .requireLensFacing(
                if (target == Facing.FRONT) CameraSelector.LENS_FACING_FRONT else CameraSelector.LENS_FACING_BACK,
            ).build()

    private fun currentRotation(): Int = previewView.display?.rotation ?: Surface.ROTATION_0

    private fun previewSelector(size: Size) =
        ResolutionSelector
            .Builder()
            .setAspectRatioStrategy(AspectRatioStrategy.RATIO_16_9_FALLBACK_AUTO_STRATEGY)
            .setResolutionStrategy(
                ResolutionStrategy(size, ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER),
            ).build()

    /** Falls back at most an eighth above the asked short side: MediaPipe resizes to 256x256 anyway. */
    private fun analysisSelector(size: Size): ResolutionSelector {
        val limit = (minOf(size.width, size.height) * ANALYSIS_SLACK).toInt()
        return ResolutionSelector
            .Builder()
            .setAspectRatioStrategy(AspectRatioStrategy.RATIO_16_9_FALLBACK_AUTO_STRATEGY)
            .setResolutionStrategy(
                ResolutionStrategy(size, ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER),
            ).setResolutionFilter(
                ResolutionFilter { sizes, _ ->
                    sizes.filter { minOf(it.width, it.height) <= limit }.ifEmpty { sizes }
                },
            ).build()
    }

    companion object {
        /** At 60 a phone ran warm within minutes, for a skeleton that looked identical. */
        const val PINNED_FPS = 30

        private const val ANALYSIS_SLACK = 1.125f

        fun previewSizeFor(preset: String): Size =
            when (preset) {
                "480p" -> Size(640, 480)
                "1080p" -> Size(1920, 1080)
                else -> Size(1280, 720)
            }

        /** At the preview's 16:9, so the analysis frame and the preview crop the same way. */
        fun analysisSizeFor(preset: String): Size =
            when (preset) {
                "360p" -> Size(640, 360)
                "720p" -> Size(1280, 720)
                else -> Size(854, 480)
            }
    }
}

internal object FrameRates {
    /** The highest floor that tops out at [target], else the fastest range below; null if all are faster. */
    fun choose(
        ranges: List<Pair<Int, Int>>,
        target: Int,
    ): Pair<Int, Int>? {
        val reaching = ranges.filter { it.second == target }
        if (reaching.isNotEmpty()) return reaching.maxBy { it.first }
        val below = ranges.filter { it.second < target }
        return below.maxWithOrNull(compareBy<Pair<Int, Int>> { it.second }.thenBy { it.first })
    }
}
