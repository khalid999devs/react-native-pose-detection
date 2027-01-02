import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, mock, test } from 'node:test';

import {
  ANDROID_WIRING,
  IOS_WIRING,
  checkCameraText,
  checkExpoWiring,
  minSdkIn,
} from '../../plugin/src/checks';
import { run } from '../../plugin/src/cli';
import * as log from '../../plugin/src/log';
import type { ProjectOptions } from './xcodeProject';
import { xcodeProject } from './xcodeProject';

const MODEL = 'App/Resources/pose_landmarker_full.task';

const SETTINGS = `pluginManagement { includeBuild("../node_modules/@react-native/gradle-plugin") }
plugins { id("com.facebook.react.settings") }
extensions.configure(com.facebook.react.ReactSettingsExtension){ ex -> ex.autolinkLibrariesFromCommand() }
include ':app'`;

const PODFILE = `require Pod::Executable.execute_command('node', ['-p', 'require.resolve("react-native")'])
target 'App' do
  config = use_native_modules!
  use_react_native!(:path => config[:reactNativePath])
end`;

const roots: string[] = [];
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })));

/** What `doctor` prints for an iOS app, with the model on disk. */
async function doctor(options: ProjectOptions): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'pose-doctor-'));
  roots.push(root);
  const write = (path: string, contents: string): void => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), contents);
  };
  write('package.json', '{"name":"app"}');
  write('ios/App/AppDelegate.swift', '');
  write('ios/Podfile', PODFILE);
  write(`ios/${MODEL}`, 'model');
  write('ios/App.xcodeproj/project.pbxproj', xcodeProject(options));

  const lines: string[] = [];
  const printed = mock.method(log, 'line', (line: string) => void lines.push(line));
  const cwd = process.cwd();
  process.chdir(root);
  try {
    await run(['doctor']);
  } finally {
    process.chdir(cwd);
    printed.mock.restore();
  }
  return lines.join('\n');
}

test('a template without the Expo call fails, on both platforms', () => {
  assert.equal(checkExpoWiring('settings.gradle', SETTINGS, ANDROID_WIRING).status, 'fail');
  assert.equal(checkExpoWiring('Podfile', PODFILE, IOS_WIRING).status, 'fail');

  const commented = `${SETTINGS}\n// expoAutolinking.useExpoModules()`;
  assert.equal(checkExpoWiring('settings.gradle', commented, ANDROID_WIRING).status, 'fail');
});

test('the Expo call passes, in Groovy, Kotlin and Ruby', () => {
  const settings = `${SETTINGS}\nexpoAutolinking.useExpoModules()`;
  assert.equal(checkExpoWiring('settings.gradle', settings, ANDROID_WIRING).status, 'pass');
  const podfile = PODFILE.replace('config =', 'use_expo_modules!\n  config =');
  assert.equal(checkExpoWiring('Podfile', podfile, IOS_WIRING).status, 'pass');
});

test('a file that may link Expo elsewhere is a skip, and so is no file', () => {
  const android = [
    null,
    `${SETTINGS}\napply from: "../gradle/modules.gradle"`,
    `${SETTINGS}\napply(from = "../gradle/modules.gradle.kts")`,
    `${SETTINGS}\nincludeBuild("../build-logic/expo")`,
    "include ':app'\ninclude ':react-native-library'",
  ];
  for (const source of android) {
    assert.equal(checkExpoWiring('settings.gradle', source, ANDROID_WIRING).status, 'skip');
  }
  const ios = [null, `require_relative './pods_helper'\n${PODFILE}`, "target 'App' do\nend"];
  for (const source of ios) {
    assert.equal(checkExpoWiring('Podfile', source, IOS_WIRING).status, 'skip');
  }
  const older = `require_relative '../node_modules/react-native/scripts/react_native_pods'\n${PODFILE}`;
  assert.equal(checkExpoWiring('Podfile', older, IOS_WIRING).status, 'fail');
});

test('minSdkVersion is read from the setting, not from a comment', () => {
  assert.equal(minSdkIn('ext {\n  // minSdkVersion = 21\n  minSdkVersion = 24\n}'), '24');
  assert.equal(minSdkIn('ext { minSdkVersion = 24 }'), '24');
  assert.equal(minSdkIn('# android.minSdkVersion=21\nandroid.minSdkVersion=26'), '26');
  assert.equal(minSdkIn('/*\n * minSdkVersion = 21\n */'), undefined);
});

test('the camera text counts wherever Xcode takes it from, and not when empty', () => {
  const plist = (value: string): string =>
    `<dict>\n<key>NSCameraUsageDescription</key>\n${value}\n</dict>`;
  const generated = `GENERATE_INFOPLIST_FILE = YES;
    INFOPLIST_KEY_NSCameraUsageDescription = "To see you move";`;

  assert.equal(checkCameraText(plist('<string>To see you move</string>'), null).status, 'pass');
  assert.equal(checkCameraText(plist('<string></string>'), null).status, 'fail');
  assert.equal(checkCameraText(plist('<string/>'), null).status, 'fail');
  assert.equal(checkCameraText('<dict></dict>', generated).status, 'pass');
  assert.equal(checkCameraText('<dict></dict>', xcodeProject()).status, 'fail');
  assert.equal(checkCameraText(null, null).status, 'skip');
});

test('an App Clip or a watch app is not taken for the app', async () => {
  for (const type of ['application.on-demand-install-capable', 'application.watchapp2']) {
    const output = await doctor({
      targets: [{ name: 'Extra', type, withoutModel: true }, { name: 'App' }],
      model: MODEL,
    });
    assert.match(output, /✓ model in the app target/);
    assert.doesNotMatch(output, /Extra/);
  }
});

test('the first app is the one the project lists first, and another without the model is a skip', async () => {
  const targets = [{ name: 'App' }, { name: 'App (Staging)', withoutModel: true }];
  const output = await doctor({ targets, section: ['App (Staging)', 'App'], model: MODEL });
  assert.match(output, /✓ model in the app target/);
  assert.match(output, /– model in the app target .*App \(Staging\) does not include it/);
  assert.doesNotMatch(output, /✗ model in the app target/);
});

test('an app target without the model still fails', async () => {
  const output = await doctor({ targets: [{ name: 'App', withoutModel: true }], model: MODEL });
  assert.match(output, /✗ model in the app target/);
});
