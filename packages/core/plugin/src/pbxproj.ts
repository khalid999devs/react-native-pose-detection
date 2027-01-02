import type { XcodeProject } from 'expo/config-plugins';
import { IOSConfig } from 'expo/config-plugins';
import { writeFile } from 'node:fs/promises';
import { basename } from 'node:path';

import { MODEL_FILE_PATTERN } from './manifest';

// One top-level virtual group with paths relative to `ios/`, as expo-font and expo-asset do.
const RESOURCE_GROUP = 'Resources';

type Reference = { uuid: string; filePath: string; sourceTree: string | undefined };

/** Every model reference, any variant. One left behind after a switch ships a second model. */
function findModelReferences(project: XcodeProject): Reference[] {
  const section = project.pbxFileReferenceSection() as Record<string, unknown>;
  const references: Reference[] = [];

  for (const [uuid, value] of Object.entries(section)) {
    if (uuid.endsWith('_comment') || typeof value !== 'object' || value === null) continue;

    const entry = value as { path?: string; name?: string; sourceTree?: string };
    const raw = entry.path ?? entry.name;
    if (typeof raw !== 'string') continue;

    // A project written on Windows can hold backslashes; normalized, its reference is still found.
    const filePath = raw.replace(/^"|"$/g, '').replace(/\\/g, '/');
    if (MODEL_FILE_PATTERN.test(basename(filePath))) {
      references.push({ uuid, filePath, sourceTree: entry.sourceTree });
    }
  }
  return references;
}

/** `getFirstTarget` is index 0 with no product-type check, so it is only the fallback. */
function applicationTargetUuid(project: XcodeProject): string {
  const application = project.getTarget('com.apple.product-type.application') as
    { uuid?: string } | null | undefined;

  return application?.uuid ?? project.getFirstTarget().uuid;
}

type Entry = { value: string; comment?: string };

/** The objects of one pbxproj section, without the `_comment` keys the parser keeps beside them. */
function objectsOf<T>(project: XcodeProject, section: string): [string, T][] {
  const objects = (project.hash.project.objects[section] ?? {}) as Record<string, unknown>;
  return Object.entries(objects).filter(([key]) => !key.endsWith('_comment')) as [string, T][];
}

/** Every target whose Resources phase holds one of `buildFiles`. */
function targetsBuilding(project: XcodeProject, buildFiles: ReadonlySet<string>): string[] {
  const phases = new Set(
    objectsOf<{ files?: Entry[] }>(project, 'PBXResourcesBuildPhase')
      .filter(([, phase]) => phase.files?.some(({ value }) => buildFiles.has(value)))
      .map(([uuid]) => uuid),
  );
  return objectsOf<{ buildPhases?: Entry[] }>(project, 'PBXNativeTarget')
    .filter(([, target]) => target.buildPhases?.some(({ value }) => phases.has(value)))
    .map(([uuid]) => uuid);
}

/** The group the model goes in, which an app can already have with a folder of its own. */
function resourceGroupHasFolder(project: XcodeProject): boolean {
  const main = project.getPBXGroupByKey(project.getFirstProject().firstProject.mainGroup);
  const child = (main?.children as Entry[] | undefined)?.find(
    ({ comment }) => comment === RESOURCE_GROUP,
  );
  const group = child === undefined ? undefined : project.getPBXGroupByKey(child.value);
  return String(group?.path ?? '').replace(/^"|"$/g, '') !== '';
}

/** By UUID, because `removeResourceFile` deletes by file name and cleans up in one target only. */
function removeReferences(
  project: XcodeProject,
  references: ReadonlySet<string>,
  buildFiles: ReadonlySet<string>,
): void {
  const { objects } = project.hash.project;
  for (const uuid of references) {
    delete objects['PBXFileReference'][uuid];
    delete objects['PBXFileReference'][`${uuid}_comment`];
  }
  for (const uuid of buildFiles) {
    delete objects['PBXBuildFile'][uuid];
    delete objects['PBXBuildFile'][`${uuid}_comment`];
  }
  for (const [, phase] of objectsOf<{ files?: Entry[] }>(project, 'PBXResourcesBuildPhase')) {
    if (phase.files) phase.files = phase.files.filter(({ value }) => !buildFiles.has(value));
  }
  for (const [, group] of objectsOf<{ children?: Entry[] }>(project, 'PBXGroup')) {
    if (group.children) {
      group.children = group.children.filter(({ value }) => !references.has(value));
    }
  }
}

/** Leaves one model referenced, in the app target and every target that had one. Idempotent. */
export function syncModelReference(
  project: XcodeProject,
  projectName: string,
  fileName: string,
): { added: string; removed: string[] } {
  // Not path.join: Xcode reads a backslash as part of the filename, so pbxproj paths use `/`.
  const filepath = [projectName, RESOURCE_GROUP, fileName].join('/');

  const present = findModelReferences(project);
  const removed = [...new Set(present.map(({ filePath }) => filePath))].filter(
    (stale) => stale !== filepath,
  );
  const references = new Set(present.map(({ uuid }) => uuid));
  const buildFiles = new Set(
    objectsOf<{ fileRef?: string }>(project, 'PBXBuildFile')
      .filter(([, { fileRef }]) => fileRef !== undefined && references.has(fileRef))
      .map(([uuid]) => uuid),
  );
  const appUuid = applicationTargetUuid(project);
  const building = targetsBuilding(project, buildFiles);

  IOSConfig.XcodeUtils.ensureGroupRecursively(project, RESOURCE_GROUP);
  // In a group with a folder of its own, a path relative to the group would name no file.
  const fromRoot = resourceGroupHasFolder(project);

  const [current] = present;
  if (
    present.length === 1 &&
    current?.filePath === filepath &&
    (!fromRoot || current.sourceTree === 'SOURCE_ROOT') &&
    building.includes(appUuid)
  ) {
    return { added: filepath, removed };
  }

  removeReferences(project, references, buildFiles);
  IOSConfig.XcodeUtils.addResourceFileToGroup({
    filepath,
    groupName: RESOURCE_GROUP,
    project,
    isBuildFile: true,
    targetUuid: appUuid,
  });

  const added = findModelReferences(project)[0]?.uuid;
  if (added === undefined) return { added: filepath, removed };
  if (fromRoot) project.pbxFileReferenceSection()[added].sourceTree = 'SOURCE_ROOT';

  for (const target of building) {
    if (target === appUuid) continue;
    const file = { uuid: project.generateUuid(), fileRef: added, basename: fileName };
    project.addToPbxBuildFileSection({ ...file, group: RESOURCE_GROUP });
    project.addToPbxResourcesBuildPhase({ ...file, group: RESOURCE_GROUP, target });
  }
  return { added: filepath, removed };
}

export function loadProject(projectRoot: string): XcodeProject {
  return IOSConfig.XcodeUtils.getPbxproj(projectRoot);
}

export async function saveProject(project: XcodeProject): Promise<string> {
  await writeFile(project.filepath, project.writeSync());
  return project.filepath;
}

/** Asked through here so the CLI and the plugin agree in a renamed project. */
export function iosSourceRootName(projectRoot: string): string | null {
  try {
    return basename(IOSConfig.Paths.getSourceRoot(projectRoot));
  } catch {
    return null;
  }
}
