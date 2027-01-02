import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { loadProject, saveProject, syncModelReference } from '../../plugin/src/pbxproj';
import type { ProjectOptions } from './xcodeProject';
import { xcodeProject } from './xcodeProject';

const FULL = 'App/Resources/pose_landmarker_full.task';
const LITE = 'App/Resources/pose_landmarker_lite.task';

const roots: string[] = [];
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })));

function app(options?: ProjectOptions, name = 'App'): { root: string; file: string } {
  const root = mkdtempSync(join(tmpdir(), 'pose-pbxproj-'));
  roots.push(root);
  const bundle = join(root, 'ios', `${name}.xcodeproj`);
  mkdirSync(bundle, { recursive: true });
  const file = join(bundle, 'project.pbxproj');
  writeFileSync(file, xcodeProject(options));
  return { root, file };
}

async function sync(root: string, variant: string, name = 'App'): Promise<string[]> {
  const project = loadProject(root);
  const { removed } = syncModelReference(project, name, `pose_landmarker_${variant}.task`);
  await saveProject(project);
  return removed;
}

type Entry = { value: string };
type Objects = Record<string, Record<string, Record<string, unknown>>>;

/** What Xcode would see: the model references, what each target bundles, and entries naming nothing. */
function read(root: string): {
  models: { path: string; sourceTree: string }[];
  bundled: Record<string, string[]>;
  dangling: string[];
} {
  const { objects } = loadProject(root).hash.project as { objects: Objects };
  const section = (name: string): [string, Record<string, unknown>][] =>
    Object.entries(objects[name] ?? {}).filter(([key]) => !key.endsWith('_comment'));
  const bare = (value: unknown): string => String(value).replace(/^"|"$/g, '');

  const files = new Map(
    section('PBXFileReference').map(([uuid, ref]) => [uuid, bare(ref['path'])]),
  );
  const builds = new Map(section('PBXBuildFile').map(([uuid, build]) => [uuid, build['fileRef']]));
  const known = new Set([
    ...files.keys(),
    ...builds.keys(),
    ...section('PBXGroup').map(([k]) => k),
  ]);

  const entries = [
    ...section('PBXGroup').flatMap(([, group]) => group['children'] as Entry[]),
    ...section('PBXResourcesBuildPhase').flatMap(([, phase]) => phase['files'] as Entry[]),
  ];
  const bundled = section('PBXNativeTarget').map(([, target]): [string, string[]] => {
    const phases = (target['buildPhases'] as Entry[]).map(
      ({ value }) => objects['PBXResourcesBuildPhase']?.[value]?.['files'] as Entry[],
    );
    return [
      bare(target['name']),
      phases.flat().map(({ value }) => files.get(String(builds.get(value))) ?? 'nothing'),
    ];
  });

  return {
    models: section('PBXFileReference')
      .filter(([, ref]) => bare(ref['path']).endsWith('.task'))
      .map(([, ref]) => ({ path: bare(ref['path']), sourceTree: bare(ref['sourceTree']) })),
    bundled: Object.fromEntries(bundled),
    dangling: entries.map(({ value }) => value).filter((value) => !known.has(value)),
  };
}

test('a first install registers the model in the app target', async () => {
  const { root } = app();
  assert.deepEqual(await sync(root, 'full'), []);
  assert.deepEqual(read(root), {
    models: [{ path: FULL, sourceTree: '<group>' }],
    bundled: { App: [FULL] },
    dangling: [],
  });
});

test('a switch replaces the model, and a second run changes nothing', async () => {
  const { root, file } = app();
  await sync(root, 'full');
  assert.deepEqual(await sync(root, 'lite'), [FULL]);
  assert.deepEqual(read(root).bundled, { App: [LITE] });
  assert.equal(read(root).models.length, 1);

  const once = readFileSync(file, 'utf8');
  await sync(root, 'lite');
  assert.equal(readFileSync(file, 'utf8'), once);
});

test('a second app target keeps the model through a switch', async () => {
  const { root } = app({ targets: [{ name: 'App' }, { name: 'Staging' }], model: FULL });
  await sync(root, 'lite');
  const after = read(root);
  assert.deepEqual(after.bundled, { App: [LITE], Staging: [LITE] });
  assert.deepEqual(after.dangling, []);
});

test('a second app target without the model is left without it', async () => {
  const { root } = app({ targets: [{ name: 'App' }, { name: 'Staging' }] });
  await sync(root, 'full');
  assert.deepEqual(read(root).bundled, { App: [FULL], Staging: [] });
});

test('a model that lost its target membership gets it back', async () => {
  const { root } = app({ targets: [{ name: 'App', withoutModel: true }], model: FULL });
  await sync(root, 'full');
  const after = read(root);
  assert.deepEqual(after.bundled, { App: [FULL] });
  assert.equal(after.models.length, 1);
});

test('beside a Resources folder of its own, the model is still found from ios/', async () => {
  for (const model of [undefined, FULL]) {
    const { root, file } = app({
      resourcesFolder: true,
      ...(model === undefined ? {} : { model }),
    });
    await sync(root, 'full');
    assert.deepEqual(read(root).models, [{ path: FULL, sourceTree: 'SOURCE_ROOT' }]);
    assert.deepEqual(read(root).bundled, { App: [FULL] });

    const once = readFileSync(file, 'utf8');
    await sync(root, 'full');
    assert.equal(readFileSync(file, 'utf8'), once);
  }
});

test('a model dragged in by hand is replaced, with nothing left pointing at it', async () => {
  const dragged = 'App/pose_landmarker_full.task';
  const { root } = app({ model: dragged, modelIn: 'App' });
  assert.deepEqual(await sync(root, 'full'), [dragged]);
  assert.deepEqual(read(root), {
    models: [{ path: FULL, sourceTree: '<group>' }],
    bundled: { App: [FULL] },
    dangling: [],
  });
});

test('a name with a space and an accent survives a switch', async () => {
  const { root } = app({}, 'Café App');
  await sync(root, 'full', 'Café App');
  await sync(root, 'lite', 'Café App');
  assert.deepEqual(read(root).bundled, { App: ['Café App/Resources/pose_landmarker_lite.task'] });
});
