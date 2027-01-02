import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { installModelFile } from '../../plugin/src/install';
import { resolveModel } from '../../plugin/src/manifest';

const root = mkdtempSync(join(tmpdir(), 'pose-install-'));
after(() => rmSync(root, { recursive: true, force: true }));

const model = {
  ...resolveModel('lite'),
  bytes: 5,
  sha256: createHash('sha256').update('model').digest('hex'),
};

function folders(name: string, contents: string): { source: string; dest: string } {
  const dest = join(root, name, 'assets');
  mkdirSync(dest, { recursive: true });
  for (const other of ['pose_landmarker_full.task', 'pose_landmarker_full (1).task', 'font.ttf']) {
    writeFileSync(join(dest, other), 'other');
  }
  const source = join(root, name, model.fileName);
  writeFileSync(source, contents);
  return { source, dest };
}

test('an install leaves one model and every other file', async () => {
  const { source, dest } = folders('good', 'model');
  assert.equal(await installModelFile(source, dest, model), join(dest, model.fileName));
  assert.deepEqual(readdirSync(dest).sort(), ['font.ttf', model.fileName]);
});

test('a copy that does not verify is not left behind', async () => {
  const { source, dest } = folders('bad', 'wrong');
  await assert.rejects(installModelFile(source, dest, model), /did not verify/);
  assert.deepEqual(readdirSync(dest), ['font.ttf']);
});
