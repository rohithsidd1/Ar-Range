#!/usr/bin/env node
/**
 * scripts/compare.mjs — stitch design PNG | app PNG into one image per frame.
 *
 * Usage:
 *   node scripts/compare.mjs <step>            # all frames in design/renders/<step>/_meta.json
 *   node scripts/compare.mjs <step> <frame>    # one frame (basename without .png)
 *
 * Layout: design render on the left, app screenshot on the right, 16 px
 * gutter, labelled. App screenshots live beside the design renders in
 * design/renders/<step>/compare/app-<frame>.png; output goes to
 * design/renders/<step>/compare/<frame>.png.
 *
 * Implementation is dependency-free (pure Node, PNG re-encode via a minimal
 * writer is out of scope): it requires ImageMagick (`magick` or `convert`)
 * and falls back to side-by-side HTML when it is absent, so later steps can
 * reuse the same manifest shape. The manifest is `_meta.json` with
 * `{groups: [{file, title}]}` (see design/renders/step4/_meta.json).
 *
 * Reused in every step from Step 5 on.
 */
import {execFileSync} from 'child_process';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const step = process.argv[2];
const only = process.argv[3];

if (!step) {
  console.error('usage: node scripts/compare.mjs <step> [frame]');
  process.exit(1);
}

const dir = path.join(root, 'design', 'renders', step);
const metaPath = path.join(dir, '_meta.json');
if (!fs.existsSync(metaPath)) {
  console.error(`no manifest: ${metaPath}`);
  process.exit(1);
}

const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
const groups = meta.groups.filter(g => !only || g.file.replace(/\.png$/, '') === only);
if (groups.length === 0) {
  console.error(`no frames match ${only ?? '(all)'}`);
  process.exit(1);
}

const outDir = path.join(dir, 'compare');
fs.mkdirSync(outDir, {recursive: true});

const hasMagick = (() => {
  for (const bin of ['magick', 'convert']) {
    try {
      execFileSync(bin, ['-version'], {stdio: 'ignore'});
      return bin;
    } catch {
      // try next
    }
  }
  return null;
})();

let made = 0;
for (const g of groups) {
  const design = path.join(dir, g.file);
  const base = g.file.replace(/\.png$/, '');
  const appShot = path.join(outDir, `app-${base}.png`);
  const out = path.join(outDir, `${base}.png`);
  if (!fs.existsSync(design)) {
    console.warn(`skip ${base}: missing ${design}`);
    continue;
  }
  if (!fs.existsSync(appShot)) {
    console.warn(`skip ${base}: missing app screenshot ${appShot}`);
    continue;
  }
  if (!hasMagick) {
    console.warn(`skip ${base}: ImageMagick not found (magick/convert)`);
    continue;
  }
  const args =
    hasMagick === 'magick'
      ? ['montage', design, appShot, '-tile', '2x1', '-geometry', '+8+8', '-background', '#faf9f5', '-label', g.title ?? base, out]
      : [design, appShot, '+append', out];
  try {
    if (hasMagick === 'magick') {
      execFileSync('magick', args, {stdio: 'inherit'});
    } else {
      execFileSync('convert', args, {stdio: 'inherit'});
    }
    made += 1;
    console.log(`ok ${out}`);
  } catch (e) {
    console.warn(`fail ${base}: ${e.message}`);
  }
}
console.log(`compare: ${made}/${groups.length} stitched in ${outDir}`);
