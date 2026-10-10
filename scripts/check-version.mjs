#!/usr/bin/env node
/**
 * Fail when the three version sources disagree: package.json, the Android
 * release config and the Xcode project build settings.
 */
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = false;
const fail = msg => {
  console.error(`check-version: ${msg}`);
  failed = true;
};

const pkg = JSON.parse(
  fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
);
const gradle = fs.readFileSync(
  path.join(root, 'android', 'app', 'build.gradle'),
  'utf8',
);
const pbxproj = fs.readFileSync(
  path.join(root, 'ios', 'InWhen.xcodeproj', 'project.pbxproj'),
  'utf8',
);

const versionName = /versionName "([^"]+)"/.exec(gradle)?.[1];
const versionCode = /versionCode (\d+)/.exec(gradle)?.[1];
const marketing = /MARKETING_VERSION = ([^;]+);/.exec(pbxproj)?.[1];
const projectVersion = /CURRENT_PROJECT_VERSION = (\d+);/.exec(pbxproj)?.[1];

if (versionName !== pkg.version) {
  fail(`package.json ${pkg.version} != build.gradle versionName ${versionName}`);
}
if (marketing !== pkg.version) {
  fail(`package.json ${pkg.version} != MARKETING_VERSION ${marketing}`);
}
if (versionCode == null || projectVersion == null) {
  fail('versionCode or CURRENT_PROJECT_VERSION is missing');
} else if (versionCode !== projectVersion) {
  fail(`versionCode ${versionCode} != CURRENT_PROJECT_VERSION ${projectVersion}`);
}

if (failed) {
  process.exit(1);
}
console.log(`check-version: ${pkg.version} (${versionCode}) aligned`);
