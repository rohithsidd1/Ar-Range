#!/usr/bin/env node
/**
 * scripts/probe-frames.mjs — dump one board's frames as a computed-style tree.
 *
 * Same bundler/iframe walk as render-frames.mjs, but instead of a screenshot
 * it walks every element inside a `.v2-screen` and prints the properties the
 * design actually renders: font shorthand, colour, box metrics, padding,
 * margin, gap, radius, border. Used to derive parity values for a screen
 * instead of eyeballing a PNG.
 *
 *   node scripts/probe-frames.mjs <page> <board-substr> <caption-substr> [--depth N]
 *
 * Example:
 *   node scripts/probe-frames.mjs 06-staff-inventory "Catalog, item" "13 — List"
 */
import path from 'path';
import {fileURLToPath} from 'url';
import {chromium} from 'playwright';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const [page, boardWant, captionWant, ...rest] = process.argv.slice(2);
const depthArg = rest.indexOf('--depth');
const maxDepth = depthArg >= 0 ? Number(rest[depthArg + 1]) : 9;

async function main() {
  const src = path.join(root, 'design', 'pages', page + '.html');
  const browser = await chromium.launch();
  const context = await browser.newContext({viewport: {width: 1400, height: 1600}});
  const pg = await context.newPage();
  await pg.goto('file://' + src);
  await pg.locator('section.board').first().waitFor({timeout: 60000});
  const sections = pg.locator('section.board');
  const nb = await sections.count();

  const deadline = Date.now() + 60000;
  let ready = false;
  while (!ready && Date.now() < deadline) {
    ready = true;
    const kids = pg.mainFrame().childFrames();
    if (kids.length < nb) {
      ready = false;
    } else {
      for (let i = 0; i < nb; i++) {
        if ((await kids[i].locator('.v2-screen').count().catch(() => 0)) === 0) {
          ready = false;
          break;
        }
      }
    }
    if (!ready) await pg.waitForTimeout(500);
  }
  if (!ready) throw new Error('boards never mounted');

  for (let bi = 0; bi < nb; bi++) {
    const board = ((await sections.nth(bi).locator('h2').textContent()) || '').trim();
    if (!board.includes(boardWant)) continue;
    const fr = pg.mainFrame().childFrames()[bi];
    await fr.evaluate(() => {
      const st = document.createElement('style');
      st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
      document.head.appendChild(st);
    });
    const screens = fr.locator('.v2-screen');
    const n = await screens.count();
    for (let i = 0; i < n; i++) {
      const title = await screens
        .nth(i)
        .evaluate(el => {
          const wrap = el.parentElement;
          const sp = wrap && wrap.firstElementChild ? wrap.firstElementChild.querySelectorAll('span') : null;
          return sp && sp[0] ? sp[0].textContent.trim() : '';
        });
      if (captionWant && !title.includes(captionWant)) continue;
      console.log('\n######## ' + board + ' :: ' + title);
      const probe = el0 => {
        const max = 9;
        const out = [];
        const walk = (el, d) => {
          if (d > max) return;
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const own = Array.from(el.childNodes)
            .filter(c => c.nodeType === 3)
            .map(c => c.textContent.trim())
            .filter(Boolean)
            .join(' ');
          const box =
            `${Math.round(r.width)}x${Math.round(r.height)}` +
            ` @${Math.round(r.left - el.closest('.v2-screen').getBoundingClientRect().left)},` +
            `${Math.round(r.top - el.closest('.v2-screen').getBoundingClientRect().top)}`;
          const bits = [
            box,
            cs.display,
            cs.fontSize + '/' + cs.lineHeight + ' ' + cs.fontWeight,
            cs.color,
            cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : '',
            cs.padding !== '0px' ? 'p' + cs.padding : '',
            cs.margin !== '0px' ? 'm' + cs.margin : '',
            cs.gap !== 'normal' && cs.gap !== '0px' ? 'gap' + cs.gap : '',
            cs.borderRadius !== '0px' ? 'r' + cs.borderRadius : '',
            cs.borderTopWidth !== '0px' ? 'b' + cs.borderTopWidth + ' ' + cs.borderTopColor : '',
            cs.textTransform !== 'none' ? cs.textTransform : '',
            cs.letterSpacing !== 'normal' ? 'ls' + cs.letterSpacing : '',
            cs.justifyContent !== 'normal' ? 'jc' + cs.justifyContent : '',
            cs.alignItems !== 'normal' ? 'ai' + cs.alignItems : '',
          ]
            .filter(Boolean)
            .join(' | ');
          const tag = el.tagName.toLowerCase();
          const glyph = /^(svg|path|line|polyline|circle|rect)$/.test(tag)
            ? '<' + tag + ' ' +
              (cs.stroke ? 'stroke=' + cs.stroke : 'fill=' + cs.fill) +
              (cs.strokeWidth ? ' w=' + cs.strokeWidth : '') +
              '>'
            : '';
          out.push('  '.repeat(d) + tag + glyph + ' :: ' + bits + (own ? '  «' + own + '»' : ''));
          Array.from(el.children).forEach(c => walk(c, d + 1));
        };
        walk(el0, 0);
        return out.join('\n');
      };
      const tree = await screens.nth(i).evaluate(probe);
      console.log(tree);
    }
  }
  await browser.close();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});