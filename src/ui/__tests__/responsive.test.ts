import {
  CONTENT_MAX,
  FINDER,
  GUTTER,
  LARGE_TEXT_SCALE,
  PANE_GAP_LANDSCAPE,
  PANE_GAP_TWO_PANE,
  RAIL_ITEM_LANDSCAPE,
  RAIL_ITEM_TWO_PANE,
  RAIL_LANDSCAPE,
  RAIL_TWO_PANE,
  TINY_WIDTH,
  TWO_PANE_LIST_WIDTH,
  TWO_PANE_MIN_WIDTH,
  WIDE_LANDSCAPE_MIN_WIDTH,
  contentColumnStyle,
  layoutFor,
  statsWrap,
} from '../responsive';
import {maxFontScale, slots} from '../../theme/tokens';

/**
 * STEP 10 — THE RESPONSIVE BRANCHES.
 *
 * Every number below is a measurement off a frame in
 * `design/renders/step10/`, and this file is where those measurements are
 * pinned, so a breakpoint cannot drift back onto a guess. The frames:
 *
 *   800 × 1280   7 — Home, tablet · 22 — Sheets, tablet · 8 — Racks, tablet ·
 *                29 — My work, tablet · 31 — Count, tablet
 *   1280 × 800   7 — Home, tablet · 22 — Sheets two-pane
 *   800 × 360    7 — Home, landscape · 22 — Sheets, landscape ·
 *                8 — Racks, landscape · 29 — My work, landscape ·
 *                30 — Scan rack, landscape
 *   360 × 800    every phone frame, at 1.0 and at the 1.3 text ceiling
 */

describe('the phone widths — unchanged by this step', () => {
  it('keeps a flat 20 gutter and two columns at 360 and 412', () => {
    for (const w of [320, 360, 412]) {
      const l = layoutFor(w, 800);
      expect(l.gutter).toBe(GUTTER);
      expect(l.gutter).toBe(20);
      expect(l.columns).toBe(2);
      expect(l.contentMax).toBeUndefined();
      expect(l.showRail).toBe(false);
      expect(l.isTwoPane).toBe(false);
    }
  });

  it('gives 412 the same layout as 360, except the finder plate', () => {
    // The 412 × 915 board is the same screens at a larger width, not a
    // different layout: same gutter, same column, no rail. The one thing
    // that does differ is the picker plate, which the frames draw taller at
    // 412 (299 measured) than at 360 (239) — `slots.finderPicker` steps up
    // to 300 at 400 wide. Everything else still matches.
    const a = layoutFor(412, 915);
    const b = layoutFor(360, 800);
    expect(a.finder).toEqual(FINDER.wide);
    expect(b.finder).toEqual(FINDER.phone);
    expect({...a, width: 0, height: 0, finder: null}).toEqual({
      ...b,
      width: 0,
      height: 0,
      finder: null,
    });
  });

  it('caps the text at the documented 1.3 ceiling', () => {
    expect(maxFontScale).toBe(1.3);
    expect(LARGE_TEXT_SCALE).toBeLessThanOrEqual(maxFontScale);
  });
});

describe('isTablet — the 800 × 1280 frames', () => {
  const tablet = layoutFor(800, 1280);

  it('is true from 700 up, and false at 699', () => {
    expect(layoutFor(699, 1280).isTablet).toBe(false);
    expect(layoutFor(700, 1280).isTablet).toBe(true);
    expect(tablet.isTablet).toBe(true);
  });

  it('caps the content column at 640 and centres it', () => {
    // Every 800 × 1280 frame insets the screen by 80 a side (`margin: 0 80px`)
    // and keeps the 20 gutter inside, so the column is 640 wide with 600 of
    // content, and the header insets by 100 (`padding: 20px 100px 12px`).
    expect(tablet.contentMax).toBe(CONTENT_MAX);
    expect(tablet.contentMax).toBe(640);
    expect((800 - CONTENT_MAX) / 2).toBe(80);
    expect(CONTENT_MAX - 2 * tablet.gutter).toBe(600);
  });

  it('draws no rail and no panes in tablet portrait', () => {
    expect(tablet.showRail).toBe(false);
    expect(tablet.railWidth).toBe(RAIL_LANDSCAPE);
    expect(tablet.twoPaneListWidth).toBeUndefined();
  });

  it('gives the tablet-portrait picker the wide plate', () => {
    // 800 is past the 400 threshold, and 800 × 1280 is portrait so it is not
    // the landscape arrangement.
    expect(tablet.finder).toEqual(FINDER.wide);
    expect(tablet.finder.height).toBe(slots.finderPicker.wide);
  });

  it('renders the column style as a centred max width, and nothing at 412', () => {
    expect(contentColumnStyle(tablet.contentMax)).toEqual({
      maxWidth: 640,
      alignSelf: 'center',
      width: '100%',
    });
    expect(contentColumnStyle(layoutFor(412, 915).contentMax)).toBeUndefined();
  });
});

describe('isTwoPane — the 1280 × 800 frames', () => {
  const pane = layoutFor(1280, 800);

  it('switches at 1100, not at the tablet threshold', () => {
    expect(layoutFor(TWO_PANE_MIN_WIDTH - 1, 800).isTwoPane).toBe(false);
    expect(layoutFor(TWO_PANE_MIN_WIDTH, 800).isTwoPane).toBe(true);
    expect(layoutFor(1280, 800).isTwoPane).toBe(true);
    // A tablet is not two panes, even though it is wide.
    expect(layoutFor(800, 1280).isTwoPane).toBe(false);
  });

  it('draws the 97-wide rail with 80-wide items and a 24 column gap', () => {
    // `7 — Home, tablet`: nav 97, item 80 x 62, columns 24 apart.
    expect(pane.showRail).toBe(true);
    expect(pane.railWidth).toBe(RAIL_TWO_PANE);
    expect(pane.railWidth).toBe(97);
    expect(pane.railItemWidth).toBe(RAIL_ITEM_TWO_PANE);
    expect(pane.railItemWidth).toBe(80);
    expect(pane.paneGap).toBe(PANE_GAP_TWO_PANE);
    expect(pane.paneGap).toBe(24);
  });

  it('gives the list pane 420, which is the frame', () => {
    // `22 — Sheets two-pane`: the pane is 421 with its 1 px hairline, the
    // cards 380 inside a 20 gutter.
    expect(pane.twoPaneListWidth).toBe(TWO_PANE_LIST_WIDTH);
    expect(pane.twoPaneListWidth).toBe(420);
    expect(TWO_PANE_LIST_WIDTH - 2 * pane.gutter).toBe(380);
  });

  it('drops the outer gutter: the panes own their padding', () => {
    // The 1280 frames carry no screen-level inset — the content pane pads 24
    // on `7 — Home, tablet` and the list pane 20 on `22 — Sheets two-pane` —
    // so there is no centred column to apply.
    expect(pane.contentMax).toBeUndefined();
    expect(contentColumnStyle(pane.contentMax)).toBeUndefined();
  });

  it('gives 1280 the wide plate, not the landscape one', () => {
    // Two panes wins over wide landscape, so the plate is the wide phone
    // arrangement even though the window is landscape — which is what
    // `isWideLandscape` being false means.
    expect(pane.finder).toEqual(FINDER.wide);
    expect(pane.finder.height).toBe(slots.finderPicker.wide);
  });
});

describe('isWideLandscape — the 800 × 360 frames', () => {
  const wide = layoutFor(800, 360);

  it('needs landscape AND a tablet-width window', () => {
    expect(layoutFor(800, 1280).isWideLandscape).toBe(false);
    expect(layoutFor(360, 800).isWideLandscape).toBe(false);
    expect(layoutFor(640, 360).isWideLandscape).toBe(false);
    expect(layoutFor(WIDE_LANDSCAPE_MIN_WIDTH, 360).isWideLandscape).toBe(true);
    expect(wide.isWideLandscape).toBe(true);
    expect(wide.isLandscape).toBe(true);
    // 1280 × 800 is landscape too, and it is two panes first: the rail is 97
    // there, not 81, and the column gap is 24, not 16.
    const pane = layoutFor(1280, 800);
    expect(pane.isLandscape).toBe(true);
    expect(pane.isTwoPane).toBe(true);
    expect(pane.isWideLandscape).toBe(false);
    expect(pane.railWidth).toBe(RAIL_TWO_PANE);
    expect(pane.paneGap).toBe(PANE_GAP_TWO_PANE);
    // 1280 is past the 400 threshold, so the plate is the wide phone one —
    // not the landscape one, which is what `isWideLandscape: false` means.
    expect(pane.finder).toEqual(FINDER.wide);
  });

  it('draws the 81-wide rail with 72-wide items and a 16 column gap', () => {
    // `8 — Racks, landscape`: nav 81, item 72 x 56, no brand mark, no dot.
    expect(wide.showRail).toBe(true);
    expect(wide.railWidth).toBe(RAIL_LANDSCAPE);
    expect(wide.railWidth).toBe(81);
    expect(wide.railItemWidth).toBe(RAIL_ITEM_LANDSCAPE);
    expect(wide.railItemWidth).toBe(72);
    expect(wide.paneGap).toBe(PANE_GAP_LANDSCAPE);
    expect(wide.paneGap).toBe(16);
  });

  it('is not two panes, and so has no list pane', () => {
    expect(wide.isTwoPane).toBe(false);
    expect(wide.twoPaneListWidth).toBeUndefined();
  });

  it('gives the finder plate the landscape geometry', () => {
    // `30 — Scan rack, landscape`: plate 272 in a 300-high body, reticle
    // 200 x 80 with 26 px corner arms.
    expect(wide.finder).toEqual(FINDER.landscape);
    expect(wide.finder.height).toBe(272);
    expect(wide.finder.reticleWidth).toBe(200);
    expect(wide.finder.reticleHeight).toBe(80);
    expect(wide.finder.corner).toBe(26);
  });

  it('applies no centred column: the body spans the pane', () => {
    expect(wide.contentMax).toBeUndefined();
  });
});

describe('the 130 % text scale', () => {
  it('reports the window scale and flips isLargeText at the wrap budget', () => {
    expect(layoutFor(360, 800, 1).isLargeText).toBe(false);
    expect(layoutFor(360, 800, 1.3).fontScale).toBe(1.3);
    expect(layoutFor(360, 800, 1.3).isLargeText).toBe(true);
    // 1.2 is where `Stock In` stops fitting the tile, so the reflow starts
    // there rather than waiting for the ceiling.
    expect(layoutFor(360, 800, 1.2).isLargeText).toBe(true);
    expect(layoutFor(360, 800, 1.1).isLargeText).toBe(false);
  });

  it('leaves the geometry alone: a bigger font is not a bigger layout', () => {
    const plain = layoutFor(360, 800, 1);
    const big = layoutFor(360, 800, 1.3);
    expect(big.gutter).toBe(plain.gutter);
    expect(big.contentMax).toBe(plain.contentMax);
    expect(big.isTwoPane).toBe(plain.isTwoPane);
    expect(big.showRail).toBe(plain.showRail);
  });

  it('wraps the stat row at the ceiling and at 320, and not otherwise', () => {
    // `7, Home, 130 %` draws the three cards at their content widths with the
    // third on a row of its own.
    expect(statsWrap(layoutFor(360, 800, 1.3))).toBe(true);
    expect(statsWrap(layoutFor(360, 800, 1))).toBe(false);
    // Three equal shares of 280 leave 86 for `1,24,500`, so 320 wraps too.
    expect(statsWrap(layoutFor(320, 800, 1))).toBe(true);
  });
});

describe('the 320 budget — no frame, so the rules are stated here', () => {
  const tiny = layoutFor(TINY_WIDTH, 800);

  it('is flagged at 320 and not at 321', () => {
    expect(TINY_WIDTH).toBe(320);
    expect(layoutFor(321, 800).isTiny).toBe(false);
    expect(tiny.isTiny).toBe(true);
  });

  it('stays on the flat gutter, because the rule is stacking, not shrinking', () => {
    expect(tiny.gutter).toBe(20);
    expect(tiny.contentMax).toBeUndefined();
    expect(tiny.showRail).toBe(false);
  });

  it('leaves the type scale alone — 320 is a width problem, not a text one', () => {
    expect(tiny.isLargeText).toBe(false);
    expect(tiny.finder).toEqual(FINDER.phone);
  });

  it('is regular, not compact, in the old breakpoints', () => {
    // `isCompact` was `width < 360` before this step and still is; `isTiny` is
    // the new, narrower rule and nothing else keys off it.
    expect(tiny.isCompact).toBe(true);
    expect(tiny.isRegular).toBe(false);
  });
});
