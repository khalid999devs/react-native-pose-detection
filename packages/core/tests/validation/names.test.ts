import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PoseCameraProps } from '../../src/types/props';
import { unknownNames } from '../../src/validation/names';

test('every documented value is known', () => {
  assert.deepEqual(unknownNames({}), []);
  const documented: PoseCameraProps = {
    profile: 'unrestricted',
    facing: 'back',
    delegate: 'gpu',
    resolution: '1080p',
    analysisResolution: '360p',
    thermalPolicy: 'critical-only',
    overlay: { only: ['leftKnee'], angles: [{ joint: 'leftKnee' }] },
  };
  assert.deepEqual(unknownNames(documented), []);
});

test('a typo is named with what it can be', () => {
  const typo = { delegate: 'GPU', overlay: { only: ['left_knee'], angles: [{ joint: 'nose' }] } };
  assert.deepEqual(unknownNames(typo as unknown as PoseCameraProps), [
    "delegate is 'GPU', so the default is used. It can be: auto, gpu, cpu.",
    "overlay.only[0] is 'left_knee', not a joint, so it is not drawn.",
    "overlay.angles[0].joint is 'nose', which has no angle, so no arc is drawn.",
  ]);
});
