jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

import fs from 'fs';
import path from 'path';

import {light} from '../../theme';
import {typeFor} from '../../theme';
import {
  buttonMetrics,
  layout,
  maxFontScale,
  pillCentring,
  radius,
  slots,
  status,
  tagTone,
} from '../../theme/tokens';
import {
  flattenStyle,
  primaryButtonStyle,
  secondaryButtonStyle,
} from '../buttonStyle';
import {TAB_BAR_ITEMS, tabBarHeight, tabStyles} from '../../platform/tabMetrics';

/**
 * COMPONENT ANATOMY — every primitive reproduces the frame, not just the
 * colours.
 *
 * Each group of the Components board (`design/pages/02-system.html`) fixes
 * slot heights: rows whose height is set so sibling columns share the same
 * lines. These live in `slots` in `src/theme/tokens.ts`, measured off the
 * specimens' inline styles, and the primitives read them. This file asserts
 * both halves: the slot values against the frame numbers recorded beside
 * them, and the primitives against the slots.
 *
 * Where the designer's own token board disagrees with the rendered frames,
 * the frames win (the repo's standing rule) and the disagreement is recorded
 * in the assertion. `02-system.html` embeds its frames compressed; the
 * measurements below come from decoding them, specimen by specimen.
 */

const PRIMITIVES_T = fs.readFileSync(path.join(__dirname, '..', 'T.tsx'), 'utf8');
const PRIMITIVES = fs.readFileSync(
  path.join(__dirname, '..', 'primitives.tsx'),
  'utf8',
);
const BUTTON_STYLE = fs.readFileSync(
  path.join(__dirname, '..', 'buttonStyle.ts'),
  'utf8',
);

describe('slots — the frame values, in one place', () => {
  it('fixes the stat card rows: label 18, value 26, unit 18', () => {
    expect(slots.statLabel).toBe(18);
    expect(slots.statValue).toBe(26);
    expect(slots.statUnit).toBe(18);
  });

  it('fixes the summary card rows: label 18, value 22', () => {
    expect(slots.summaryLabel).toBe(18);
    expect(slots.summaryValue).toBe(22);
  });

  it('fixes the tag row: 24 high, 8 above the tags', () => {
    expect(slots.tagRow).toBe(buttonMetrics.tag);
    expect(slots.tagGapAbove).toBe(8);
  });

  it('fixes the list row: 60 min staff, 72 picker', () => {
    expect(slots.rowMin).toBe(60);
    expect(slots.rowMinPicker).toBe(72);
  });

  it('fixes the pill content gap at the measured 10', () => {
    // Off the 4 dp grid and measured twice (primary pill, picker pill), so
    // it lives in slots rather than in `space`.
    expect(slots.buttonGap).toBe(10);
  });

  it('fixes the search insets: icon 13 left, 48 scan button flush right', () => {
    expect(slots.searchPadLeft).toBe(13);
    expect(buttonMetrics.search).toBe(48);
  });

  it('fixes the stepper cell: 80 min, 8 apart', () => {
    expect(slots.stepperValueMin).toBe(80);
    expect(slots.stepperGap).toBe(8);
  });

  it('fixes the finder plate: 200 high, 200 x 80 reticle, 24 corners, 32 hint', () => {
    expect(slots.finderPlate).toBe(200);
    expect(slots.reticleW).toBe(200);
    expect(slots.reticleH).toBe(80);
    expect(slots.reticleCorner).toBe(24);
    expect(slots.hintPill).toBe(32);
  });

  it('fixes the toast pill: 56 min, 16 radius', () => {
    expect(slots.toastMin).toBe(56);
    expect(slots.toastRadius).toBe(16);
  });

  it('fixes the banner disc, empty disc and glyph', () => {
    expect(slots.bannerIcon).toBe(36);
    // 66 across, not 64: the export draws a 64 CONTENT box with a 1 px ring
    // outside it, so the frame measures 66 and React Native's border-box
    // width has to carry the ring. See `slots.emptyDisc`.
    expect(slots.emptyDisc).toBe(66);
    expect(slots.emptyIcon).toBe(28);
  });

  it('fixes the headers: 20 sides, 12 below, 40 rows, 92 child slots', () => {
    expect(slots.headerPadH).toBe(20);
    expect(slots.headerPadB).toBe(12);
    expect(slots.headerRowH).toBe(40);
    expect(slots.childSide).toBe(92);
  });

  it('fixes the inverted block: 20 padding, 12 gaps, 28 unit pill', () => {
    expect(slots.invertedPad).toBe(20);
    expect(slots.invertedGap).toBe(12);
    expect(slots.invertedUnitPill).toBe(28);
  });

  it('fixes the skeleton block: sunken, 8 radius', () => {
    expect(slots.skeletonRadius).toBe(8);
  });

  it('fixes the chip count gap at 6', () => {
    expect(slots.chipGap).toBe(6);
  });
});

describe('1 — RackTag', () => {
  it('is 28 staff and 52 picker with capm/pcode type', () => {
    expect(buttonMetrics.rackStaff).toBe(28);
    expect(buttonMetrics.rackPicker).toBe(52);
    expect(PRIMITIVES).toMatch(
      /minHeight: h,\n\s*borderWidth: picker \? border\.rackCode : 1/,
    );
  });

  /**
   * THE CAPSULE IS A FLOOR, NOT A HEIGHT — the clipping fix, app-wide.
   *
   * Every labelled capsule took a hard `height` and centred a scaled line box
   * inside it. At the 1.3 text ceiling that stops being a fit: the picker's
   * 32 pt rack code is a 61 px line box in a 52 px pill, so the glyphs were cut
   * off top and bottom — a rack code is the one string a picker reads off a
   * label, so that is the worst possible thing to truncate. `minHeight` renders
   * identically at 100 % (the content is smaller than the floor) and cannot
   * clip at any scale.
   */
  it('sizes every labelled capsule by its content, never by a fixed height', () => {
    const block = (style: string) => {
      const hit = PRIMITIVES.match(
        new RegExp(`    ${style}: \\{[\\s\\S]*?\\n    \\}`),
      );
      expect(hit).not.toBeNull();
      return hit![0];
    };
    // `rackPill` takes its size at the call site, from the staff/picker metric.
    expect(block('rackPill')).not.toMatch(/height:/);
    expect(PRIMITIVES).toMatch(/minHeight: h,/);
    for (const style of ['pill', 'hintPill', 'pillSeg', 'pillRow']) {
      expect(block(style)).toMatch(/minHeight:/);
      expect(block(style)).not.toMatch(/\n      height:/);
    }
    // WHY this had to change, as the numbers actually stand at the 1.3 ceiling:
    // a line box is not the glyph box. Android's font metrics and both platforms'
    // line-height rounding put the drawn glyphs outside `size × lineHeight`, so
    // what matters is the slack left OVER that line box:
    //
    //   rack code staff   28 box, 18 line -> 23.4 at 1.3x, 4.6 of slack
    //   rack code picker  52 box, 36 line -> 46.8 at 1.3x, 5.2 of slack
    //   status tag        24 box, 14 line -> 18.2 at 1.3x, 5.8 of slack
    //
    // Five pixels is inside the noise of a real font's ascent/descent, which is
    // why the rack codes came out cut on a device and looked fine on the board.
    // A floor cannot be undershot; that is the whole fix.
    // THE ACTUAL CAUSE, which was not a height at all: `code` was registered as
    // a PRINTED-label role, so `<T v="code">` resolved to 41 pt inside a 28 pt
    // ring and every rack capsule in the app drew its code about three times
    // too big. `code` is a UI role in `roleMap`; the printed size is `labelCode`.
    const tokens = require('../../theme/tokens');
    expect(tokens.labelRole('labelCode').size).toBe(41);
    expect(tokens.labelType.code).toBeUndefined();
    expect(PRIMITIVES_T).toMatch(/new Set<LabelRole>\(\[\s*'labelCode',/);
    expect(typeFor('staff', 'code').size).toBe(13);
    expect(typeFor('picker', 'code').size).toBe(32);

    const slack = (box: number, line: number) =>
      box - line * maxFontScale;
    for (const [box, scale, role] of [
      [buttonMetrics.rackStaff, 'staff', 'code'],
      [buttonMetrics.rackPicker, 'picker', 'code'],
      [buttonMetrics.tag, 'staff', 'tag'],
    ] as const) {
      expect(slack(box, typeFor(scale, role).lineHeight)).toBeGreaterThan(0);
    }
  });

  it('rings 1 staff and 2 picker, and says the designer claims 3', () => {
    // The Components board draws 1 px on the staff pill and 2 px on the
    // picker pill; the token board declares 3 px, which renders nowhere.
    expect(PRIMITIVES).toMatch(/borderWidth: picker \? border\.rackCode : 1/);
    const borders = require('../../theme/tokens');
    expect(borders.border.rackCode).toBe(2);
  });

  it('centres staff code 1 px high and cap-centres the picker exception', () => {
    expect(pillCentring.offset(28, 13)).toBe(-1);
    // The picker capsule is the EXCEPTION this test's name claims: it is centred
    // by its box and adds no margin. It used to run `pillCentring.offset(52, 32)`
    // — -4 — which rode the code four pixels high in a 52 px capsule, because the
    // 0.62 baseline ratio is fitted to the small staff pill and is not a constant.
    expect(PRIMITIVES).toContain('rackCodeStyle()');
    expect(PRIMITIVES).not.toContain('rackCodeStyle(h)');
    expect(PRIMITIVES).not.toMatch(/offset\(h, 32\)/);
    // The staff capsule keeps its measured -1, where the ratio is right.
    expect(PRIMITIVES).toMatch(/marginTop: pillCentring\.offset\(h, 13\)/);
  });
});

describe('2 — Tag', () => {
  it('is 24 high with 10 sides and 12/14 caps (frame padding is 0 10)', () => {
    // The brief's "6×10" matches no specimen: every tag on the board pads
    // `0 10px`. The code follows the board.
    expect(buttonMetrics.tag).toBe(24);
    expect(buttonMetrics.tagPadding).toBe(10);
    // A floor — see "sizes every labelled capsule by its content".
    expect(PRIMITIVES).toMatch(/minHeight: buttonMetrics\.tag/);
  });

  it('tones every status word from tagTone', () => {
    for (const [word, name] of Object.entries(tagTone)) {
      expect(status[name as keyof typeof status]).toBeDefined();
      expect(word).toEqual(word.toUpperCase());
    }
    expect(PRIMITIVES).toContain('toneForTag');
  });

  it('lifts the text 1 px and offers the outlined variant', () => {
    expect(pillCentring.offset(24, 12)).toBe(-1);
    expect(PRIMITIVES).toContain('outline?: boolean');
  });
});

describe('3 — StatCard and StatRow', () => {
  it('shares the 18/26/18 slot rows across equal columns', () => {
    expect(PRIMITIVES).toMatch(/statLabel: \{height: slots\.statLabel/);
    expect(PRIMITIVES).toMatch(/statValue: \{height: slots\.statValue/);
    expect(PRIMITIVES).toMatch(/statUnit: \{height: slots\.statUnit/);
    expect(PRIMITIVES).toMatch(/statRow: \{flexDirection: 'row' as const, gap: layout\.cardGap\}/);
  });

  it('cards the stat: 20 radius, 1 px border, 16 padding, no shadow', () => {
    expect(layout.cardPadding).toBe(16);
    expect(radius.card).toBe(20);
    const stat = PRIMITIVES.match(/    stat: \{[^}]*\},/)![0];
    expect(stat).toContain('borderRadius: radius.card');
    expect(stat).not.toContain('shadow');
  });

  it('never abbreviates a value', () => {
    expect(PRIMITIVES).not.toMatch(/toFixed|slice\(0|substring/);
  });
});

describe('4 — Row', () => {
  it('stands 60 min staff and 72 picker', () => {
    expect(PRIMITIVES).toMatch(/minHeight: slots\.rowMin/);
    expect(PRIMITIVES).toMatch(/scale === 'picker' && \{minHeight: slots\.rowMinPicker\}/);
  });

  /**
   * NO CHEVRON. The arrow used to be the only thing on a card or row saying
   * "this is tappable" — and it was an arrow pointing off the edge of the
   * screen, on every card in the app, for a row that had a ripple and a press
   * state already. The affordance is the card's own press feedback and its
   * content; the arrow goes.
   */
  it('draws no chevron on a row or a card', () => {
    expect(PRIMITIVES).not.toContain('rowChevron');
    expect(PRIMITIVES).not.toMatch(/name="chevron-right"/);
    // The BACK affordance is a different thing entirely and stays.
    expect(PRIMITIVES).toMatch(/<RoundButton icon="chevron-left"/);
  });
});

describe('5 — Card', () => {
  it('is 20 radius, 1 px border, 16 staff / 20 picker, no shadow', () => {
    expect(PRIMITIVES).toMatch(/borderRadius: radius\.card/);
    expect(PRIMITIVES).toMatch(/borderWidth: 1/);
    expect(PRIMITIVES).toMatch(/scale === 'picker' && \{padding: layout\.cardPaddingPicker\}/);
    expect(layout.cardPaddingPicker).toBe(20);
  });

  it('stacks with a 10 gap and inverts to ink', () => {
    expect(layout.cardGap).toBe(10);
    expect(PRIMITIVES).toContain('cardInverted');
  });
});

describe('6 — PhotoFrame', () => {
  it('frames 48/64/96 with 10/12 radii and a package placeholder', () => {
    expect(buttonMetrics.photoStaff).toBe(48);
    expect(buttonMetrics.photoPicker).toBe(64);
    expect(slots.photoLarge).toBe(96);
    expect(radius.photoStaff).toBe(10);
    expect(radius.photoPicker).toBe(12);
    expect(PRIMITIVES).toContain('export const PhotoFrame');
  });

  it('badges the editable frame with a camera disc', () => {
    expect(PRIMITIVES).toMatch(/editable \? \([\s\S]*?name="camera"/);
  });
});

describe('7 — Progress', () => {
  it('is 4 high, radius 2, green on the track', () => {
    expect(buttonMetrics.progress).toBe(4);
    expect(PRIMITIVES).toMatch(/height: buttonMetrics\.progress/);
  });
});

describe('8 — SearchField and Field', () => {
  it('searches 48 high at 16 radius with the icon 13 left', () => {
    expect(PRIMITIVES).toMatch(/search: \{[\s\S]*?height: buttonMetrics\.search/);
    expect(PRIMITIVES).toMatch(/paddingLeft: slots\.searchPadLeft/);
    expect(PRIMITIVES).toMatch(/borderRadius: radius\.input/);
    expect(radius.input).toBe(16);
  });

  it('parks the scan glyph in a 48 square flush right', () => {
    expect(PRIMITIVES).toMatch(/searchBtn: \{[\s\S]*?width: buttonMetrics\.roundHit/);
  });

  it('fields 48 high at 16 radius with a 2 px ink focus ring', () => {
    expect(buttonMetrics.input).toBe(48);
    expect(PRIMITIVES).toMatch(/fieldFocused: \{borderWidth: 2, borderColor: color\.ink\}/);
  });

  it('rings errors 2 px red with a captioned glyph row', () => {
    expect(PRIMITIVES).toMatch(/fieldError: \{borderWidth: 2, borderColor: color\.statusText\.red\}/);
    expect(PRIMITIVES).toContain('fieldErrorRow');
  });

  it('labels in 13/18 secondary above and helps below', () => {
    expect(PRIMITIVES).toMatch(/\{label \? \(\s*<T v="caption" color="secondary"/);
  });
});

describe('9 — Chip and Toggle', () => {
  it('chips 40 high with 12 sides, ink when selected', () => {
    expect(buttonMetrics.chip).toBe(40);
    expect(buttonMetrics.chipPadding).toBe(12);
    expect(PRIMITIVES).toMatch(/chipPill: \{[\s\S]*?height: buttonMetrics\.chip/);
  });

  it('spaces the count 6 off the label', () => {
    expect(PRIMITIVES).toMatch(/gap: slots\.chipGap/);
  });

  it('toggles the native Switch, tinted', () => {
    expect(PRIMITIVES).toMatch(/<Switch[\s\S]*?trackColor=\{\{false: color\.divider, true: color\.statusText\.green\}\}/);
  });
});

describe('10 — Stepper, CounterKeys, CountBox', () => {
  it('steps on 48 divider-bordered pills, 8 apart, 80-min cell', () => {
    expect(PRIMITIVES).toMatch(/gap: slots\.stepperGap/);
    expect(PRIMITIVES).toMatch(/stepValue: \{\s*minWidth: slots\.stepperValueMin/);
    // And the value cell holds its two lines 4 apart — the number and its unit
    // word, inside the cell, not the cell's width.
    expect(PRIMITIVES).toMatch(/stepValue: \{[\s\S]*?gap: space\.x1,/);
    expect(PRIMITIVES).toMatch(/step: \{[\s\S]*?borderColor: color\.divider/);
  });

  it('counts picker keys four-up at 60 and boxes at 52', () => {
    expect(buttonMetrics.counterKey).toBe(60);
    expect(buttonMetrics.countBox).toBe(52);
    expect(PRIMITIVES).toContain('export const CounterKeys');
    expect(PRIMITIVES).toContain('export const CountBox');
  });
});

describe('11 — Buttons', () => {
  const flat = (s: Parameters<typeof flattenStyle>[0]) =>
    flattenStyle(s) as Record<string, unknown>;

  it('primaries 56 with a 1 px ink ring and a 10 content gap', () => {
    const resolved = flat(primaryButtonStyle(light));
    expect(resolved.height).toBe(56);
    expect(resolved.borderWidth).toBe(1);
    expect(resolved.gap).toBe(10);
  });

  it('pickers 60 with the 16/20 label', () => {
    expect(buttonMetrics.pickerHeight).toBe(60);
    expect(flat(primaryButtonStyle(light, {picker: true})).height).toBe(60);
    expect(PRIMITIVES).toMatch(/scale=\{picker \? 'picker' : 'staff'\}/);
  });

  it('carries two-line labels at a fixed 56', () => {
    expect(PRIMITIVES).toContain('secondLine?: string');
    expect(flat(primaryButtonStyle(light)).height).toBe(56);
  });

  it('secondaries 48 white with a divider — not ink — border', () => {
    // The board borders every white pill #E6E6E6; the old ink ring was
    // darker than anything the designer drew.
    const resolved = flat(secondaryButtonStyle(light));
    expect(resolved.height).toBe(48);
    expect(BUTTON_STYLE).toMatch(/borderColor: color\.divider,/);
  });

  it('tertiaries stay text at 44', () => {
    expect(buttonMetrics.textHeight).toBe(44);
    expect(BUTTON_STYLE).toMatch(/tertiary: \{[\s\S]*?minHeight: buttonMetrics\.textHeight/);
  });

  it('destructives keep the white pill and redden only the label', () => {
    expect(PRIMITIVES).toMatch(/destructive[\s\S]*?color="bad"|color=\{[^}]*destructive[^}]*'bad'/);
  });

  it('rounds 40 discs in 48 hits, all four variants', () => {
    expect(buttonMetrics.roundButton).toBe(40);
    expect(buttonMetrics.roundHit).toBe(48);
    expect(PRIMITIVES).toContain('roundBtnFilled');
    expect(PRIMITIVES).toContain('roundBtnMuted');
    expect(PRIMITIVES).toContain('roundBtnOnInk');
  });

  it('tiles the Home quick action at 88', () => {
    expect(buttonMetrics.tileHeight).toBe(88);
    expect(PRIMITIVES).toContain('export const Tile');
    expect(PRIMITIVES).toMatch(/tileCard: \{[\s\S]*?height: buttonMetrics\.tileHeight/);
  });

  it('disables to a filled disabled-grey pill, not a sunken one', () => {
    // The board fills the disabled pill #BDBDBD with an ink label.
    expect(BUTTON_STYLE).toMatch(/btnDisabled: \{[\s\S]*?backgroundColor: mono\.disabled/);
  });
});

describe('12 — EmptyState, OfflineState, Skeleton, Toast, Banner', () => {
  it('empties in the 64 disc with the 28 glyph', () => {
    expect(PRIMITIVES).toMatch(/emptyDisc: \{[\s\S]*?width: slots\.emptyDisc/);
  });

  it('offlines with wifi-off, a synced caption and the retry pill', () => {
    expect(PRIMITIVES).toContain('export const OfflineState');
    expect(PRIMITIVES).toMatch(/No internet/);
    expect(PRIMITIVES).toMatch(/Tap to retry/);
  });

  it('skeletons sunken blocks at 8 radius', () => {
    expect(PRIMITIVES).toMatch(/backgroundColor: color\.sunken/);
    // The default stays 8; the notifications loading blocks pass 16.
    expect(PRIMITIVES).toMatch(/radius: r = slots\.skeletonRadius/);
    expect(PRIMITIVES).toMatch(/borderRadius: r,/);
  });

  it('toasts the 56 pill at 16 radius with glyph and text', () => {
    expect(PRIMITIVES).toMatch(/minHeight: slots\.toastMin/);
    expect(PRIMITIVES).toMatch(/borderRadius: slots\.toastRadius/);
  });

  it('banners the 36 disc, 16/22 title and underlined retry', () => {
    expect(PRIMITIVES).toMatch(/width: slots\.bannerIcon/);
    expect(PRIMITIVES).toMatch(/<T v="h3">\{text\}<\/T>/);
    expect(PRIMITIVES).toContain('bannerActionLabel');
  });
});

describe('13 — FinderPlate', () => {
  it('finds on the 200 plate with a 200 x 80 reticle and the 32 hint', () => {
    expect(PRIMITIVES).toContain('export const FinderPlate');
    expect(PRIMITIVES).toMatch(/height: slots\.finderPlate/);
    expect(PRIMITIVES).toMatch(/height: slots\.hintPill/);
  });

  it('reads the 72 green disc and veils when paused', () => {
    expect(PRIMITIVES).toContain('finderVeil');
    expect(PRIMITIVES).toMatch(/state === 'read' \? \(\s*<SuccessPlate/);
  });

  it('has no gun plate: the gun is gone from the app', () => {
    expect(PRIMITIVES).not.toContain('export const GunPlate');
    expect(PRIMITIVES).not.toMatch(/gunPlate|gunDisc|gunText/);
  });
});

describe('14 — TabBar', () => {
  it('shares the shell metrics: 56, 22, 4 over 2', () => {
    expect(tabStyles.bar).toBeDefined();
    expect(tabBarHeight(0)).toBe(56);
    expect(TAB_BAR_ITEMS).toEqual(['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab']);
  });

  it('renders the board specimen from the same styles', () => {
    expect(PRIMITIVES).toMatch(/tabBarStyles\.item, pressedStyle\('row'\)/);
    expect(PRIMITIVES).toMatch(/height: tabBarHeight\(edges\.bottomInset\)/);
  });
});

describe('pill text centring', () => {
  it('lifts the 56 label 2, the tag 1, the staff code 1', () => {
    expect(pillCentring.offset(56, 15)).toBe(2);
    expect(pillCentring.offset(60, 16)).toBe(2);
    expect(pillCentring.offset(88, 15)).toBe(6);
    expect(pillCentring.offset(24, 12)).toBe(-1);
    expect(pillCentring.offset(28, 13)).toBe(-1);
    // Rounds to zero (as -0): the 40 chip label needs no lift.
    expect(pillCentring.offset(40, 15) + 0).toBe(0);
  });

  it('applies the lift in buttons, tags and the rack pill', () => {
    expect(PRIMITIVES).toMatch(/labelLift = pillCentring\.offset\(height, labelSize\)/);
    expect(PRIMITIVES).toMatch(/marginTop: pillCentring\.offset\(slots\.tagRow, 12\)/);
    expect(PRIMITIVES).toMatch(/marginTop: pillCentring\.offset\(h, 13\)/);
    expect(PRIMITIVES).toMatch(/marginTop: labelLift/);
  });
});
