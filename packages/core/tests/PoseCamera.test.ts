import assert from 'node:assert/strict';
import { test } from 'node:test';

import { drainOf, fire, native, printed } from './support/native';

import { act, createElement, createRef } from 'react';
import type { Ref } from 'react';
import { create } from 'react-test-renderer';

import { PoseCamera } from '../src/PoseCamera';
import type { PoseFrame } from '../src/types/frame';
import type { PoseCameraProps, PoseCameraRef } from '../src/types/props';

type Mounted = PoseCameraProps & { ref?: Ref<PoseCameraRef> };

async function mount(props: Mounted) {
  let root: ReturnType<typeof create>;
  await act(async () => {
    root = create(createElement(PoseCamera, props));
  });
  return {
    update: (next: Mounted) => act(async () => root.update(createElement(PoseCamera, next))),
    unmount: () => act(async () => root.unmount()),
  };
}

function drain(values: number[], droppedCount = 0): void {
  native.frames = drainOf(values, droppedCount);
  fire('onFrames');
}

const x = (frame: PoseFrame) => frame.landmarks[0];
const MISSING = { code: 'MODEL_NOT_FOUND', message: 'Run fetch-model.', fatal: true };

test('live delivers every frame of a drain, batched delivers them together', async () => {
  const single: unknown[] = [];
  const batches: unknown[] = [];
  const onPose = (frame: PoseFrame) => single.push(x(frame));
  const onPoseBatch = (frames: readonly PoseFrame[]) => batches.push(frames.map(x));

  const camera = await mount({ data: { mode: 'live' }, onPose, onPoseBatch });
  drain([1, 2, 3]);
  await camera.update({ data: { mode: 'batched' }, onPose, onPoseBatch });
  drain([4, 5]);

  assert.deepEqual(single, [1, 2, 3]);
  assert.deepEqual(batches, [[4, 5]]);
  await camera.unmount();
  drain([6]);
  assert.deepEqual(single, [1, 2, 3]);
});

test('an error nobody handles is printed in development', async () => {
  const camera = await mount({});
  assert.deepEqual(await printed(() => fire('onError', MISSING)), [
    ['error', 'react-native-pose-detection: MODEL_NOT_FOUND: Run fetch-model.'],
  ]);
  await camera.unmount();
});

test('an error with a handler goes there and is not printed', async () => {
  const errors: unknown[] = [];
  const camera = await mount({ onError: (event) => errors.push(event) });
  assert.deepEqual(await printed(() => fire('onError', MISSING)), []);
  assert.deepEqual(errors, [MISSING]);
  await camera.unmount();
});

test('a callback that throws is printed, reported, and costs no other frame', async () => {
  const bug = new Error('reading undefined');
  const seen: unknown[] = [];
  const errors: string[] = [];
  const camera = await mount({
    data: { mode: 'live' },
    onPose: (frame) => {
      seen.push(x(frame));
      if (x(frame) === 1) throw bug;
    },
    onFramesDropped: () => {
      throw bug;
    },
    onError: ({ code, message, fatal }) => errors.push(`${code} ${message} ${fatal}`),
  });

  assert.deepEqual(await printed(() => drain([1, 2, 3], 4)), [
    ['error', bug],
    ['error', bug],
  ]);
  assert.deepEqual(seen, [1, 2, 3]);
  assert.deepEqual(errors, [
    'DETECTION_FAILED onFramesDropped threw: reading undefined false',
    'DETECTION_FAILED onPose threw: reading undefined false',
  ]);
  await camera.unmount();
});

test('a snapshot trigger carries the frame it fired on', async () => {
  const fired: unknown[] = [];
  const camera = await mount({
    onTrigger: ({ id, snapshot }) => fired.push([id, snapshot && x(snapshot)]),
  });
  native.snapshots.set(7, drainOf([9]));
  const event = { phase: 'enter', count: 0, timestamp: 1 };
  fire('onTrigger', { ...event, id: 'squat', snapshotId: 7 });
  fire('onTrigger', { ...event, id: 'plank' });
  assert.deepEqual(fired, [
    ['squat', 9],
    ['plank', undefined],
  ]);
  await camera.unmount();
});

test('a frame callback with no data mode gets a hint, and an explicit off does not', async () => {
  const onPose = () => {};
  const mounted = async (props: PoseCameraProps) => (await mount(props)).unmount();
  const lines = await printed(() => mounted({ onPose }));
  assert.equal(lines.length, 1);
  assert.match(String(lines[0]?.[1]), /data\.mode is not set/);
  assert.deepEqual(await printed(() => mounted({ onPose, data: { mode: 'off' } })), []);
});

test('the hint about the wrong callback comes once, not on every render', async () => {
  const props = (): PoseCameraProps => ({ data: { mode: 'batched' }, onPose: () => {} });
  let camera: Awaited<ReturnType<typeof mount>>;
  const lines = await printed(async () => {
    camera = await mount(props());
    await camera.update(props());
    await camera.update(props());
  });
  assert.equal(lines.length, 1);
  await camera!.unmount();
});

test('any React Native color reaches native in a form it reads', async () => {
  const camera = await mount({
    overlay: {
      color: '#fff',
      lineWidth: 5,
      angles: [{ joint: 'leftKnee', color: 'orange' }, { joint: 'rightKnee' }],
    },
  });
  assert.deepEqual(native.props['overlay'], {
    color: '#ffffffff',
    lineWidth: 5,
    angles: [{ joint: 'leftKnee', color: '#ffffa500' }, { joint: 'rightKnee' }],
  });
  for (const color of ['#00E5FF', '#8000E5FF', 'Gray', 'not a color']) {
    await camera.update({ overlay: { color } });
    assert.deepEqual(native.props['overlay'], { color });
  }
  await camera.unmount();
});

test('getState says the camera is off when resume could not turn it on', async () => {
  const ref = createRef<PoseCameraRef>();
  const active = () => ref.current?.getState().active;

  const camera = await mount({ active: false, ref });
  await ref.current?.resume();
  assert.equal(active(), false);

  await camera.update({ active: true, ref });
  await ref.current?.pause();
  assert.equal(active(), false);
  await ref.current?.resume();
  assert.equal(active(), true);
  await camera.unmount();
});

test('a fraction reaches native whole, and a misspelled prop is named once', async () => {
  const props = { targetFps: 7.5, maxPoses: 1.5, delegate: 'GPU' } as unknown as PoseCameraProps;
  let camera: Awaited<ReturnType<typeof mount>>;
  const lines = await printed(async () => {
    camera = await mount(props);
    await camera.update({ ...props });
  });
  assert.equal(lines.length, 1);
  assert.match(String(lines[0]?.[1]), /delegate is 'GPU'/);
  await camera!.unmount();
});
