# Waiting on others

Items blocked on another project. Each says what to watch and what to do once it moves. Last
checked 2026-12-14, and COMPAT-2 and IOS-2 on 2027-01-02.

- [ ] **COMPAT-2 · P1 · Expo SDK 59 and React Native 0.89.**
  - **Now:** SDK 59 is in beta (`expo@next` is 59.0.7) and pairs with React Native 0.89, which is
    stable. `doctor` already accepts the pair, because it reads the expected React Native from the
    installed `expo`.
  - **On iOS, a new app cannot use this package as it is.** SDK 59's template sets `ios.useCocoaPods` to
    `false`, and Expo's Swift Package Manager plugin skips a module whose podspec links system
    frameworks, as ours does. React Native 0.89's own template has the same default and asks for a
    `Package.swift`. Apps that already exist stay on CocoaPods.
    - **Until then,** the installation guide says to set `ios.useCocoaPods` to `true`, or to create a
      bare app with `--skip-spm`.
    - **The lasting fix** is a real `Package.swift` in the npm package. The one in `packages/core/ios` is
      for the unit tests only and is not published. MediaPipe has a Swift package only from 1.1.0, so
      this goes together with its upgrade, UP-1 in [native.md](./native.md).
  - **The risk on Android:** `ExpoView` runs its layout from a pre-draw listener,
    and only measures when a layout was requested. `PoseCameraView` relies on that layout for the
    preview and the overlay, so check the first layout, rotation, and leaving and returning to the
    screen on a phone.
  - **Keep the `NativeArrayBuffer` name.** SDK 58 deprecates it in favor of `ArrayBuffer`, but on SDK 57
    that name is a different type on both platforms. Rename only when the minimum SDK is 58.
  - **When SDK 59 is stable:**
    1. Build the package into fresh SDK 59 apps, from the default template and from `bare-minimum`,
       on both platforms. On iOS, build with and without `ios.useCocoaPods`.
    2. Add `'0.89': '59'` to `EXPO_SDK_FOR_REACT_NATIVE` in
       [checks.ts](../../packages/core/plugin/src/checks.ts), with a test.
    3. Update the pairs in the README and `guides/installation.md`.
    4. Move the examples, and add 58 to [compat.yml](../../.github/workflows/compat.yml). In
       `example/bare`, drop the `sourceURL(for:)` override from `AppDelegate.swift` and `fabricEnabled`
       from `MainActivity.kt`, both gone in 0.89. The installation guide keeps `fabricEnabled` for
       React Native 0.85 and 0.86.
- [ ] **IOS-2 · P1 · A scene delegate for the bare example.**
  - **By April 2027.** From then on App Store Connect takes only apps built with the iOS 27 SDK, and an
    app built with it fails to launch without scenes. React Native's 0.88 template already does, and Expo
    ships `ExpoAppSceneDelegate` for it. With Xcode 26 the current `AppDelegate` still works.
  - Update the `AppDelegate.swift` block in `guides/installation.md` in the same change.
- [ ] **UPSTREAM-2 · P3 · Two gaps in `install-expo-modules` 0.18.3.**
  - Its `cliFile` line fails Android release builds when npm nests `@expo/cli`, and it does not convert
    the `SceneDelegate.swift` of React Native 0.88's template. Expo's `main` branch already has
    the second fix.
  - **When a newer version is out:** try it on a new React Native 0.88 app, then remove what it fixes
    from `guides/installation.md`.
- [ ] **UPSTREAM-1 · P3 · Heading links on React Native Directory.**
  - The directory's README renderer counts each heading twice. A link to `#upgrading-from-0-1-0`
    points to `#upgrading-from-0-1-0-2` and goes nowhere.
  - The changelog works around it with absolute links to GitHub release pages.
  - The fix belongs in `createSlugger` in `components/Package/MarkdownContentBox/utils.ts` in
    react-native-community/directory. It would fix every package on the site, and no issue was
    open for it as of 2026-09-28.
