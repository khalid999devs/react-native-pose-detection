# Installation

Published to npm as [`react-native-pose-detection`](https://www.npmjs.com/package/react-native-pose-detection).
Both platforms are complete.

## Requirements

| | |
| --- | --- |
| React Native | 0.85+ |
| Expo SDK | 56+ (dev client or EAS Build) |
| iOS | 16.4+, which Expo's `ExpoModulesCore` requires from SDK 56 |
| Android | 9 (API 28)+ to detect. The app installs from 7.0 (API 24) |
| Architecture | new. React Native 0.82 removed the legacy one, so there is nothing to choose |

**Expo Go and the web are not supported.** This package contains native code for iOS and Android.

## Expo

```bash
npx expo install react-native-pose-detection
```

```json
{
  "expo": {
    "plugins": [
      ["react-native-pose-detection", {
        "model": "full",
        "cameraPermissionText": "We use the camera to analyze your movement."
      }]
    ]
  }
}
```

```bash
npx expo prebuild
npx expo run:ios --device       # or run:android --device
```

`--device` lets you pick your phone. Use a real one: the iOS Simulator has no camera.

Full plugin options: [config plugin reference](./reference/config-plugin.md).

### Expo SDK 59 on iOS

SDK 59 is not stable yet, as of 2 January 2027. A new SDK 59 app uses Swift Package Manager on iOS,
and this package still comes through CocoaPods. Turn CocoaPods on in `app.json` before you run
prebuild:

```json
{
  "expo": {
    "ios": { "useCocoaPods": true }
  }
}
```

A new bare app on React Native 0.89 has the same default: create it with `--skip-spm`. Apps that
already exist stay on CocoaPods when you upgrade them, and need no change.

## Bare React Native

```bash
npm i react-native-pose-detection expo@58   # React Native 0.88; expo@57 on 0.86, expo@56 on 0.85
npx react-native-pose-detection fetch-model full
cd ios && pod install                       # after the wiring below
```

`expo` is not a typo and it does not turn your app into an Expo app. This package is built with
the Expo Modules API, and that API's autolinking is what finds the native module. You need the
`expo` package for autolinking. You do not need the config plugin, `app.json`, or prebuild.

[Each Expo SDK is built against one React Native](https://docs.expo.dev/versions/latest/#each-expo-sdk-version-depends-on-a-react-native-version),
so take the one that matches yours: `expo@56` for React Native 0.85, `expo@57` for 0.86 and
`expo@58` for 0.88. All three are supported, so there is no need to upgrade React Native first. npm
cannot catch a mismatch, since `expo` accepts any React Native, and a mismatch shows up later:
`expo@57` on React Native 0.85 fails to compile for Android. So `fetch-model` warns about one and
installs anyway, and `doctor` fails on it, both naming the version to install.

**Starting a new app?** Create it from Expo's bare template: a plain React Native app with
`android/` and `ios/` checked in, on the React Native the newest Expo SDK is built for, with the
[wiring below](#wiring-expo-modules-into-an-existing-app) and the iOS 16.4 target already done.

```bash
npx create-expo-app@latest MyApp --template bare-minimum
```

The React Native CLI's default can have no Expo SDK at all, since Expo skips some React Native
versions, such as 0.87. On one of those, `doctor` names the newest pair this package supports.

**An app that already has `expo` keeps it.** Install the package alone,
`npm i react-native-pose-detection`: an `expo@…` in the command replaces the SDK you have, and
npm does it without asking. Leave `expo` out, and npm adds the newest SDK, whatever your React
Native is, which is why the command above names one. If the app uses other Expo packages too,
`npx expo install --check` checks each of them against the SDK and names the versions to install;
`doctor` only compares `expo` with React Native.

This package needs Expo SDK 56 and React Native 0.85 or newer. Below that npm refuses the install
with `ERESOLVE`, naming `peer expo@">=56"`; yarn, pnpm and `--legacy-peer-deps` only warn and
install it anyway, and `doctor` then fails on the version, see
[troubleshooting](./troubleshooting.md#npm-refuses-the-install-with-eresolve).

### Wiring Expo modules into an existing app

`npx install-expo-modules@latest` makes the edits below for you: it adds the `expo` that matches your
React Native, raises iOS to 16.4 in both places and wires both native projects. On a React Native
with no Expo SDK, such as 0.87, it stops with `Unable to find compatible Expo SDK version`. Two
things to check after it, as of version 0.18.3:

- **Android release builds.** If `assembleRelease` stops at `createBundleReleaseJsAndAssets` with
  "uses this output of task", change the `cliFile` line it added to `android/app/build.gradle`, so
  that it finds Expo's CLI wherever npm put it:

  ```groovy
  cliFile = new File(["node", "--print", "require.resolve('@expo/cli', { paths: [require.resolve('expo/package.json')] })"].execute(null, rootDir).text.trim())
  ```

- **iOS on React Native 0.88.** A new app from the React Native CLI starts from `SceneDelegate.swift`,
  which the installer does not convert yet. Create the app from Expo's bare template instead, as
  above. An app upgraded from an older version, with no `SceneDelegate.swift`, converts fine, but
  needs the [scene delegate below](#scene-delegate) before you build it with Xcode 27.

To make the edits by hand, or to check what the installer did, follow the rest of this section. A
working copy of all of them is [`example/bare`](../example/bare), which CI builds on every push that
changes code.

`android/settings.gradle`, above `include ':app'`, merged into the `pluginManagement`, `plugins`
and `extensions.configure` blocks the template already has rather than added beside them:

```groovy
pluginManagement {
  def expoPluginsPath = new File(
    providers.exec {
      workingDir(rootDir)
      commandLine("node", "--print", "require.resolve('expo-modules-autolinking/package.json', { paths: [require.resolve('expo/package.json')] })")
    }.standardOutput.asText.get().trim(),
    "../android/expo-gradle-plugin"
  ).absolutePath
  includeBuild(expoPluginsPath)
}

plugins { id("expo-autolinking-settings") }

extensions.configure(com.facebook.react.ReactSettingsExtension) { ex ->
  ex.autolinkLibrariesFromCommand(expoAutolinking.rnConfigCommand)
}
expoAutolinking.useExpoModules()
expoAutolinking.useExpoVersionCatalog()
```

`android/build.gradle`, next to the React Native line:

```groovy
apply plugin: "expo-root-project"
```

`MainApplication.kt`, so Expo modules are registered with the host:

```kotlin
import expo.modules.ExpoReactHostFactory

override val reactHost: ReactHost by lazy {
  ExpoReactHostFactory.getDefaultReactHost(applicationContext, PackageList(this).packages)
}
```

`MainActivity.kt`, so Expo modules see the activity callbacks:

```kotlin
import expo.modules.ReactActivityDelegateWrapper

override fun createReactActivityDelegate(): ReactActivityDelegate =
    ReactActivityDelegateWrapper(
        this,
        BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled),
    )
```

### iOS

`ios/<App>/Info.plist`. There is no manifest merging on iOS, so this key has to be yours:

```xml
<key>NSCameraUsageDescription</key>
<string>We use the camera to analyze your movement.</string>
```

Deployment target 16.4 or higher, because that is what `ExpoModulesCore` requires from Expo SDK
56, and in two places, since React Native's template sets both to 15.1. In `ios/Podfile`, where a
lower target makes Expo's autolinking silently skip every one of its pods, which surfaces as
CocoaPods failing to find `ExpoModulesCore`:

```ruby
platform :ios, '16.4'
```

And on the app target in Xcode, **General → Minimum Deployments**, which is
`IPHONEOS_DEPLOYMENT_TARGET` in the project. Left at 15.1, the app stops compiling at
`compiling for iOS 15.1, but module 'Expo' has a minimum deployment target of iOS 16.4`.
`doctor` checks this one.

A bare app also needs Expo's autolinking in its `Podfile`, the counterpart of
`expo-autolinking-settings` in `settings.gradle`. `install-expo-modules` writes it for
you; by hand it is:

```ruby
require File.join(
  File.dirname(`node --print "require.resolve('expo/package.json', { paths: [process.cwd()] })"`),
  "scripts/autolinking"
)

target 'YourApp' do
  use_expo_modules!
  # ...
end
```

And `AppDelegate.swift`, so the modules that autolinking found are registered when React Native
starts, the counterpart of `ExpoReactHostFactory` on Android. With React Native's own factory the
app builds and links, then fails at launch with `Cannot find native module`:

```swift
internal import Expo
import React
import ReactAppDependencyProvider

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?
  let reactNativeFactoryModuleName = "YourApp"
  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()
    reactNativeDelegate = delegate
    reactNativeFactory = factory
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    bridge.bundleURL ?? bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
```

`internal import` matches how Expo's generated module provider imports it; a plain `import Expo`
fails to compile against it.

#### Scene delegate

iOS 27 closes an app built with Xcode 27 at launch unless it starts from a scene delegate. Add
`SceneDelegate.swift` to the app target in Xcode. It opens the window and starts React Native:

```swift
internal import Expo

@objc(SceneDelegate)
class SceneDelegate: ExpoAppSceneDelegate {}
```

And name it in `Info.plist`:

```xml
<key>UIApplicationSceneManifest</key>
<dict>
  <key>UIApplicationSupportsMultipleScenes</key>
  <false/>
  <key>UISceneConfigurations</key>
  <dict>
    <key>UIWindowSceneSessionRoleApplication</key>
    <array>
      <dict>
        <key>UISceneConfigurationName</key>
        <string>Default Configuration</string>
        <key>UISceneDelegateClassName</key>
        <string>SceneDelegate</string>
      </dict>
    </array>
  </dict>
</dict>
```

**On Expo SDK 56** there is no `ExpoAppSceneDelegate`, so build with Xcode 26. Leave out the scene
delegate, `ExpoReactNativeFactoryProvider` and `reactNativeFactoryModuleName`, and start React Native in
`AppDelegate.swift`, above its `return super`:

```swift
window = UIWindow(frame: UIScreen.main.bounds)
factory.startReactNative(withModuleName: "YourApp", in: window, launchOptions: launchOptions)
```

[`example/bare`](../example/bare/ios/PoseExampleBare) has all of these files.

### Android

`android/build.gradle`:

```groovy
minSdkVersion = 24
```

That is enough to build and install. Detection needs Android 9 (API 28), because MediaPipe's native
library does. On an older phone the camera preview still runs, `onError` reports
`DETECTOR_INIT_FAILED` with that reason, and the photo and video functions reject. Set 28 to offer
your app only to phones that can detect.

The camera permission is **already declared** in this package's manifest and the merger adds it
to your app. Declaring it again is fine, and worth doing so your own manifest tells the truth
about what the app uses:

```xml
<uses-permission android:name="android.permission.CAMERA" />
```

Granting it at runtime is still yours to do. The native view reports `PERMISSION_DENIED` and
stops rather than prompting, because when to ask is a product decision.

## Verify

```bash
npx react-native-pose-detection doctor
```

Then build the app again and run it on a real phone. Reloading the JavaScript does not add native code,
and the iOS Simulator has no camera.

## What MediaPipe sends to Google

Detection runs on the phone, and this package never sends a picture, a video or a landmark anywhere.
MediaPipe, the Google library it is built on, does send something.
[Google's terms](https://developers.google.com/edge/mediapipe/legal/tos) say that it sends Google
metrics about its performance and use in your app, and that getting your users' consent, where the
law asks for it, is your job.

From reading the Android library, the figures are:

- your app's ID and version
- which task ran, and how long it took to start
- how many frames it handled or dropped, and how long they took

Pictures and landmarks are not among them. On Android the library also adds the `INTERNET` and
`ACCESS_NETWORK_STATE` permissions to your app. The iOS library contains the same kind of code. We
have read the libraries, not recorded what they send.

MediaPipe has no setting to turn this off. So include it in your privacy policy, in Google Play's
Data safety form and in the App Store's privacy answers.

## Working with a coding assistant

The quickest way is to let it do the setup:
[copy the prompt on the first page](https://khalid999devs.github.io/react-native-pose-detection/#agent) and
paste it into the agent you use. It holds the steps, a rep counter and the common mistakes. Every guide is
also plain Markdown, listed in
[llms.txt](https://khalid999devs.github.io/react-native-pose-detection/llms.txt).

The package carries a short skill: how to install it, a rep counter, and the mistakes that compile and
then do nothing. Any of these links it into your project:

| Your project | Command |
| --- | --- |
| Expo | `npx @expo/agent-cli@latest skills:sync` |
| pnpm 12.11 or later | `pnpm approve` |
| any other | `npx skills sync` |

Or add one line to the `AGENTS.md` in your project, which needs no tool:

```markdown
Before writing pose detection code, read
node_modules/react-native-pose-detection/skills/react-native-pose-detection/SKILL.md
```

## EAS Build

Works with no extra configuration, prebuild runs in the build container and the plugin fetches
the model there. Cache `~/.cache/react-native-pose-detection` to skip the download between builds.

## Android release builds

**Ship an AAB.** MediaPipe ships four ABI slices and a universal APK carries all of them:
10.1 MB for `arm64-v8a`, 7.1 MB for `armeabi-v7a`, 14.3 MB for `x86` and 12.5 MB for `x86_64`,
44.0 MB of native library against the 10.1 MB a phone actually loads. Measured from an
assembled APK on the pinned MediaPipe 0.10.35, see
[ADR 0007](../docs/adr/0007-pin-mediapipe-0-10-35.md).

If you must ship an APK, filter it in your **release** build only:

```groovy
android {
  defaultConfig {
    ndk { abiFilters "arm64-v8a" }
  }
}
```

Leave debug builds alone. Dropping `x86_64` there is what breaks the standard Android Studio
emulator on an Intel, Windows or Linux host.
