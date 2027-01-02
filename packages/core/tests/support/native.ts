// Runs the components outside React Native, over a native side that only records. Import this file
// before anything from src: it is what answers their `expo` and `react-native`.

import Module from 'node:module';
import { mock } from 'node:test';
import { createElement, useImperativeHandle } from 'react';
import type { Ref } from 'react';

import {
  FRAME_META_FLOAT64S,
  HEADER_FLOAT64S,
  HEADER_INDEX,
  SCALARS_PER_FRAME,
  expectedByteLength,
} from '../../src/frames/wire';
import { LANDMARK_COUNT } from '../../src/types/joints';

type Payload = Record<string, unknown>;

export const native = {
  /** False is an app that was not built with the package, such as Expo Go. */
  installed: true,
  /** What a drain returns. */
  frames: new ArrayBuffer(0),
  snapshots: new Map<number, ArrayBuffer>(),
  permission: { status: 'granted', canAskAgain: false } as Payload,
  /** The last props the native view got. */
  props: {} as Payload,
  calls: [] as unknown[][],
  listeners: new Set<{ event: string; listener: (payload: Payload) => void }>(),
  appStateListeners: new Set<(state: string) => void>(),
};

const answer = (name: string, ...args: unknown[]) => native.calls.push([name, ...args]);
const empty = () => new ArrayBuffer(0);

const poseModule = {
  drainFrames: () => native.frames,
  takeTriggerSnapshot: (_stream: number, ticket: number) => native.snapshots.get(ticket) ?? empty(),
  getCameraPermission: async () => native.permission,
  requestCameraPermission: async () => native.permission,
  detectOnImage: async (uri: string, options: Payload) => {
    answer('detectOnImage', uri, options);
    return empty();
  },
  detectOnVideo: async (uri: string, options: Payload, taskId: number) => {
    answer('detectOnVideo', uri, options, taskId);
    return empty();
  },
  cancelDetectOnVideo: (taskId: number) => answer('cancelDetectOnVideo', taskId),
  exportPose: async (uri: string, options: Payload, taskId: number) => {
    answer('exportPose', uri, options, taskId);
    return { uri };
  },
  cancelExportPose: (taskId: number) => answer('cancelExportPose', taskId),
  readLiveState: () => ({}),
  addListener: (event: string, listener: (payload: Payload) => void) => {
    const entry = { event, listener };
    native.listeners.add(entry);
    return { remove: () => native.listeners.delete(entry) };
  },
};

const nativeView = {
  pause: async () => answer('pause'),
  resume: async () => answer('resume'),
};

const COLORS: Record<string, number> = { '#fff': 0xffffffff, orange: 0xffffa500, clear: 0 };

const replacements: Record<string, unknown> = {
  expo: {
    requireNativeModule: (name: string) => {
      if (!native.installed) throw new Error(`Cannot find native module '${name}'`);
      return poseModule;
    },
    requireNativeView: () => (props: Payload) => {
      native.props = props;
      useImperativeHandle(props['ref'] as Ref<typeof nativeView>, () => nativeView, []);
      return createElement('PoseCameraView');
    },
  },
  'react-native': {
    AppState: {
      addEventListener: (_event: string, listener: (state: string) => void) => {
        native.appStateListeners.add(listener);
        return { remove: () => native.appStateListeners.delete(listener) };
      },
    },
    // Signed, as on Android.
    processColor: (color: string) => {
      const packed = COLORS[color];
      return packed === undefined ? undefined : packed | 0;
    },
  },
};

type Load = (request: string, ...rest: unknown[]) => unknown;
const loader = Module as unknown as { _load: Load };
const load = loader._load;
loader._load = (request, ...rest) => replacements[request] ?? load(request, ...rest);

Object.assign(globalThis, {
  __DEV__: true,
  IS_REACT_ACT_ENVIRONMENT: true,
  // Without it the test renderer prints that it is deprecated on the web.
  IS_REACT_NATIVE_TEST_ENVIRONMENT: true,
});

/** Sends the native view's event to the mounted component. */
export function fire(event: string, payload: Payload = {}): void {
  (native.props[event] as (event: { nativeEvent: Payload }) => void)({ nativeEvent: payload });
}

/** A drain of whole-body frames, each filled with its own value. */
export function drainOf(values: number[], droppedCount = 0): ArrayBuffer {
  const floats = LANDMARK_COUNT * 4 + SCALARS_PER_FRAME;
  const buffer = new ArrayBuffer(expectedByteLength(values.length, floats));
  const header = new Float64Array(buffer, 0, HEADER_FLOAT64S);
  header[HEADER_INDEX.frameCount] = values.length;
  header[HEADER_INDEX.droppedCount] = droppedCount;
  header[HEADER_INDEX.floatsPerFrame] = floats;
  header[HEADER_INDEX.jointCount] = LANDMARK_COUNT;
  const body = new Float32Array(
    buffer,
    (HEADER_FLOAT64S + values.length * FRAME_META_FLOAT64S) * 8,
  );
  values.forEach((value, index) => body.fill(value, index * floats, (index + 1) * floats));
  return buffer;
}

/** Collects what is printed while `run` runs, as `[level, first argument]`. */
export async function printed(run: () => unknown): Promise<[string, unknown][]> {
  const lines: [string, unknown][] = [];
  const spies = (['error', 'warn'] as const).map((level) =>
    mock.method(console, level, (first: unknown) => lines.push([level, first])),
  );
  try {
    await run();
  } finally {
    for (const spy of spies) spy.mock.restore();
  }
  return lines;
}
