# Native work

Upgrades and changes that only a phone can prove. CI proves that everything still builds, but not
that detection still works the same. So each of these ships in a release of its own, after a device
run on an iPhone and on an Android phone: the sweep in `scripts/device-diagnostics.sh`, plus the
`person` scenario with somebody in frame.

## Upgrades

- [ ] **UP-1 · P1 · [#22](https://github.com/khalid999devs/react-native-pose-detection/issues/22) · MediaPipe 0.10.35 to 1.x on both platforms.**
  - **Why:** 1.0.0 came out on 2026-07-28, on Google Maven (`com.google.mediapipe:tasks-vision`) and
    CocoaPods (`MediaPipeTasksVision`). [ADR 0007](../adr/0007-pin-mediapipe-0-10-35.md) pinned
    0.10.35 two weeks later and does not mention it.
  - **What changed:** its release notes say "Bump MediaPipe version to 0.10.36", and nothing in them
    concerns the pose landmarker. The relevant changes are Android GPU fixes:
    - a null-pointer read in `Tensor::GetOpenGlTexture2dReadView()` for AHWB-backed tensors;
    - `AhwbGpuResources` now cleans up its OpenGL and EGL resources;
    - a data race on `GlContext::profiling_helper_` is fixed.

    It also updates Abseil and drops the LLM inference engine from the mobile builds.
  - **Which version:** both platforms run the same engine version, so it is the newest one that both
    have. Through CocoaPods that is 1.0.0 and stays 1.0.0: 1.0.1 is its last pod and has no Android
    build, and CocoaPods takes no new versions since 2026-12-02. From 1.1.0 on, iOS gets MediaPipe as
    a Swift package, so a newer engine needs this package to ship a `Package.swift` (COMPAT-2 in
    [waiting.md](./waiting.md)). 1.1.0 to 1.2.3 are the candidates then: 1.3.0 raises the Android
    `minSdk` to 28 and removes the Objective-C pose landmarker. Checked 2027-01-02.
  - **Where:** [build.gradle:29](../../packages/core/android/build.gradle#L29),
    [ReactNativePoseDetection.podspec:25](../../packages/core/ios/ReactNativePoseDetection.podspec#L25),
    and the reason for the pin in [.github/dependabot.yml](../../.github/dependabot.yml).
  - **Check, following ADR 0007:**
    - `tasks-core`, which holds the native code, resolves at the same version as `tasks-vision`.
    - The APK still carries `arm64-v8a`, `armeabi-v7a`, `x86` and `x86_64` (CI asserts this). Its
      64-bit libraries must stay 16 KB aligned, which CI asserts too.
    - Its podspec asks for iOS 16.4 or lower, and the `minSdk` in its Android manifest is 24 or lower.
      A higher one stops every app on Expo's default of 24 from building. This is about installing:
      detection needs Android 9 (API 28) already, because the native library of 0.10.35 does.
    - It links on iOS in both example apps. From 0.10.33 on, CocoaPods sometimes failed to link it
      (google-ai-edge/mediapipe#6258).
    - The app-size table in `guides/performance.md` is measured again.
    - On both phones, compare it against 0.2.1, focusing on the GPU delegate:
      - time to the first skeleton;
      - p50 per frame, which in 0.2.1 is about 16.7 ms on an iPhone 15, and about 89 ms on a Redmi
        Note 12 running the full model on the GPU while tracking.
  - **Then:** write a new ADR that supersedes 0007, and name the engine change in the changelog.
- [ ] **UP-2 · P2 · CameraX 1.6.1 to 1.7.0.**
  - **Why:** stable since 2026-11-18. It fixes an `ImageReader` leak in `ImageAnalysis` when the
    rotation changes or the camera unbinds, and a crash on API 30.
  - **Needs:** `minSdk` 24, `compileSdk` 36 and AGP 8.9.1 or newer. It brings `kotlin-stdlib` 2.2.20,
    which nobody has checked against the Kotlin of Expo SDK 56.
  - **Where:** `cameraxVersion` in [build.gradle:31](../../packages/core/android/build.gradle#L31).
  - **Check:** the example builds on SDK 56, then a long camera session with rotation, background and
    return on a phone. Ship it with UP-1, so one device run covers both.
- [ ] **IOS-1 · P3 · [#26](https://github.com/khalid999devs/react-native-pose-detection/issues/26) · iOS: move file jobs to AVFoundation's async asset loading.**
  - **Today:** the synchronous track and duration reads that iOS 16 deprecated, each one warning,
    all kept in [AssetCompat.swift](../../packages/core/ios/AssetCompat.swift). Since 0.2.2 the
    podspec declares iOS 16.4, so the async `load(_:)` and `loadTracks(withMediaType:)` replacements
    are available.
  - **Fix:** load the properties asynchronously before a video or export job starts, and delete
    `AssetCompat`.
  - **Check:** the sweep's `files` scenario and a video export on an iPhone, since this changes how
    every video job opens its media.

## Fixes

- [ ] **AND-1 · P2 · Android: report a camera that cannot open.**
  - **Today:** `bindToLifecycle` returns before the camera opens. When it then cannot open, because a
    work profile disables it for example, only CameraX's `cameraState` says so, and nothing reads that.
    `onReady` fires, the view stays black and no error arrives.
  - **Fix:** keep the `Camera` that `bindToLifecycle` returns, and observe
    `camera.cameraInfo.cameraState` until the session changes. Send an error of type `CRITICAL` to
    `onCameraFailed` as `CAMERA_START_FAILED`. Skip the recoverable ones, such as a camera in use:
    CameraX retries those itself.
  - **Where:** `bind` in
    [CameraSource.kt](../../packages/core/android/src/main/java/com/posedetection/camera/CameraSource.kt).
  - **Check:** disable the camera with a device-policy test app and expect one fatal error. Then open
    another camera app in split screen and expect none, with the preview back afterwards.
- [ ] **TRACK-1 · P2 · Keep following the same person.**
  - **Today:** with `maxPoses` above 1, every frame takes the largest body as the primary one. An active
    trigger stays active when that becomes somebody else, so it can count a rep nobody did. A is down
    in a squat. B, standing, steps closer and becomes the largest. B's straight knee meets `exit`, and
    the counter goes up.
  - **Fix:** keep the current person while they are still tracked, and change only when another body has
    been clearly larger for a while. When the person does change, return active triggers to idle
    without counting. Do that only when more than one body was found, so that one fast mover at a low
    frame rate does not lose a rep. The rule is the same on both platforms.
  - **Where:** `PoseBox.primary` in `Geometry.kt` and `Geometry.swift`, and the change of person in
    `PoseCameraView.kt` and `PoseCameraView+Frames.swift`.
  - **Check:** the scene above as an engine test on both platforms, then two people in front of a phone.
- [ ] **WIRE-1 · P3 · A layout number in the frame buffer.**
  - **Today:** the decoder compares counts. After `select` or `angles` changes to another list of the
    same length, a frame buffered under the old list can arrive with the new names on it. It lasts a
    few milliseconds, until native takes the new layout.
  - **Fix:** JavaScript numbers each layout and sends the number with `data`. Native writes it into the
    buffer's header, and the decoder drops a buffer with another number.
  - **Where:** `wire.ts` and `decodeFrames.ts` in `packages/core/src/frames`, `FrameWire.kt`, and the
    writer in `packages/core/ios/engine`. `wireParity.test.ts` holds the three together.
  - **Check:** a decoder test that swaps `['leftKnee']` for `['rightKnee']`. Then remove the warning in
    `guides/data-delivery.md`.

## Performance

- [ ] **PERF-14 · P2 · Android: one copy fewer per frame.**
  - **Today:** each frame goes from the RGBA plane into our bitmap, and MediaPipe then copies it
    again, in
    [FrameConverter.kt](../../packages/core/android/src/main/java/com/posedetection/camera/FrameConverter.kt).
  - **Fix:** use `ByteBufferImageBuilder` straight over the plane when
    `rowStride == width × 4`, and keep the bitmap path for padded rows.
  - **Why it waits:** it saves one copy of about 1.6 MB at 480p, well under a millisecond. The risk
    is MediaPipe holding on to a buffer that CameraX recycles, and only a device can show that it is
    safe.
- [ ] **PERF-15 · P2 · The `efficient` profile drops to 10 fps while the body is still.**
  - "Still" means no joint has moved more than 2% of the body's span for 1 s. The full rate returns
    on the first movement.
  - **Why it waits:** the idle search already slows down when nobody is in frame. Measure
    `efficient` on a phone before adding a second slowdown.
- [ ] **PERF-16 · P2 · Stop the camera's frames while detection is off.**
  - **Today:** with `detection={false}`, or when the phone is too hot, frames still arrive and are
    thrown away. On Android, CameraX converts each one to RGBA first.
  - **Fix:** detach the analyzer while nothing is fed (`camera.setAnalyzer(null)`, and
    `setAnalyzerEnabled(false)` on iOS). It must stay attached during a camera switch, which waits for
    the first frame of the new lens.
  - **Check:** CPU time of the process on a phone over 60 s with detection off, before and after. Worth
    it from 2% of a core. The `detection-toggle` and `switch-camera` scenarios must pass.
- [ ] **PERF-17 · P2 · iOS: keep the landmarker between two camera screens.**
  - **Today:** Android parks it in `DetectorCache` for a minute, and iOS builds a new one for each view.
  - **Check:** time from mount to `onReady` in the `remount` scenario, and memory after its 50 cycles.
    The landmarker must still be released only after its last frame is answered
    (`PoseDetector.retire`).
  - **Already tried:** building it while the camera opens, as Android does. On an iPhone 15 `onReady`
    came after 664 ms instead of 677 ms (median of 9), so the change was dropped.
- [ ] **IDEA-7 · P2 · [#25](https://github.com/khalid999devs/react-native-pose-detection/issues/25) · Draw the Android overlay on its own surface.**
  - **Why:** each overlay redraw costs about 5 ms of RenderThread time. It also slows inference by
    about 9 ms a frame, because the window's GPU composition competes with the model.
  - **Measured on a Redmi Note 12,** detection p50 after warm-up:

    | Overlay | Detection p50 |
    | --- | --- |
    | View (today) | 87.5 ms |
    | `SurfaceView` drawn with `lockHardwareCanvas` | 79.5 ms |
    | `SurfaceView` drawn with `lockCanvas` | 86 ms, plus 11 to 12 ms of software drawing |
    | No overlay | 78.5 ms |

    The hardware-canvas surface recovers 8 of the 9 ms.
  - **Needs:**
    - The View overlay kept as a fallback for when PreviewView falls back to a TextureView (API 24
      and some quirky devices). A surface behind the window would punch a hole through a
      TextureView preview.
    - Clearing the overlay when the pose is lost, and redrawing it on config changes.
    - A visual check that it lines up with the View overlay.
    - Memory for a full-screen buffer.
    - The container's own black background removed in the same change: PreviewView already paints one.
  - Planned alongside IDEA-8 in [features.md](./features.md), which redraws more often.

## Measure on a device

Assumptions in the code that nobody has measured yet.

- [ ] **INV-2 · iOS video HDR and stabilization defaults for the chosen preset.** Turn them off if
  they cost power without helping detection.
- [ ] **INV-3 · Android: what CameraX's RGBA conversion costs for frames the pacing drops.** It
  matters most at idle. If the cost is significant, switch to YUV output and convert only the
  frames that run.
- [ ] **INV-4 · [#33](https://github.com/khalid999devs/react-native-pose-detection/issues/33) · The RAM each device reports.** The `auto` preview opens at 1080p when the device
  reports at least 5.5 GiB of RAM, and at 720p otherwise. Check that phones sold as 6 GB clear
  that threshold.
- [ ] **INV-6 · File jobs on the GPU in VIDEO mode, on both platforms.** Since 0.2.0, photo and
  video jobs use the GPU when no camera is detecting. The sweep's `files` scenario proves that they
  work, but not which delegate ran or how much time it saved.
- [ ] **INV-8 · Thermal simulation.** Check that every step of the heat ladder fires and recovers.
- [ ] **INV-9 · Real app size.** Measure a release archive with and without the package, per model
  and per platform, and replace the iOS estimates in `guides/performance.md`.
- [ ] **INV-10 · [#33](https://github.com/khalid999devs/react-native-pose-detection/issues/33) · Frame rates on three or four more phones,** from low end to high end, beyond the
  iPhone 15 and the Redmi Note 12.
- [ ] **INV-11 · Whether a working Android GPU ever fails to start.** One failed GPU start is stored, and
  the phone stays on the CPU until its OS, the model or MediaPipe changes. The cause can be a passing
  one, such as too little memory. If that happens on a real phone, store the CPU only after the GPU has
  failed in two launches. See `rejectGpu` in `PoseCameraView.kt`.
- [ ] **INV-12 · Android phones whose lenses use different clocks.** `PoseDetector.detect` never lets
  time go back. After a switch to a lens with an older clock, time moves 1 ms a frame, and a hidden joint
  stays visible for many frames. Log `SENSOR_INFO_TIMESTAMP_SOURCE` for each lens. No phone with two
  different values is known. If one is found, start the landmarker's time over on a switch.
- [ ] **INV-13 · Whether resting between frames slows a mid-range GPU.** Under `auto` the GPU is busy at
  most 85% of the time. Some phones then lower its clock, so inference takes longer and the rate drops
  again. Compare `p50InferenceMs` after two minutes under `auto` and under `unrestricted`, each from a
  cool start with a person in view. Act if `auto` is more than 10% slower.
- [ ] **INV-14 · Whether the 1080p preview slows a weak GPU.** `auto` picks it by memory, not by GPU.
  Compare `p50InferenceMs` with `resolution="720p"` and `"1080p"` on a budget phone with 6 GB. Act from
  5%.
