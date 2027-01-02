import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { native, printed } from './support/native';

import { exportPose } from '../src/exportPose';
import { detectOnImage, detectOnVideo } from '../src/staticInput';

beforeEach(() => {
  native.calls.length = 0;
});

const sent = () => native.calls[0]?.[2] as Record<string, unknown>;
const taskId = () => native.calls[0]?.[3] as number;
const progress = (event: string, payload: Record<string, unknown>) => {
  for (const entry of native.listeners) if (entry.event === event) entry.listener(payload);
};

test('an empty select means every joint, as on the camera', async () => {
  await detectOnImage('file:///a.jpg', { select: [] });
  assert.equal('select' in sent(), false);
});

test('a select with joints is passed on', async () => {
  await detectOnImage('file:///a.jpg', { select: ['nose'] });
  assert.deepEqual(sent()['select'], ['nose']);
});

test('a video reports its own progress only, and stops listening when done', async () => {
  const seen: number[] = [];
  const task = detectOnVideo('file:///a.mp4', { onProgress: (value) => seen.push(value) });
  progress('onVideoProgress', { taskId: taskId(), progress: 0.5 });
  progress('onVideoProgress', { taskId: taskId() + 1, progress: 0.9 });
  task.cancel();
  await task.frames;
  assert.deepEqual(seen, [0.5]);
  assert.deepEqual(native.calls[1], ['cancelDetectOnVideo', taskId()]);
  assert.equal(native.listeners.size, 0);
});

test('an export passes its overlay on, and false stays false', async () => {
  await exportPose('file:///a.jpg', { overlay: { color: '#fff' }, quality: 0.5 }).result;
  assert.deepEqual(sent(), { overlay: { color: '#ffffffff' }, quality: 0.5 });

  native.calls.length = 0;
  await exportPose('file:///a.jpg', { overlay: false }).result;
  assert.deepEqual(sent(), { overlay: false });

  native.calls.length = 0;
  await exportPose('file:///a.jpg').result;
  assert.deepEqual(sent(), {});
});

test('null options are no options', async () => {
  await exportPose('file:///a.jpg', null as never).result;
  assert.deepEqual(sent(), {});
});

test('a range that ends before it starts is explained', async () => {
  const lines = await printed(async () => {
    await detectOnVideo('file:///a.mp4', { startMs: 2000, endMs: 1000 }).frames;
  });
  assert.match(String(lines[0]?.[1]), /endMs \(1000\) is not after startMs \(2000\)/);
});
