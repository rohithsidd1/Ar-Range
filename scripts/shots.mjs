#!/usr/bin/env node
/**
 * scripts/shots.mjs — drive the app on the simulator and capture frames.
 *
 * Usage:
 *   npm run shots -- <step>            # every flow in scripts/flows/<step>/
 *   npm run shots -- <step> <flow>     # one flow (basename without .yaml)
 *
 * Each flow is a Maestro script (see scripts/flows/) that ends in
 * `takeScreenshot: app-<frame>` (Maestro appends `.png` and drops it in its
 * own run folder). This script runs the flows one by one and copies each
 * screenshot to `design/renders/<step>/compare/app-<frame>.png`, where
 * `scripts/compare.mjs` picks it up.
 *
 * Prerequisites (documented in scripts/README.md):
 *   - Maestro on PATH (`curl -Ls "https://get.maestro.mobile.dev" | bash`)
 *   - a booted iPhone simulator at 390 x 844 with the app installed
 *     (`npx react-native run-ios --simulator "iPhone 16e"`, or the headless
 *     xcodebuild + simctl install path in the README)
 *   - Metro running (`npx react-native start`), local Supabase up and seeded
 *     (`supabase start`, then the SQL in supabase/verify/seed_demo.sql)
 *
 * Flows always start from `launchApp: {clearState: true}`, so every flow is
 * independent and re-runnable; backend rows are never mutated (flows type
 * but never submit).
 */
import {execFileSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath} from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const step = process.argv[2];
const only = process.argv[3];

if (!step) {
  console.error('usage: node scripts/shots.mjs <step> [flow]');
  process.exit(1);
}

const flowsDir = path.join(root, 'scripts', 'flows', step);
if (!fs.existsSync(flowsDir)) {
  console.error(`no flows: ${flowsDir}`);
  process.exit(1);
}

const outDir = path.join(root, 'design', 'renders', step, 'compare');
fs.mkdirSync(outDir, {recursive: true});

const maestroHome = path.join(os.homedir(), '.maestro', 'bin', 'maestro');
const maestroBin = fs.existsSync(maestroHome) ? maestroHome : 'maestro';

const flows = fs
  .readdirSync(flowsDir)
  .filter(f => f.endsWith('.yaml'))
  .filter(f => !only || f.replace(/\.yaml$/, '') === only)
  .sort();
if (flows.length === 0) {
  console.error(`no flows match ${only ?? '(all)'}`);
  process.exit(1);
}

/** The `takeScreenshot:` target inside a flow (Maestro appends .png). */
const shotNameOf = flowFile => {
  const src = fs.readFileSync(path.join(flowsDir, flowFile), 'utf8');
  const m = src.match(/takeScreenshot:\s*(\S+)/);
  return m ? m[1].replace(/\.png$/, '') : null;
};

/** Newest Maestro run folder (maestro drops screenshots under it). */
const newestRunDir = () => {
  const base = path.join(os.homedir(), '.maestro', 'tests');
  const dirs = fs
    .readdirSync(base)
    .map(d => path.join(base, d))
    .filter(d => fs.statSync(d).isDirectory());
  dirs.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return dirs[0];
};

const findShot = (runDir, name) => {
  const hits = [];
  const walk = dir => {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(p);
      } else if (e.name === `${name}.png`) {
        hits.push(p);
      }
    }
  };
  walk(runDir);
  hits.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return hits[0];
};

let ok = 0;
for (const flow of flows) {
  const shot = shotNameOf(flow);
  if (!shot) {
    console.warn(`skip ${flow}: no takeScreenshot step`);
    continue;
  }
  console.log(`--- ${flow} -> ${shot}.png`);
  try {
    execFileSync(
      maestroBin,
      ['test', path.join(flowsDir, flow)],
      {
        stdio: 'inherit',
        env: {...process.env, MAESTRO_CLI_NO_ANALYTICS: '1'},
      },
    );
  } catch {
    console.warn(`flow ${flow} FAILED (continuing)`);
    continue;
  }
  const found = findShot(newestRunDir(), shot);
  if (!found) {
    console.warn(`flow ${flow}: screenshot ${shot}.png not found in run dir`);
    continue;
  }
  fs.copyFileSync(found, path.join(outDir, `${shot}.png`));
  console.log(`ok compare/${shot}.png`);
  ok += 1;
}
console.log(`shots: ${ok}/${flows.length} captured in ${outDir}`);
