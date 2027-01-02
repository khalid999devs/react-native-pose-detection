# What you can build

**Nothing here ships in the library.** Pose detection provides primitives; domain logic is
yours. That line is deliberate: anything that needs to know what activity the user is doing
belongs in your app, tuned against your own users and camera placement. This page is a map of
what the primitives can carry, not a set of finished features.

## The shape of a trigger

Every idea below is the same construction: a condition that opens it, optionally one that closes
it, and a choice of when to hear about it.

```ts
{
  id: string,            // yours, unique, carried on every event
  enter: Condition,      // when this becomes true, the trigger is in
  exit?: Condition,      // when this becomes true afterwards, it is out again
  emit: 'enter' | 'exit' | 'while' | 'cycle',
  minDurationMs?: number, // enter or exit must hold this long before it counts
  debounceMs?: number,    // ignore re-entries this soon after the last fire
  throttleMs?: number,    // for 'while': at most one event per interval
  snapshot?: boolean,     // claim the exact frame the trigger fired on
}
```

A `Condition` reads one signal and compares it. The signals, and what each is good for:

| Signal | Reads | Good for |
| --- | --- | --- |
| `angle` | the unsigned angle at a joint, 0 to 180 | bends and extensions: knees, elbows, hips |
| `landmarkX` / `landmarkY` | a joint's normalized position, or against another joint | above, below, crossed: wrist over shoulder, nose past the hip |
| `visibility` | how confidently a joint is seen, 0 to 1 | gating everything else so it only fires while the body is actually in frame |
| `velocityX` / `velocityY` | how fast a joint or the center of mass is moving | takeoffs, swings, sudden movement |

Conditions compose with `all` and `any`, so "knee bent AND knee visible" is one `enter`.
The full grammar, every property and every validation rule live in the
[trigger schema](./reference/trigger-schema.md); the concepts and the event flow are in
[triggers](./triggers.md).

## What is feasible

Each of these is one or two triggers plus your own numbers. None needs frame data streamed to
JavaScript.

- **Rep counting.** A rep is an enter-and-exit cycle on one angle: bend past a threshold, return
  past another, `emit: 'cycle'` counts once per round trip. `durationMs` on the event is the
  rep's tempo for free. Squats, push-ups, curls, anything with a hinge.
- **Hold and isometric timers.** A position held is `emit: 'while'` with a `throttleMs`: one
  event per second for as long as the body stays inside the window. `minDurationMs` keeps a
  drive-by through the position from starting the clock. Planks, wall sits, balance holds.
- **Jumps and airtime.** Takeoff is upward velocity of the center of mass, which is a **negative**
  `velocityY` because `y` grows downward. With an `exit` for the landing, the cycle's duration is the
  flight time. Feasible as a relative measure; treat height computed from it as an
  estimate, because it assumes takeoff and landing at the same height and moves with frame rate.
- **Position and posture checks.** Comparing one joint against another needs no numbers at all:
  a wrist above a shoulder, a nose sinking below it. With `minDurationMs` this becomes a posture
  warning that fires once, not thirty times a second.
- **Presence and framing.** `visibility` conditions tell you the joints your logic needs are
  actually seen, and they are the gate every other trigger should stand behind. They cannot tell you
  that somebody left: [nobody in frame](#nobody-in-frame) shows what does. When you need
  how much of the frame the body fills, `bodySpan` rides on every frame through
  [data delivery](./data-delivery.md) rather than in a condition.
- **Capture on the moment.** `snapshot: true` claims the exact frame a trigger fired on, so "the
  pose at the top of the jump" is the trigger plus one fetch, not a stream you filter yourself.
- **Form deviation.** A second trigger watching the failure shape of the first: the hip angle
  leaving its window mid-plank, a knee collapsing inward past a bound. Feasible as long as the
  deviation reads on one of the signals above.

## Worked examples

The numbers below are starting points. Tune them with your own camera position and your own users.
Each example asks for the camera permission elsewhere, as [getting started](./getting-started.md#first-camera)
shows.

### Count squats

```tsx
import { useState } from 'react';
import { Text, View } from 'react-native';
import { PoseCamera, type Trigger } from 'react-native-pose-detection';

const TRIGGERS: Trigger[] = [
  {
    id: 'squat',
    enter: { angle: 'leftKnee', below: 90 },
    exit: { angle: 'leftKnee', above: 160 },
    emit: 'cycle',
    debounceMs: 300,
  },
];

export function SquatCounter() {
  const [reps, setReps] = useState(0);

  return (
    <View style={{ flex: 1 }}>
      <PoseCamera style={{ flex: 1 }} triggers={TRIGGERS} onTrigger={(e) => setReps(e.count)} />
      <Text>{reps} squats</Text>
    </View>
  );
}
```

`cycle` fires when the body stands again, so a squat that never comes back up is not counted.

### Time a hold

Both hands over the head, with the seconds running while the pose is held. `holding` repeats during
the hold and `held` fires once at its end, with the length:

```tsx
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { PoseCamera, type Condition, type Trigger } from 'react-native-pose-detection';

// y grows downward, so a hand over the head is `below` the nose.
const ARMS_UP: Condition = {
  all: [
    { landmarkY: 'leftWrist', below: 'nose' },
    { landmarkY: 'rightWrist', below: 'nose' },
  ],
};

const ARM_DOWN: Condition = {
  any: [
    { landmarkY: 'leftWrist', above: 'nose' },
    { landmarkY: 'rightWrist', above: 'nose' },
  ],
};

const TRIGGERS: Trigger[] = [
  { id: 'holding', enter: ARMS_UP, emit: 'while', minDurationMs: 1000, throttleMs: 1000 },
  { id: 'held', enter: ARMS_UP, exit: ARM_DOWN, emit: 'cycle', minDurationMs: 1000 },
];

export function HoldTimer() {
  const [seconds, setSeconds] = useState(0);
  const [last, setLast] = useState(0);
  const startedAt = useRef<number | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <PoseCamera
        style={{ flex: 1 }}
        triggers={TRIGGERS}
        onTrigger={(e) => {
          if (e.id === 'holding') {
            // The first event comes one second in, after `minDurationMs`.
            startedAt.current ??= e.timestamp - 1000;
            setSeconds(Math.round((e.timestamp - startedAt.current) / 1000));
          } else {
            startedAt.current = null;
            setSeconds(0);
            setLast(Math.round((e.durationMs ?? 0) / 1000));
          }
        }}
      />
      <Text>
        {seconds} s now, {last} s last time
      </Text>
    </View>
  );
}
```

`minDurationMs` counts at both ends: a hand that passes by does not start the hold, and a wobble
shorter than a second does not end it. Somebody who walks out of view mid-hold has not ended it
either, so add [nobody in frame](#nobody-in-frame) if that matters.

### Count jumps

```tsx
import { useState } from 'react';
import { Text, View } from 'react-native';
import { PoseCamera, type Trigger } from 'react-native-pose-detection';

const TRIGGERS: Trigger[] = [
  {
    id: 'jump',
    enter: {
      all: [
        { visibility: 'leftAnkle', above: 0.5 },
        { visibility: 'rightAnkle', above: 0.5 },
        { velocityY: 'centerOfMass', below: -0.4 }, // negative is upward
      ],
    },
    emit: 'enter',
    debounceMs: 1500,
  },
];

export function JumpCounter() {
  const [jumps, setJumps] = useState(0);

  return (
    <View style={{ flex: 1 }}>
      <PoseCamera
        style={{ flex: 1 }}
        triggers={TRIGGERS}
        onTrigger={() => setJumps((n) => n + 1)}
      />
      <Text>{jumps} jumps</Text>
    </View>
  );
}
```

Count the events yourself here: `e.count` is completed cycles, so it is still 0 at the first takeoff.
Standing up fast also moves the center of mass up. If that counts as a jump, use a larger negative
number. The speed is in frame heights, so somebody far from the camera moves slower in it.

### Nobody in frame

A trigger reads only frames with a body in them, so nothing fires when somebody leaves, and `onPose`
stops too. Let a trigger repeat while somebody is there, and treat silence as an empty frame:

```tsx
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { PoseCamera, type Trigger } from 'react-native-pose-detection';

const TRIGGERS: Trigger[] = [
  { id: 'seen', enter: { visibility: 'nose', above: 0.5 }, emit: 'while', throttleMs: 500 },
];

export function Framed() {
  const [inFrame, setInFrame] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <View style={{ flex: 1 }}>
      <PoseCamera
        style={{ flex: 1 }}
        triggers={TRIGGERS}
        onTrigger={() => {
          setInFrame(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setInFrame(false), 1500);
        }}
      />
      <Text>{inFrame ? 'Ready' : 'Step into the frame'}</Text>
    </View>
  );
}
```

Use a joint your app needs in place of `nose`. Keep the timer well above `throttleMs`, or a slow
frame reads as an empty one.

## What is not feasible

Honest limits, so you do not discover them in production:

- **Anything needing two reliable skeletons at once.** The model tracks one primary subject
  well; a second body is best-effort. Competitive or partner scenarios are the wrong fit.
- **Absolute distances in meters** from screen coordinates alone. Use ratios against `bodySpan`,
  or `worldLandmarks` where metric coordinates matter.
- **Signals the skeleton does not carry**: grip, contact force, ground pressure, equipment.
- **A body the detector cannot anchor**: no torso in frame means no pose, however the
  thresholds are set.

## Tuning whatever you build

| Symptom | Fix |
| --- | --- |
| Fires twice per rep | Widen the gap between the `enter` and `exit` thresholds; add `debounceMs` |
| Misses reps | Loosen thresholds, or check the joint is visible throughout the movement |
| Fires when nobody is there | Gate with a `visibility` condition |
| Works close, fails far away | Compare joints against each other instead of fixed coordinates |
| Erratic at frame edges | Raise the visibility gate; reposition the camera |

Thresholds are yours to find: camera placement, lens, lighting and your users' bodies all move
them, which is exactly why they are not defaults in a library.
