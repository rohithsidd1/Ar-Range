#!/usr/bin/env node
/**
 * scripts/render-frames.mjs — render design frames to PNG, in the repo.
 *
 * The Round 5 exports under design/pages/ are self-contained "bundler"
 * documents: each mounts its boards as <iframe>s, one <section class="board">
 * per board, each board holding many `div.v2-screen` frames with a caption
 * (title + size) beside each frame. The iframes navigate to blob: URLs in an
 * opaque origin, so parent-page JS cannot read them — but Playwright drives
 * them over CDP, which can. This script screenshots every frame at 2x
 * (deviceScaleFactor=2, so a 360-wide frame renders 720 px) into
 * design/renders/<step>/.
 *
 * Usage:
 *   node scripts/render-frames.mjs <page> <step> [--only <substr>] [--list]
 *
 *   <page>  bundler file without extension, e.g. 03-picker
 *   <step>  render directory, e.g. step5
 *   --only  only frames whose caption contains <substr>
 *   --list  print boards/captions/sizes without screenshotting
 *
 * Output:
 *   design/renders/<step>/raw/<page>--<board>--<caption>.png  every frame
 *   design/renders/<step>/index-<page>.json                   frame inventory
 *   design/renders/<step>/<meta file>                          frames named by
 *     design/renders/<step>/_meta.json when a group matches
 *     {page, board, title, lang?} exactly.
 *
 * Needs: npm i -D playwright + `npx playwright install chromium`.
 * Reused by every step from Step 5b on.
 */
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {chromium} from 'playwright';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function slug(s) {
  return s
    .toLowerCase()
    .replace(/—/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

async function main() {
  const args = process.argv.slice(2);
  const page = args[0];
  const step = args[1];
  const onlyIdx = args.indexOf('--only');
  const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
  const list = args.includes('--list');
  if (!page || !step) {
    console.error('usage: node scripts/render-frames.mjs <page> <step> [--only <substr>] [--list]');
    process.exit(1);
  }

  const src = path.join(root, 'design', 'pages', page + '.html');
  if (!fs.existsSync(src)) {
    console.error('no such page: ' + src);
    process.exit(1);
  }
  const dir = path.join(root, 'design', 'renders', step);
  const rawDir = path.join(dir, 'raw');
  fs.mkdirSync(rawDir, {recursive: true});

  let meta = null;
  const metaPath = path.join(dir, '_meta.json');
  if (fs.existsSync(metaPath)) {
    meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  }

  const browser = await chromium.launch();
  // Tall viewport: the tablet frames are 800x1280 and must fit on screen
  // whole, or the clip only catches the scrolled middle.
  const context = await browser.newContext({deviceScaleFactor: 2, viewport: {width: 1400, height: 1600}});
  const pg = await context.newPage();
  await pg.goto('file://' + src);

  const sections = pg.locator('section.board');
  await sections.first().waitFor({timeout: 60000});
  const nb = await sections.count();
  const kids = () => pg.mainFrame().childFrames();

  // The bundler mounts board pages asynchronously; poll until every board's
  // frame is attached AND every board that has frames has finished mounting
  // them.
  //
  // A board with NO .v2-screen is legitimate and must not block: `02-system`
  // is four specification boards and `09-checklist` opens with a text
  // checklist, neither of which draws a phone frame. Requiring one frame per
  // board is what made those two pages unrenderable — the check timed out on a
  // board that was never going to have a frame. So the rule is "attached", and
  // a frame-less board simply contributes nothing below.
  const deadline = Date.now() + 60000;
  let ready = false;
  while (!ready && Date.now() < deadline) {
    ready = true;
    const ks = kids();
    // Every board's iframe attached...
    if (ks.length < nb) {
      ready = false;
    } else {
      // ...and at least one of them has finished mounting frames. No board is
      // required to have frames: `02-system` is four specification boards and
      // `09-checklist` opens with a text checklist, and neither draws a phone
      // frame. Requiring one frame per board is what made those two pages
      // unrenderable — the check waited for a frame that was never coming.
      let withFrames = 0;
      for (let bi = 0; bi < nb; bi++) {
        const c = await ks[bi].locator('.v2-screen').count().catch(() => 0);
        if (c > 0) withFrames += 1;
      }
      if (withFrames === 0) ready = false;
    }
    if (!ready) await pg.waitForTimeout(500);
  }
  if (!ready) {
    const counts = [];
    for (let bi = 0; bi < nb; bi++) {
      counts.push(
        (await sections.nth(bi).locator('h2').textContent().catch(() => '?')) +
          ': ' +
          (await kids()[bi].locator('.v2-screen').count().catch(() => 0)),
      );
    }
    console.error('timed out waiting for board frames — ' + counts.join(' | '));
    process.exit(1);
  }

  const boards = [];
  for (let bi = 0; bi < nb; bi++) {
    const h2 = await sections.nth(bi).locator('h2').textContent().catch(() => '');
    const board = (h2 || 'board-' + bi).trim();
    const fr = kids()[bi];
    const items = await fr.locator('.v2-screen').evaluateAll(els =>
      els.map(el => {
        const wrap = el.parentElement;
        let title = '';
        let size = '';
        if (wrap && wrap.firstElementChild) {
          const spans = wrap.firstElementChild.querySelectorAll('span');
          if (spans[0]) title = spans[0].textContent.trim();
          if (spans[1]) size = spans[1].textContent.trim();
        }
        const r = el.getBoundingClientRect();
        return {title, size, lang: el.getAttribute('lang') || '', w: Math.round(r.width), h: Math.round(r.height)};
      })
    );
    boards.push({board, count: items.length, items});
  }

  fs.writeFileSync(path.join(dir, 'index-' + page + '.json'), JSON.stringify({page, boards}, null, 1));

  if (list) {
    for (const b of boards) {
      console.log('### ' + b.board + ' (' + b.count + ')');
      b.items.forEach((it, i) => console.log('  ' + (i + 1) + '. ' + it.title + '  [' + it.size + '] lang=' + it.lang + ' ' + it.w + 'x' + it.h));
    }
    await browser.close();
    return;
  }

  let shot = 0;
  let named = 0;
  let failed = 0;
  for (let bi = 0; bi < boards.length; bi++) {
    const b = boards[bi];
    const fr = kids()[bi];
    // Freeze CSS motion (the scan-line sweep loops forever, so the frame
    // is never "stable" for the screenshot check otherwise).
    await fr.evaluate(() => {
      const st = document.createElement('style');
      st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
      document.head.appendChild(st);
    }).catch(() => {});
    const screens = fr.locator('.v2-screen');
    const n = await screens.count();
    for (let i = 0; i < n; i++) {
      const it = b.items[i];
      if (only && !it.title.includes(only)) continue;
      const rawName = page + '--' + slug(b.board) + '--' + slug(it.title || 'frame-' + i) + '.png';
    // Duplicate captions inside one board cannot happen (verified: every
    // board lists distinct captions), so the raw name is unique. Element
    // screenshots hang on the never-stable scan animation, so scroll the
    // frame into view and clip a page shot instead (no stability check).
    const loc = screens.nth(i);
    try {
      await loc.evaluate(el => el.scrollIntoView({block: 'center', inline: 'center', behavior: 'instant'}));
      await pg.waitForTimeout(250);
      const box = await loc.boundingBox();
      if (!box) throw new Error('no bounding box');
      await pg.screenshot({path: path.join(rawDir, rawName), clip: {x: box.x, y: box.y, width: box.width, height: box.height}, animations: 'disabled', caret: 'hide'});
    } catch (e) {
      failed += 1;
      console.warn('FAIL ' + rawName + ': ' + String(e).split('\n')[0]);
      continue;
    }
    shot += 1;
      const g = meta && meta.groups
        ? meta.groups.find(g => g.page === page && g.board === b.board && g.title === it.title && (!g.lang || g.lang === it.lang))
        : null;
      if (g) {
        fs.copyFileSync(path.join(rawDir, rawName), path.join(dir, g.file));
        named += 1;
        console.log('ok ' + g.file + '  <- ' + it.title + ' [' + b.board + ']');
      }
    }
  }

  console.log('render: ' + shot + ' raw frames, ' + named + ' meta-named, ' + failed + ' failed, in ' + dir);
  await browser.close();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
