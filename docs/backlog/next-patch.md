# Next patch

Nothing here changes a native binary, so none of it needs a phone. What is merged and not released
yet is under `## Unreleased` in [the changelog](../../packages/core/CHANGELOG.md).

## Repository

Nothing here changes a published file, so it can land at any time.

- [ ] **CI-4 · P2 · [#30](https://github.com/khalid999devs/react-native-pose-detection/issues/30) · Link-check `docs/development-plan.md`.**
  - **Today:** `exclude_path` in [lychee.toml](../../lychee.toml) lists `"docs/development"` to skip
    the private working folder. lychee reads that entry as a regular expression, so it also skips
    `docs/development-plan.md`, locally and in CI.
  - **Fix:** `"docs/development/"`.
  - **Check:** `npm run lint:links` now checks the development plan. All 22 of its links passed on
    2026-09-28.
- [ ] **EX-8 · P2 · [#29](https://github.com/khalid999devs/react-native-pose-detection/issues/29) · Remove `newArchEnabled` from the Expo example.**
  - `"newArchEnabled": true` in [app.json:7](../../example/expo/app.json#L7). Expo runs only the
    new architecture, and `npx expo-doctor` reports the key as obsolete.
  - **Check:** CI's two Expo cells build as before.
- [ ] **EX-9 · P3 · [#28](https://github.com/khalid999devs/react-native-pose-detection/issues/28) · Review the monorepo Metro settings in the Expo example.**
  - `watchFolders`, `nodeModulesPaths` and `disableHierarchicalLookup` in
    [example/expo/metro.config.js](../../example/expo/metro.config.js). `npx expo-doctor` flags
    `disableHierarchicalLookup`, and Expo's docs say `expo/metro-config` has set up monorepos on its
    own since SDK 52.
  - The bare example keeps its copy, because it builds on `@react-native/metro-config`, which does
    no monorepo setup.
  - **Fix:** remove the three settings if Metro still resolves `react-native-pose-detection` from
    the workspace without them.
  - **Check:** start Metro in `example/expo`, load the app on a simulator, then run CI.
