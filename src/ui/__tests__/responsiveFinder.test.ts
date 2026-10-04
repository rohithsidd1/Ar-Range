import fs from 'fs';
import path from 'path';

import {FINDER, FINDER_WIDE_MIN_WIDTH, layoutFor} from '../responsive';
import {slots} from '../../theme/tokens';

/**
 * THE PICKER PLATE IS SET, NOT MEASURED — AND THE THREE VALUES ARE THE ONES
 * STEP 12b SETTLED ON.
 *
 * `slots.finderPicker` holds them; `FINDER` reads them; `layoutFor` picks the
 * column. The numbers themselves are in the token, with the reason they were
 * chosen (measured 239 / 299 / 271, odd, therefore a layout rule the frames
 * do not let us recover) — this suite pins that the *wiring* cannot drift
 * from the token, so a future edit to a plate height is one number.
 */
describe('the picker finder plate heights — Step 12b', () => {
  it('carries the three settled values in tokens, on the 4 dp grid', () => {
    expect(slots.finderPicker).toEqual({phone: 240, wide: 300, landscape: 272});
    for (const h of Object.values(slots.finderPicker)) {
      expect(h % 4).toBe(0);
    }
  });

  it.each([
    [320, 240],
    [360, 240],
    [399, 240],
    [400, 300],
    [412, 300],
    [430, 300],
    [700, 300],
  ])('a %i-wide window gets a %i-high plate', (width, height) => {
    // Portrait only: the 800 × 360 frames are the landscape arrangement.
    expect(layoutFor(width, 800).finder.height).toBe(height);
  });

  it('steps at exactly 400, which is the width the frames change at', () => {
    // 360 and 412 are the two phone frames in the export, so the boundary is
    // the design's own and not one of the shell's breakpoints.
    expect(FINDER_WIDE_MIN_WIDTH).toBe(400);
    expect(layoutFor(FINDER_WIDE_MIN_WIDTH - 1, 800).finder.height).toBe(240);
    expect(layoutFor(FINDER_WIDE_MIN_WIDTH, 800).finder.height).toBe(300);
  });

  it('takes the landscape plate at 800 × 360, ahead of the width rule', () => {
    // 800 is past 400, so the width rule would say 300; the landscape frame
    // redraws the plate beside its context and says 272, which wins.
    expect(layoutFor(800, 360).finder).toEqual(FINDER.landscape);
    expect(layoutFor(800, 360).finder.height).toBe(272);
    expect(layoutFor(800, 360).finder.reticleWidth).toBe(200);
  });

  it('keeps the phone reticle and only changes its height', () => {
    // The 400 step is about the plate, not the reticle: the frames draw the
    // same 216 × 132 bracket at 360 and at 412.
    expect(FINDER.phone.reticleWidth).toBe(FINDER.wide.reticleWidth);
    expect(FINDER.phone.reticleHeight).toBe(FINDER.wide.reticleHeight);
    expect(FINDER.phone.corner).toBe(FINDER.wide.corner);
  });

  it('hard-codes no height of its own', () => {
    // The point of putting the numbers in tokens: `responsive.ts` must not
    // grow a second copy that can drift.
    const src = fs.readFileSync(
      path.join(__dirname, '..', 'responsive.ts'),
      'utf8',
    );
    const code = src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
    expect(code).not.toMatch(/height:\s*(240|300|272)\b/);
    // Three reads — one per column — and no fourth number anywhere.
    expect(code.match(/slots\.finderPicker/g)).toHaveLength(3);
  });
});
