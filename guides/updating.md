# Updating

Updating to a newer version takes three steps: install it, build the app again, and run `doctor`. This
page also lists what an app that works today may notice, and how to go back.

## Update the package

See which version you have with `npm ls react-native-pose-detection`. Then, in an Expo app:

```sh
npm install react-native-pose-detection@latest
npx expo prebuild
npx expo run:ios        # and run:android, or a new EAS build
```

In a bare React Native app:

```sh
npm install react-native-pose-detection@latest
cd ios && pod install && cd ..
```

Then build both apps as usual. In either kind of app, check the result:

```sh
npx react-native-pose-detection doctor
```

**An over-the-air update is not enough.** Most fixes are in native code, and the JavaScript and native
parts must be the same version. With EAS Update, give the new build its own `runtimeVersion`.

## Check your app

Five minutes on a real phone cover it:

1. Open the camera screen, switch lenses, leave the screen and come back.
2. Do a few reps of each trigger you use.
3. Run your photo, video or export code, if you have any.
4. On Android, try a release build too. It is shrunk, and a debug build is not.

## From 0.2.0, 0.2.1 or 0.2.2 to 0.2.3

Your code does not have to change. No prop, method, type, event or option was removed or renamed.

| If you use | What you may notice | What to do |
| --- | --- | --- |
| A `velocityX` or `velocityY` trigger | Velocity is steadier, and it now works on slow phones, where it was always empty | Try the trigger again and adjust its number |
| `pause()` | It lasts until `resume()`, a change of `active`, or the screen going away and coming back. A prop change or a trip to the background used to end it | Call `resume()` where you relied on that |
| `facing="auto"` with `switchCamera()` | The chosen lens is kept when the camera restarts | Set `facing="front"` to always come back to the front |
| `data.mode: 'batched'` | `onPoseBatch` runs once more right after detection stops, with the last poses | Nothing, unless you ignore late batches |
| `onError` | It can be called a second time, because a failed start is tried again when `facing`, `profile` or `resolution` changes | Nothing |
| A misspelled value, such as `delegate="GPU"` | A warning in development. The default is still used, as before | Correct the value |
| An app that needs a back camera | Google Play also offers it to devices without one | Declare `android.hardware.camera` as required in your manifest |
| `doctor` in CI | It can fail where it passed: a bare app without Expo modules, or an empty iOS camera text | Fix what it names |

**Planning to move to Expo SDK 58?** Update this package first. SDK 58 shrinks Android release builds by
default, and up to 0.2.2 a shrunk build detects nothing.

## From 0.1.0

The minimum versions went up, and some defaults changed. Read **Upgrading** under
[0.2.2 in the changelog](../packages/core/CHANGELOG.md#022), then the table above.

## Go back to an older version

Install the version you had and build again the same way:

```sh
npm install react-native-pose-detection@0.2.2
```

If an update broke something, please
[open an issue](https://github.com/khalid999devs/react-native-pose-detection/issues) with both version
numbers, so it can be fixed for everyone.

## With a coding assistant

Ask it to read this page before it changes anything. Every release is described in full in the changelog,
which is also installed with the package, at `node_modules/react-native-pose-detection/CHANGELOG.md`.
