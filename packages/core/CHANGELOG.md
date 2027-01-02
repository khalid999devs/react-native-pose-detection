# Changelog

All notable changes to this package are documented here. Versions follow
[semantic versioning](https://semver.org), and every published version is an annotated `v*` tag
on the commit that was published.

## 0.2.3

Expo SDK 58 and React Native 0.88 support, detection that works in shrunk Android release builds, and
fixes from a check of the whole package: camera, engine, photos and videos, and the setup tool. Nothing
in the API was removed or renamed.

**Take this version before you move to SDK 58.** SDK 58 shrinks Android release builds by default,
and 0.2.x up to 0.2.2 detects nothing in a shrunk build.

### Upgrading

**From 0.2.x:** your code does not have to change. No prop, method, type, event or option was removed or
renamed, and a project that 0.2.2 set up needs no change. Most fixes are native, so build the app again:
an over-the-air update alone is not enough. The steps, a short check for your app and how to go back are in
[Updating](https://khalid999devs.github.io/react-native-pose-detection/updating).

What a working app may notice:

- **Velocity is steadier, and slightly different.** It now uses the time between two pictures, not
  between two results. If you tuned a `velocityX` or `velocityY` trigger, try it again. On slow phones
  velocity was always empty and `smoothing` did nothing. Both work now, so such a trigger can fire there
  for the first time.
- **`pause()` lasts** until `resume()`, a change of `active`, or the camera leaving the screen and coming
  back. A prop change, `startDetection()` or a trip to the background used to end it. `resume()` does not
  start a camera that `active={false}` keeps off.
- **`facing="auto"` keeps the lens** that `switchCamera()` chose when the camera restarts. To always come
  back to the front camera, set `facing="front"`.
- **`batched` mode delivers the last poses.** `onPoseBatch` runs once more right after detection stops.
  With `flushMs` above about 1600, batches come sooner than you asked, where poses used to be lost.
- **A failed start is tried again** when you change `facing`, `profile` or `resolution`, so `onError` can
  be called a second time.
- **Errors and typos show up in development.** Without an `onError`, camera errors are printed to the
  console. An exception in your own `onPose` is printed with its stack and no longer costs the poses after
  it. A misspelled value such as `delegate="GPU"` prints a warning and still means the default, as before.
  A release build prints none of this.
- **Google Play offers your app to devices without a back camera.** If yours needs one, declare
  `android.hardware.camera` as required in your own manifest.
- **`doctor` can fail where it passed before:** in a bare app where Expo modules are not set up, and on
  an empty iOS camera permission text.

**Moving your app to SDK 58:** upgrade Expo and React Native together, as you would without this
package, then run `npx react-native-pose-detection doctor`. A bare app also needs Kotlin 2.2 or
newer in `android/build.gradle`, which Expo SDK 58 requires.

**Starting a new app on SDK 59**, which is not stable yet: on iOS it needs one setting, see
[Expo SDK 59 on iOS](https://khalid999devs.github.io/react-native-pose-detection/installation#expo-sdk-59-on-ios).

### Fixed

#### Detection, on both platforms

- Stopping detection could leave a frozen skeleton on the preview, with `snapshot()` still returning the
  old pose. The same happened when the phone was too hot to detect, and on iOS when another app took the
  camera. A trigger with `minDurationMs` counted that time as held.
- When somebody else became the tracked person, a hold carried on from one person to the next.
- Changing the `triggers` list lost the rep in progress in every trigger. Now only the ones you changed
  start over.
- `batched` lost poses with a `flushMs` above about two seconds, and the end of a recording came at the
  start of the next one.
- `throttled` delivered about 8.5 poses a second at its default of 10.
- One pose could carry another joint's numbers just after `data.select` changed.
- A detector that kept failing was not replaced at one or two frames a second.

#### iOS camera

- The front camera was sideways on iPhone 17 models, and upside down in landscape on every iPhone with
  iOS 17 or newer. The landmarks were turned the same way.
- A camera opened in landscape stayed in portrait until the phone turned.
- One memory warning ended detection, with the preview still running and no error.
- A failed detector was never reported and never replaced. It is now restarted, and after a second
  failure `delegate="auto"` moves to the CPU.
- The camera comes back after iOS resets its media services. One that cannot run reports
  `CAMERA_START_FAILED`.
- 1080p failed to start on iPads whose front camera stops at 720p. They now get 720p.
- `targetFps={7.5}` was ignored, as was any other fraction. It now counts as 7, as on Android.
- The app could crash when the camera left the screen, or when a prop such as `maxPoses` rebuilt the
  detector, in the middle of a picture.

#### Android camera

- Detection works in release builds shrunk with R8. The camera opened, and then every detector failed
  with `DETECTOR_INIT_FAILED`, in release builds only. The package now ships the rule that keeps the
  classes MediaPipe looks up by name.
- A camera opened in landscape could draw the skeleton beside the body.
- Low memory while the camera was on screen could end detection for good.
- Android 7.0 to 8.1 cannot run MediaPipe's detector, although the guides listed them. The app still
  installs there, and `onError` now says once that detection needs Android 9.
- `lineWidth: 0` and `pointRadius: 0` still drew a thin line and a dot.
- The overlay is no longer drawn again for every picture while nobody is in the frame.
- Turning the phone left the preview sideways on some devices, and the closed screen stayed in memory.

#### Photos, videos and `exportPose`

- iOS: `exportPose` could hang for good on a video with sound.
- iOS: a video that the front camera saved mirrored was read sideways and exported squashed.
- HDR videos were exported with washed-out colors. iOS now converts them, and so does Android 12 or newer
  on phones whose decoder can.
- Android: an iPhone's Dolby Vision video failed on phones that cannot decode Dolby Vision.
- Android: a slow start, or a pause to cool down, could end a video with `VIDEO_DECODE_FAILED`.
- Android: a photo URL that stopped answering blocked every later photo and video. It now fails after 30
  seconds.
- Android: a path with `#`, `?`, `%` or `:` in the file name failed.
- Android: the vowel signs of Bangla, Hindi and similar scripts were dropped from an export's file name.
- Android: a relative `directory` failed with an unclear message. It now says what is accepted, as iOS does.
- Android: a video larger than the phone can encode is exported smaller, where it used to fail.
- iOS: `exportPose` looked for a pose less often than `fps` asked.
- `select: []` returned poses without joints. As on the camera, it now means all of them.
- Reloading JavaScript during a job left it running, with new jobs waiting behind it.

#### Setup: config plugin, `fetch-model` and `doctor`

- `fetch-model` puts the model back into an iOS app target that lost it, keeps it in a second target when
  you switch models, and works in an app that has its own `ios/Resources` folder.
- A busy model server is tried three times and the part already downloaded is kept. An interrupted
  download no longer makes the next one wait a minute.
- `skipDownload` works when the cache folder cannot be created, and a failed download behind a proxy says
  what to set.
- `doctor` no longer reads an App Clip, a watch app or a commented-out `minSdkVersion` by mistake.
- Yarn 1 accepts the package on Node 20.19 and 22.13, as React Native does.

### Added

- `overlay.color` takes every color React Native does, such as `'#fff'`, `'rgba(0, 229, 255, 0.5)'` and
  `'tomato'`. Eight digits are still read as `#AARRGGBB`.
- `useCameraPermission` notices when the user allows the camera in Android's Settings and comes back.
- In development, a console line explains why nothing happens in Expo Go, in an app that was not built
  again after installing, with `onPose` but no `data.mode`, with a misspelled prop value or joint name, and
  with an `endMs` that is not after `startMs`.
- `prebuild` warns about a plugin option it does not know, such as `modle`, where it used to install the
  default model without a word.
- A privacy manifest for the iOS code, which Apple asks for.
- A short skill for coding assistants in `skills/`, which Expo, pnpm and the `skills` tool can link into
  a project. Nothing reads it unless you ask, and it adds nothing to an app.

### Changed

- `doctor` and `fetch-model` know the React Native 0.88 and Expo SDK 58 pair, and suggest it on a React
  Native that no Expo SDK is built for, such as 0.87.
- The guides say
  [what MediaPipe sends to Google](https://khalid999devs.github.io/react-native-pose-detection/installation#what-mediapipe-sends-to-google),
  which belongs in your privacy policy and in the privacy forms of both stores. Nothing changed in what it
  sends. `SECURITY.md` said that there was no telemetry, which was wrong.
- The recipes page has worked triggers for squats, holds and jumps, and for nobody in the frame.

### Security

- Every open advisory in the development tooling is fixed. None of them reached the published package,
  which still installs no dependencies of its own.

### Tested

Built from the packed package, on both platforms: new Expo apps on SDK 56, 57 and 58, and new bare
apps on React Native 0.85, 0.86 and 0.88.

## 0.2.2

Clearer setup for bare React Native apps and a `doctor` fix for React Native 0.87. Same native
code as 0.2.1, and no API changes.

0.2.0, 0.2.1 and 0.2.2 came out days apart, so these notes cover the whole upgrade from 0.1.0: go
straight to 0.2.2. The full details are in the
[0.2.0](https://github.com/khalid999devs/react-native-pose-detection/releases/tag/v0.2.0) and
[0.2.1](https://github.com/khalid999devs/react-native-pose-detection/releases/tag/v0.2.1) notes.

### Upgrading

**From 0.2.1:** nothing to change.

**From 0.2.0:** two values that used to be ignored now fail with `PoseConfigError`:

- an unknown level or category in the `logLevel` prop
- an `angles` entry for a joint that has no angle, such as `'nose'`, in `detectOnImage` or
  `detectOnVideo`

**From 0.1.0:** the two above, and:

- **Minimum versions:** Expo SDK 56, React Native 0.85 and iOS 16.4, with the SDK matching your
  React Native (56 with 0.85, 57 with 0.86); `npx react-native-pose-detection doctor` checks both.
  Bare apps set iOS 16.4 in the `Podfile` and in the Xcode target.
- **`onPose` and `onPoseBatch` follow `data.mode`.** `'batched'` frames go to `onPoseBatch`, and
  `'throttled'` and `'live'` frames go to `onPose`.
- **`smoothing` defaults to `'auto'`.** It is off for one person and on for several. Set
  `smoothing: true` to keep it on.
- **A bad `data` config throws.** An unknown `data.mode`, or an unknown joint in `select` or
  `angles`, throws `PoseConfigError` at render.
- **Triggers.** `emit: 'while'` fires only while `enter` holds. A `minDurationMs` hold ends when
  frames stop.
- **`targetFps`** is capped by the camera and by what the device can keep up with.
- **Error codes.** A `delegate="gpu"` that cannot run reports `DETECTOR_INIT_FAILED`, and a
  `facing` the device lacks reports `CAMERA_UNAVAILABLE`. Photo and video jobs name their failure.
- **The `logLevel` prop** raises the log level only while its camera is mounted.
- **Android `delegate="auto"`** starts on the CPU and moves to the GPU once it is ready. `onReady`
  reports `'CPU'`, and `onPerformanceChange` reports the move.

### New since 0.1.0

- **Frame rate:** as fast as the device can sustain, up to the camera's 30 fps.
- **Slowing down:** the rate drops when the phone heats up, and to 12 then 5 fps when nobody is in
  frame. Low Power Mode and Battery Saver cap it at 24 fps.
- **Android:** the first skeleton appears about twice as fast, with about a fifth less CPU.
- **Reporting:** `limitedBy` says what limits the rate, and `thermalState`, `lowPower` and a live
  `getState().fps` are reported alongside it.
- **Install checks:** `doctor` and `fetch-model` check the Expo SDK against React Native.
- **Fixes:** dozens, across the camera lifecycle, triggers, photos, videos and exports, listed in
  the [0.2.0](https://github.com/khalid999devs/react-native-pose-detection/releases/tag/v0.2.0)
  and [0.2.1](https://github.com/khalid999devs/react-native-pose-detection/releases/tag/v0.2.1)
  notes.

### Changed

- `doctor` and `fetch-model` suggest a working pair when React Native is newer than every supported
  SDK. On 0.87, which has no Expo SDK, that is React Native 0.86 with `expo@57`.
- The podspec declares iOS 16.4, the minimum of every supported Expo SDK, instead of 15.1. Expo
  already raised it during `pod install`, so builds are unchanged.

### Documentation

- New bare apps start from Expo's `bare-minimum` template: always on a React Native that an Expo
  SDK is built for, with Expo modules already wired. The React Native CLI's default can have no
  SDK, as 0.87 has none.
- `npx expo install --check` checks every Expo package in a bare app against its SDK; `doctor` only
  compares `expo` with React Native.
- Corrected: `install-expo-modules` fully wires a React Native 0.85 app and stops only on 0.86.

## 0.2.1

A maintenance release on top of 0.2.0: install checks for the Expo SDK, stricter validation, one
Android fix and complete documentation. No API changes.

Coming from 0.1.0? 0.2.0 was only published under the `next` tag, so its notes below apply to you
too. Start with its **Upgrading from 0.1.0** section.

### Upgrading from 0.2.0

Nothing to change, unless your app passes values that were silently ignored before. These now fail
with `PoseConfigError`:

- an unknown level or category in the `logLevel` prop
- an `angles` entry for a joint that has no angle, such as `'nose'`, in `detectOnImage` or
  `detectOnVideo`

### Added

- `doctor` checks that your Expo SDK matches your React Native, SDK 56 for React Native 0.85 and
  SDK 57 for 0.86, and names the version to install; `fetch-model` warns about a mismatch. npm
  cannot catch it, because `expo` accepts any React Native, and the build fails later: `expo@57`
  on React Native 0.85 does not compile for Android.
- Both also catch versions below the minimum, Expo SDK 56 and React Native 0.85, which yarn, pnpm
  and `--legacy-peer-deps` install with only a warning.

### Fixed

- Android: with `delegate="auto"`, the switch from CPU to GPU a moment after start ended idle mode
  even with nobody in frame. `onPerformanceChange` reported it, and the drop to 5 fps came late.
- The `logLevel` prop is validated at render, like `setLogLevel()`. An unknown level or category
  used to be ignored.
- `detectOnImage` and `detectOnVideo` validate `select` and `angles` like the `data` prop. An
  unknown joint used to fail without an error `code`, and an angle for a joint without one was
  skipped.

### Documentation

- The README puts requirements and supported versions first, gives a bare React Native setup that
  pins the Expo SDK, and links every event and function to its reference.
- The API and CLI references are complete: every exported type, all 33 joints, each option's
  default and range, and every `doctor` check.

## 0.2.0

Faster, cooler and steadier on both platforms: the rate follows what the device can do, it slows
down when nobody is in frame or the phone runs hot, and Android shows the first skeleton twice as
fast. No API was removed and no signature changed, but some defaults and behaviors did. Check
these first.

### Upgrading from 0.1.0

- **Minimum versions:** Expo SDK 56, React Native 0.85 and iOS 16.4. The SDK 51 and React Native
  0.74 that 0.1.0 listed could never build. Bare apps set iOS 16.4 in both the `Podfile` and the
  Xcode target.
- **`onPose` and `onPoseBatch` follow `data.mode`:** `'batched'` frames go to `onPoseBatch`,
  `'throttled'` and `'live'` frames to `onPose`. Before, whichever callback was set got them.
- **`smoothing` defaults to `'auto'`:** off for one person, whom MediaPipe already smooths, and on
  for several. Set `smoothing: true` to keep it on.
- **A bad `data` config throws:** an unknown `data.mode`, or an unknown joint in `select` or
  `angles`, throws `PoseConfigError` at render instead of silently delivering nothing.
- **Triggers:** `emit: 'while'` fires only while `enter` holds. A `minDurationMs` hold ends when
  frames stop: a pause, detection turned off, the app in the background, a camera switch.
- **`targetFps`** is capped by the camera and by what the device can keep up with.
- **Clearer errors:** a `delegate="gpu"` that cannot run reports `DETECTOR_INIT_FAILED` at start,
  and a `facing` the device lacks reports `CAMERA_UNAVAILABLE`. Photo and video jobs fail with
  `IMAGE_DECODE_FAILED`, `VIDEO_DECODE_FAILED` or `MODEL_NOT_FOUND`, and with `DETECTION_FAILED`
  only when the model itself fails.
- **The `logLevel` prop** raises the log level only while its camera is mounted, instead of
  replacing the global level.
- **Android `delegate="auto"`** starts on the CPU and moves to the GPU once it is ready, so
  `onReady` reports `'CPU'` and `onPerformanceChange` reports the move with reason `'delegate'`.

### Changed

- **Frame rate:** as fast as the device can sustain with 15% headroom, up to the camera's 30 fps.
  The camera stays at 30 fps, so a dim room no longer halves the rate.
- **Heat:** on Android, `SEVERE` halves the rate instead of pausing, and only `CRITICAL` pauses.
  Both platforms slow down as soon as the device heats up, and speed up again after 30 s cooler.
- **Nobody in frame:** 12 fps after 2 s and 5 fps after 20 s. Low Power Mode and Battery Saver cap
  the rate at 24 fps.
- **Detection off:** `stopDetection()`, `pause()` and `active={false}` keep the model loaded for
  a minute, so turning detection back on is instant. In the background it is freed after 30 s.
- **Visibility** is smoothed over time instead of frames, so joints appear and fade at the same
  speed at 10 fps as at 30.
- **Photos and videos:** `detectOnVideo` returns the largest body in each frame, with its real
  timestamp and measured velocity, and reports progress in 2% steps. `detectOnImage` lists the
  largest body first. File jobs use the GPU when no camera is detecting.
- **`exportPose`** accepts `minConfidence` up to 1.
- **Android** reports the size the camera actually delivers, such as 864x480 when 854x480 was
  requested.

### Added

- `limitedBy` on `getState()`, `getProfile()`, `onReady` and `onPerformanceChange`, saying what
  limits the rate: `camera`, `device`, `target`, `profile`, `thermal`, `lowPower`, `idle` or
  `paused`.
- `thermalState` and `lowPower` on `onPerformanceChange` and `getProfile()`, and `cameraFps` on
  `getProfile()`. `onPerformanceChange` also fires on every heat or Low Power change.
- `getState()` returns live `fps` and `limitedBy` on every call.
- `minConfidence` on `detectOnImage` and `detectOnVideo`.
- `http(s)` photo URLs on Android.
- `NaN` and `Infinity` in props and file options are rejected where they are passed.

### Performance

- Frames reach JavaScript on the JavaScript thread, never waiting behind the main thread.
- iOS draws the skeleton as GPU-composited shape layers, and does no overlay work while it is off.
- Android runs MediaPipe in VIDEO mode on the analysis thread: about a fifth less CPU and almost
  no garbage collection.
- Android shows the first skeleton about twice as fast: 1.1 s instead of 2.2 s on a Redmi Note 12,
  and 0.6 s when a camera screen reopens within a minute.
- Android opens the camera once, with preview and analysis together.
- The GPU check runs once per device and model, and the warm-up runs before the first frame.
- Videos are decoded once, in order, and scaled inside the decoder. Photos decode straight to
  1920 px.
- Photo and video jobs run on their own thread instead of Expo's shared one, and slow down or wait
  when the device is hot.

### Fixed

#### Camera and lifecycle

- Android: the live skeleton was drawn a quarter turn out.
- Android: a camera unmounting after its replacement had started took the new camera's session
  with it.
- iOS: detection stopped after the view left the window and came back, a pause during startup left
  the camera without a preview, and overlapping camera switches left a promise pending.
- A ref method called right after mount was rejected. It now waits for the view.
- `snapshot()` returned an old frame after detection stopped, paused or went to the background. It
  now returns `null`.
- `getState().active` turned false when only the model failed to load.
- After a stall, such as a resume or a camera switch, two frames ran inference back to back.
- Unrelated prop changes restarted the camera once the rate or heat had changed.

#### Detection, triggers and data

- Smoothing and velocity carried over when a different person became the largest body, and never
  applied below 5 fps.
- Android: a rep that finished while `triggers` was being updated could be lost, and a `NaN`
  duration became 0.
- iOS: a prop of exactly 0 or 1, such as `smoothing={{ beta: 0 }}`, was replaced by its default.
- Changing `data.select` or the angles reported a spurious `DETECTION_FAILED`.
- `batched` frames buffered just before somebody left the frame waited until they came back.
- `onPerformanceChange` never reported heat under `thermalPolicy` `'off'` or `'critical-only'`.

#### Photos, videos and export

- iOS: portrait videos lost the body on about a third of their frames.
- Android: photos ignored their EXIF rotation and were decoded at full size.
- Android: exports broke on fractional frame rates, on decoders that return frames out of order,
  and on `content://` videos without a file extension, and kept painting a frozen skeleton after
  the person left.
- Android: a failed image export could leave a truncated `.jpg`.
- Re-exporting under an existing name deleted the earlier file before the new one was finished.
- iOS: video jobs failed on a bare file path, and an export that dropped the audio track did not
  say so.
- `cancel()` on a job still waiting behind another was ignored.

#### Logging, CLI and config plugin

- iOS: mounting a camera without `logLevel` turned logging off for the whole app.
- `onLog` and `addLogListener()` heard nothing in some setups, including with no camera mounted.
- `doctor` checked for iOS 15.1 instead of 16.4, failed on projects with only one platform, and
  missed hand-copied models such as `pose_landmarker_full (1).task`.
- `fetch-model` ignored a custom Android directory in `react-native.config.js`.
- The bare iOS setup guide was missing the `AppDelegate` step, so apps built and then failed at
  launch.

## 0.1.0

The first release.

- `<PoseCamera />`: live camera with 33-landmark detection and a native skeleton overlay, on
  CameraX and AVFoundation, MediaPipe Tasks Vision 0.10.35 on both platforms
- Self-tuning performance governor: measures inference cost, converges on the fastest
  sustainable frame rate, steps down with heat, caches the settled answer per device and model
- Native trigger engine: declarative conditions evaluated on the camera thread, one event per
  firing, with optional frame snapshots
- Data delivery: `off`, `throttled`, `batched` and `live` modes over one zero-copy binary
  buffer
- Static input: `detectOnImage` and `detectOnVideo` for files, no camera required
- `exportPose`: full-quality painted copies of photos and videos, cancellable, crash-safe
  staging, without slowing a live camera down
- One-Euro smoothing, angle overlays, camera switching, thermal ladder, GPU-to-CPU fallback
- Config plugin and CLI that download, verify and install the model at build time
