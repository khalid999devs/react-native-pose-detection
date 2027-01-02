import assert from 'node:assert/strict';
import { test } from 'node:test';

import { native, printed } from './support/native';

import { act, createElement } from 'react';
import { create } from 'react-test-renderer';

import { useCameraPermission } from '../src/permissions/useCameraPermission';
import type { UseCameraPermission } from '../src/permissions/useCameraPermission';

let permission: UseCameraPermission;

function Screen() {
  permission = useCameraPermission();
  return null;
}

async function mount() {
  let root: ReturnType<typeof create>;
  await act(async () => {
    root = create(createElement(Screen));
  });
  return root!;
}

const comeBack = () =>
  act(async () => {
    for (const listener of native.appStateListeners) listener('active');
  });

// First: the module is looked up once and kept.
test('an app built without the package says so in development', async () => {
  native.installed = false;
  let root: Awaited<ReturnType<typeof mount>>;
  const lines = await printed(async () => {
    root = await mount();
  });
  native.installed = true;
  assert.equal(permission.granted, false);
  assert.match(String(permission.error), /Cannot find native module 'PoseDetection'/);
  assert.equal(lines.length, 1);
  assert.match(String(lines[0]?.[1]), /build the app again/);
  await act(async () => root!.unmount());
});

test('a grant made in Settings is seen when the app comes back', async () => {
  native.permission = { status: 'denied', canAskAgain: false };
  const root = await mount();
  assert.equal(permission.status, 'blocked');

  native.permission = { status: 'granted', canAskAgain: false };
  await comeBack();
  assert.equal(permission.status, 'granted');

  await act(async () => root.unmount());
  assert.equal(native.appStateListeners.size, 0);
});
