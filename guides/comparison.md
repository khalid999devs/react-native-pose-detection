# Choosing a pose detection library for React Native

`react-native-pose-detection` is one of several ways to find a body from a React Native app. This
page says when it fits, when it does not, and what to use instead. Facts about other libraries were
checked on 2 January 2027, against their npm pages and their own documentation.

## Use this package when

- your app needs a live camera with a skeleton on it, on iOS and Android
- you want to count reps, time a hold or react to a position, and hear about it once per event
  instead of handling every frame in JavaScript
- you need joint angles, or landmarks from photos and video files
- you use Expo with a development build, or bare React Native with the `expo` package installed

It is MIT licensed. There is no account, no API key and no paid tier.

## Use something else when

| You need | Because | Look at |
| --- | --- | --- |
| Expo Go, or the web | it contains native code for iOS and Android only | TensorFlow.js on the web |
| Pose detection inside an app's existing VisionCamera screen | it opens the camera itself, and two camera sessions cannot run at once | a VisionCamera plugin |
| Several people followed live | the camera view draws and reports one person, the largest in the frame | `react-native-executorch` |
| Ready-made exercises or a form score | it gives you angles, positions and counters, and your app decides what they mean | QuickPose, PoseTracker |
| To record the camera to a video, or take a picture | the camera view does neither. It can paint a skeleton into a file you already have | VisionCamera |
| Hands, faces or objects | it finds body landmarks only | a package made for that task |
| Expo SDK 55 or older, or React Native below 0.85 | it is built on an Expo API that arrived in SDK 56 | a plugin made for your version |

## What it needs

| | |
| --- | --- |
| Expo SDK | 56 or later. 56, 57 and 58 are tested |
| React Native | 0.85 or later, on the version your Expo SDK is built for |
| iOS | 16.4 or later |
| Android | `minSdkVersion` 24. Detection itself needs Android 9 (API 28) or later |
| App size | about 11, 14 or 33 MB more to download on Android, for the `lite`, `full` or `heavy` model. These are [estimates](./performance.md#app-size) |

## The alternatives

| Library | What it is | Landmarks | Skeleton and reps | Latest release |
| --- | --- | --- | --- | --- |
| `react-native-pose-detection` | a camera view, and functions for files, on MediaPipe | 33 | both, in native code | see [npm](https://www.npmjs.com/package/react-native-pose-detection) |
| `react-native-mediapipe-posedetection` | a VisionCamera 4 plugin on MediaPipe. You add the model file | 33 | you write both | 0.4.0, January 2026 |
| `react-native-vision-camera-v3-pose-detection` | a VisionCamera plugin on ML Kit | 33 | you write both | 1.1.3, March 2024 |
| `@thinksys/react-native-mediapipe` | a camera view on MediaPipe | 33 | skeleton | 0.0.21, April 2026 |
| `react-native-executorch` | a general model runtime. Its pose models run on images or in a VisionCamera frame processor | 17, for several people | you write both | 1.0.0, December 2026 |
| `@tensorflow/tfjs-react-native` | TensorFlow.js in JavaScript, with MoveNet or BlazePose | 17 or 33 | you write both | 1.0.0, November 2023 |
| `@quickpose/react-native` | a commercial SDK. It needs an SDK key | 33 | both, with ready-made exercises | 0.7.3, November 2026 |
| `@pose-tracker/react-native-pose-estimation` | a commercial SDK on MoveNet. Keypoints need no key. Reps, angles and a form score do | 17 | reps with a key | 0.3.10, December 2026 |

No speed is compared here, because we have only measured our own. On an iPhone 15 the `full` model
runs at the camera's 30 fps. On a Redmi Note 12, a budget Android phone, `full` runs at about 10 fps
and `lite` at about 15. See [performance](./performance.md).

## The smallest example

```bash
npx expo install react-native-pose-detection
```

Add `"react-native-pose-detection"` to `plugins` in `app.json`, then build the app with
`npx expo prebuild` and `npx expo run:ios` or `npx expo run:android`.

```tsx
import { PoseCamera, useCameraPermission } from 'react-native-pose-detection';

export default function App() {
  const { granted } = useCameraPermission();
  return granted ? <PoseCamera style={{ flex: 1 }} /> : null;
}
```

Next: [getting started](./getting-started.md), or [triggers](./triggers.md) to count reps.

## Common mistakes

These compile and then do nothing, or not what was meant:

- **`onPose` without `data`.** Frames reach JavaScript only after you choose a mode:
  `data.mode: 'throttled'` or `'live'` for `onPose`, `'batched'` for `onPoseBatch`.
- **"Above" on the y axis.** `y` grows downward. A hand over the head is
  `{ landmarkY: 'leftWrist', below: 'nose' }`.
- **`maxPoses={2}` for two skeletons.** It lets the model find more bodies. The live overlay,
  `onPose` and triggers still use the largest one. Only `detectOnImage()` returns them all.
- **An angle nobody asked for.** `frame.angles` holds only the joints named in `data.angles`, in an
  `angle` trigger or in `overlay.angles`.
- **Drawing your own skeleton from `onPose`.** Multiplying by the view's size is wrong: the preview
  is cropped to fill the view, and the front camera's picture is mirrored. See
  [mirroring](./camera-control.md#mirroring).

And these do not exist as people expect:

- `detectOnVideo()` and `exportPose()` return a task, not a promise. Await
  `detectOnVideo(uri).frames` and `exportPose(uri).result`.
- `snapshot()` resolves with landmarks, not a picture.
- `frame.landmarks` is one flat `Float32Array`. Read a joint with `landmark(frame, 'leftKnee')`.
- The model is chosen in `app.json`, or with `fetch-model` in a bare app. It is not a prop.
