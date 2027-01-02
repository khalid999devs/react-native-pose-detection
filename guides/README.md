# React Native pose detection

`react-native-pose-detection` finds 33 body landmarks in the camera, a photo or a video, on iOS and
Android, in Expo and bare React Native apps. It draws the skeleton, measures joint angles and counts
reps in native code, with MediaPipe.

```bash
npx expo install react-native-pose-detection
```

```tsx
import { PoseCamera, useCameraPermission } from 'react-native-pose-detection';

export default function App() {
  const permission = useCameraPermission();
  if (!permission.granted) return null;

  return <PoseCamera style={{ flex: 1 }} />;
}
```

That is the whole first screen: a live camera with the skeleton on it. It contains native code, so add
the config plugin and build the app first. [Getting started](./getting-started.md) has every step, for
bare React Native too. Working on the library itself? See [docs/](../docs/README.md).

## Start here

| | |
| --- | --- |
| **1.** [Getting started](./getting-started.md) | Install → live skeleton in five minutes |
| **2.** [Installation](./installation.md) | Expo, bare RN, EAS, release builds |
| **3.** [Camera control](./camera-control.md) | Switching, pausing, the three toggles |
| **4.** [Triggers](./triggers.md) | Business logic that runs natively |
| **5.** [Data delivery](./data-delivery.md) | Getting landmarks out without paying for them |

## Going further

| | |
| --- | --- |
| [Photos and video files](./files.md) | Landmarks from a file, and painted copies of one |
| [What you can build](./recipes.md) | Trigger syntax, feasibility, honest limits |
| [Compared with other libraries](./comparison.md) | When to choose this one, when not to, common mistakes |
| [Performance](./performance.md) | Profiles, the governor, thermal ladder, app size |
| [Troubleshooting](./troubleshooting.md) | When something doesn't work, and the log channel |
| [Updating](./updating.md) | The steps, what a working app may notice, and how to go back |

## API reference

| | |
| --- | --- |
| [`<PoseCamera>` props](./reference/pose-camera.md) | Every prop and its default |
| [Events](./reference/events.md) | Every callback, payload, and error code |
| [Ref methods](./reference/ref-methods.md) | `switchCamera`, `snapshot`, `getState`, … |
| [Functions](./reference/functions.md) | `detectOnImage`, `exportPose`, `setLogLevel`, every other export |
| [Types](./reference/types.md) | `PoseFrame`, `JointName`, wire format |
| [Trigger schema](./reference/trigger-schema.md) | Conditions, emit modes, validation |
| [Camera permission](./reference/permissions.md) | `useCameraPermission`, and why blocked is not denied |
| [Config plugin](./reference/config-plugin.md) | `app.json` options |
| [CLI](./reference/cli.md) | `fetch-model`, `doctor`, `clear-cache` |

## For coding assistants

Every page here is also plain Markdown: add `.md` to its address. The list of them is at
`https://khalid999devs.github.io/react-native-pose-detection/llms.txt`. The npm package carries a
short skill, see [installation](./installation.md#working-with-a-coding-assistant).

## Getting the best performance

Four decisions are yours and they dominate everything else:

| Decision | Impact | Where |
| --- | --- | --- |
| **Keep `data.mode: 'off'`** and use triggers | 60 bridge crossings/sec → ~1 per event | [data delivery](./data-delivery.md) |
| **Pick the right model** | `lite` adds ~5.5 MB, `heavy` ~29.2 MB | [performance](./performance.md#app-size) |
| **Use `select`** to trim the payload | three joints is 48 bytes a frame, not 528 | [data delivery](./data-delivery.md#trimming-the-payload) |
| **Set `active={isFocused}`** | camera off when the screen isn't visible | [camera control](./camera-control.md#lifecycle) |

Everything else, the delegate, the frame rate, the resolutions and the thermal response, is
measured and chosen for you, and every one of those choices can still be overridden per axis.
