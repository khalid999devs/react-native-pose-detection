import assert from 'node:assert/strict';
import { test } from 'node:test';

import { optionWarnings } from '../../plugin/src/options';
import type { PoseDetectionPluginOptions } from '../../plugin/src/options';

test('the documented options, or none, are fine', () => {
  assert.deepEqual(optionWarnings(undefined), []);
  const all = {
    model: 'lite',
    cameraPermissionText: 'Counts reps.',
    cacheDir: 'x',
    skipDownload: true,
  };
  assert.deepEqual(optionWarnings(all), []);
});

test('what would be ignored is said', () => {
  const options = { modle: 'lite', skipDownload: 'true', cameraPermissionText: ' ' };
  const warnings = optionWarnings(options as unknown as PoseDetectionPluginOptions);
  assert.equal(warnings.length, 3);
  assert.match(warnings[0] ?? '', /"modle"/);
});
