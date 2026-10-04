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
 * design/renders/<step>/compare/app-<frame>.png — drop them there from a
 * device or simulator (Step 12 removed the Maestro driver that used to
 * capture them, so nothing in this repo writes them for you); output goes to
 * design/renders/<step>/compare/<frame>.png, and every stitched pair is
 * stacked into the contact sheet `design/renders/<step>/contact.png`.
 *
 * Both sides are scaled to the same height (1600 px, the design's 2x) so
 * rows line up. The app shot is a 390 x 844 pt device screenshot, so the
 * 54 pt iOS status bar is cropped off the top first — the design frames
 * carry no status bar. The home indicator stays: it is a translucent
 * overlay, and cropping it would cut the tab bar it floats over.
 *
 * Needs ImageMagick (`magick`). Step 6b added the same-height scaling and
 * the contact sheet; earlier steps only montaged unscaled pairs.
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
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-'));

const hasMagick = (() => {
  try {
    execFileSync('magick', ['-version'], {stdio: 'ignore'});
    return true;
  } catch {
    return false;
  }
})();

if (!hasMagick) {
  console.error('ImageMagick not found (magick). `brew install imagemagick`.');
  process.exit(1);
}

/** Height both sides scale to: the design's own 2x height. */
const HEIGHT = 1600;
/** iOS status bar on the 390 pt simulator, in device pixels (@3x). */
const STATUS_PX = 54 * 3;

const norm = (src, dst, cropTop) => {
  const args = [];
  if (cropTop > 0) {
    // Crop the status bar, then scale the content to the common height.
    args.push(src, '-crop', `+0+${cropTop}`, '+repage');
  } else {
    args.push(src);
  }
  args.push('-resize', `x${HEIGHT}`, dst);
  execFileSync('magick', args, {stdio: 'ignore'});
};

let made = 0;
const stitched = [];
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
  try {
    const d = path.join(tmpDir, `${base}-d.png`);
    const a = path.join(tmpDir, `${base}-a.png`);
    norm(design, d, 0);
    norm(appShot, a, STATUS_PX);
    execFileSync(
      'magick',
      [
        'montage',
        d,
        a,
        '-tile',
        '2x1',
        '-geometry',
        `+8+8`,
        '-background',
        '#faf9f5',
        '-font',
        '/System/Library/Fonts/Helvetica.ttc',
        '-fill',
        '#1f1e1d',
        '-pointsize',
        '28',
        '-label',
        `design | app — ${g.title ?? base}`,
        out,
      ],
      {stdio: 'ignore'},
    );
    made += 1;
    stitched.push(out);
    console.log(`ok ${out}`);
  } catch (e) {
    console.warn(`fail ${base}: ${e.message}`);
  }
}
console.log(`compare: ${made}/${groups.length} stitched in ${outDir}`);

// Contact sheet: every stitched pair stacked with its frame name.
if (stitched.length > 0 && !only) {
  stitched.sort();
  const contact = path.join(dir, 'contact.png');
  try {
    execFileSync(
      'magick',
      [
        'montage',
        ...stitched,
        '-tile',
        '1x',
        '-geometry',
        '+0+48',
        '-background',
        '#ffffff',
        '-font',
        '/System/Library/Fonts/Helvetica.ttc',
        contact,
      ],
      {stdio: 'ignore'},
    );
    console.log(`contact: ${contact}`);
  } catch (e) {
    console.warn(`contact sheet failed: ${e.message}`);
  }
}

fs.rmSync(tmpDir, {recursive: true, force: true});
