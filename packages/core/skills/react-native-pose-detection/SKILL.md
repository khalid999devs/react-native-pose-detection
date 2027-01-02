---
name: react-native-pose-detection
description: Add real-time human pose detection to an Expo or React Native app with react-native-pose-detection. Use for a PoseCamera screen, a skeleton overlay, body landmarks, joint angles, rep counters such as squats and push-ups, hold timers, pose detection on photos or videos, and errors such as MODEL_NOT_FOUND or PERMISSION_DENIED from this package.
license: MIT
---

# react-native-pose-detection

`<PoseCamera>` opens the camera, runs MediaPipe and draws the skeleton in native code. The types in
`build/index.d.ts` are the exact API of the installed version: trust them over memory.

## Check first

- It needs Expo SDK 56 or later, or React Native 0.85 or later with the `expo` package, on iOS 16.4 or
  Android 9 (API 28) and later.
- It does not run in Expo Go or on the web. Use a development build.
- It opens the camera itself. Do not mount it beside VisionCamera or `expo-camera`.
- It has no API for recording video, taking pictures, the torch or zoom.

## Install

Expo: `npx expo install react-native-pose-detection`, then in `app.json`:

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

Then `npx expo prebuild` and `npx expo run:ios --device` or `npx expo run:android --device`, on a real
phone: the iOS Simulator has no camera. Run both again after changing `model`, which is `lite`, `full` or
`heavy`. There is no `model` prop.

Bare React Native: follow
<https://khalid999devs.github.io/react-native-pose-detection/installation.md>. In both, check the result
with `npx react-native-pose-detection doctor`.

## Update

Before changing the version, read
<https://khalid999devs.github.io/react-native-pose-detection/updating.md> and the **Upgrading** part of
every newer version in the changelog, and tell the user what applies to their code. The installed version's
changelog is `node_modules/react-native-pose-detection/CHANGELOG.md`. Then install, build the native app
again and run `doctor`. An over-the-air update alone is not enough.

## Count reps

Use a trigger. It runs natively and sends one event per rep, so `data` stays off.

```tsx
import { useState } from 'react';
import { Button, Linking, Text, View } from 'react-native';
import { PoseCamera, useCameraPermission, type Trigger } from 'react-native-pose-detection';

const TRIGGERS: Trigger[] = [
  {
    id: 'squat',
    enter: {
      all: [
        { visibility: 'leftKnee', above: 0.6 },
        { angle: 'leftKnee', below: 90 },
      ],
    },
    exit: { angle: 'leftKnee', above: 160 },
    emit: 'cycle',
    debounceMs: 300,
  },
];

export function SquatCounter() {
  const [reps, setReps] = useState(0);
  const { granted, canAskAgain, request } = useCameraPermission();

  if (!granted) {
    return (
      <Button
        title={canAskAgain ? 'Allow camera' : 'Open settings'}
        onPress={canAskAgain ? request : Linking.openSettings}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <PoseCamera style={{ flex: 1 }} triggers={TRIGGERS} onTrigger={(e) => setReps(e.count)} />
      <Text>{reps}</Text>
    </View>
  );
}
```

The thresholds are a starting point. Camera position and bodies move them, so tell the user to tune
them. For a hold, use `emit: 'while'` with `throttleMs`. Its events arrive with `phase: 'enter'`.

## Mistakes that compile and do nothing

- `onPose` fires only with `data={{ mode: 'throttled' }}` or `'live'`, and `onPoseBatch` only with
  `'batched'`. The default is `'off'`.
- `y` grows downward: a hand over the head is `{ landmarkY: 'leftWrist', below: 'nose' }`.
- `frame.angles` holds only the joints named in `data.angles`, an `angle` trigger or `overlay.angles`.
- `maxPoses` above 1 does not give two skeletons. The overlay, `onPose` and triggers use the largest body.
  `detectOnImage()` is the one call that returns every body.
- The camera keeps running behind another screen. Pass `active={isFocused}`.

## Shapes that are easy to guess wrong

- `frame.landmarks` is a flat `Float32Array`. Read it with `landmark(frame, 'leftKnee')`, which gives
  `{ x, y, z, visibility }`, with `x` and `y` from 0 to 1. Copy the array with `.slice()` to keep it past the
  callback.
- `await detectOnImage(uri)` gives `PoseFrame[]`.
- `detectOnVideo(uri)` and `exportPose(uri)` return a task with `cancel()`. Await
  `detectOnVideo(uri).frames` and `exportPose(uri).result`.
- `cameraRef.current?.snapshot()` resolves with a `PoseFrame` or `null`, not a picture.

## More

Every guide is plain Markdown. The list is at
<https://khalid999devs.github.io/react-native-pose-detection/llms.txt>. The ones needed most:

- [Props](https://khalid999devs.github.io/react-native-pose-detection/reference/pose-camera.md)
- [Triggers](https://khalid999devs.github.io/react-native-pose-detection/reference/trigger-schema.md)
- [Photos and videos](https://khalid999devs.github.io/react-native-pose-detection/files.md)
- [Troubleshooting](https://khalid999devs.github.io/react-native-pose-detection/troubleshooting.md)
