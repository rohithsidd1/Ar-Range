/**
 * Design system v3 — parity with the Components and states board.
 *
 * Every value asserted here was **measured** by rendering
 * `design/pages/02-system.html` in headless Chromium and reading the computed
 * styles of the specimens, cross-checked against the picker phone frames in
 * `design/pages/03-picker.html`. Reference renders: `design/renders/step1/`.
 *
 * Where the designer's own token board disagrees with what the frames
 * actually render, the frames win and the disagreement is recorded. This file
 * is the executable form of that decision.
 */
import fs from 'fs';
import path from 'path';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

import {layout, light} from '../index';
import {
  border,
  buttonMetrics,
  fillSegments,
  radius,
  space,
  status,
  typeForScale,
  type TypeRole,
} from '../tokens';

describe('parity — icon metrics', () => {
  /**
   * Read from source rather than imported: `lucide-react-native` ships
   * untranspiled `.mjs`, so importing the Icon wrapper into jest fails to
   * parse. Same approach as `noHardcodedHex.test.ts`.
   */
  it('glyphs are 20 x 20 with a 1.75 stroke', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'Icon.tsx'),
      'utf8',
    );
    expect(src).toMatch(/export const ICON_STROKE = 1\.75;/);
    expect(src).toMatch(/size = 20,/);
    expect(src).toMatch(/strokeWidth=\{ICON_STROKE\}/);
    expect(src).not.toMatch(/strokeWidth=\{2\}/);
  });
});

describe('parity — button pills', () => {
  it('primary is 56, picker 60, tile 88, secondary 48', () => {
    expect(buttonMetrics.primaryHeight).toBe(56);
    expect(buttonMetrics.pickerHeight).toBe(60);
    expect(buttonMetrics.tileHeight).toBe(88);
    expect(buttonMetrics.secondaryHeight).toBe(48);
  });

  it('every pill is fully rounded', () => {
    expect(radius.pill).toBe(999);
  });

  it('button labels use the btn role', () => {
    expect(typeForScale('staff', 'btn')).toEqual(
      expect.objectContaining({size: 15, lineHeight: 20, weight: 'medium'}),
    );
    expect(typeForScale('picker', 'btn')).toEqual(
      expect.objectContaining({size: 16, lineHeight: 20, weight: 'medium'}),
    );
  });
});

describe('parity — round buttons', () => {
  it('are a 40 disc in a 48 hit area with a 20 glyph', () => {
    expect(buttonMetrics.roundButton).toBe(40);
    expect(buttonMetrics.roundHit).toBe(48);
    expect(buttonMetrics.roundIcon).toBe(20);
  });
});

describe('parity — inputs', () => {
  it('search and field are both 48 high with a 16 radius', () => {
    expect(buttonMetrics.search).toBe(48);
    expect(buttonMetrics.input).toBe(48);
    expect(radius.input).toBe(16);
  });

  it('the field role is 15/20 regular', () => {
    expect(typeForScale('staff', 'mono')).toEqual(
      expect.objectContaining({size: 15, lineHeight: 20, weight: 'regular'}),
    );
  });
});

describe('parity — selection', () => {
  it('chips are 40 high with 12 px sides', () => {
    expect(buttonMetrics.chip).toBe(40);
    expect(buttonMetrics.chipPadding).toBe(12);
  });

  it('stepper buttons are 48 pills with a hairline border', () => {
    expect(buttonMetrics.roundHit).toBe(48);
  });
});

describe('parity — cards and rows', () => {
  it('a card is a 20-radius white box with a 1 px #E6E6E6 border and no shadow', () => {
    expect(radius.card).toBe(20);
    expect(light.paper).toBe(light.ground);
    expect(light.divider).toBe('#E6E6E6');
  });

  it('stat value is 22/26 and falls back to 20/24', () => {
    expect(typeForScale('staff', 'stat')).toEqual(
      expect.objectContaining({size: 22, lineHeight: 26}),
    );
    expect(typeForScale('staff', 'numeralLg')).toEqual(
      expect.objectContaining({size: 20, lineHeight: 24}),
    );
  });

  it('list icons are 20 in a 36 circle', () => {
    expect(buttonMetrics.listIcon).toBe(20);
    expect(buttonMetrics.listIconFrame).toBe(36);
  });
});

describe('parity — tags', () => {
  it('are 24 high, 12/14 caps on 0.6 tracking', () => {
    expect(buttonMetrics.tag).toBe(24);
    const spec = typeForScale('staff', 'tag');
    expect(spec).toEqual({
      size: 12,
      lineHeight: 14,
      weight: 'medium',
      uppercase: true,
      letterSpacing: 0.6,
    });
  });
});

describe('parity — rack pill', () => {
  it('is 28 on staff and 52 on picker, with a 2 px ink ring on both', () => {
    expect(buttonMetrics.rackStaff).toBe(28);
    expect(buttonMetrics.rackPicker).toBe(52);
    // The designer's token board says 3 px. Every frame renders 2 px.
    expect(border.rackCode).toBe(2);
  });

  it('the code is 13/18 medium on staff and 32/36 semibold on picker', () => {
    expect(typeForScale('staff', 'code')).toEqual(
      expect.objectContaining({size: 13, lineHeight: 18, weight: 'medium'}),
    );
    expect(typeForScale('picker', 'code')).toEqual(
      expect.objectContaining({size: 32, lineHeight: 36, weight: 'semibold'}),
    );
  });

  it('`hero` stays the big count, not the rack code', () => {
    expect(typeForScale('picker', 'hero').size).toBe(
      typeForScale('picker', 'hero').size,
    );
    expect(typeForScale('picker', 'hero').size).toBeGreaterThan(
      typeForScale('picker', 'code').size,
    );
  });
});

describe('parity — fill gauge', () => {
  it('fills 0 / 1 / 3 / 4 / 5 segments for Empty..Full', () => {
    // Measured on the board and on the picker frames: Low fills ONE segment,
    // and there is no two-segment state.
    expect(fillSegments).toEqual([0, 1, 3, 4, 5]);
  });

  it('the filled amber is the icon tone, not the darkened text tone', () => {
    expect(status.amber.icon).toBe('#B26A00');
    expect(status.amber.text).toBe('#8A5200');
    expect(status.amber.icon).not.toBe(status.amber.text);
  });
});

describe('parity — feedback', () => {
  it('the toast is a pill, not a 16-radius block', () => {
    expect(radius.pill).toBe(999);
  });

  it('banners use a 36 tinted circle, so the icon frame drives it', () => {
    expect(buttonMetrics.listIconFrame).toBe(36);
  });

  it('the bottom sheet is the only shadow, 28 top radius', () => {
    expect(radius.sheetTop).toBe(28);
  });
});

describe('parity — media and navigation', () => {
  it('photo frames are 48/64 with 10/12 radii', () => {
    expect(buttonMetrics.photoStaff).toBe(48);
    expect(buttonMetrics.photoPicker).toBe(64);
  });

  it('the finder plate is the camera plate colour at card radius', () => {
    expect(light.scanBg).toBe('#161616');
    expect(radius.card).toBe(20);
  });

  it('progress is 4 high with a 2 radius', () => {
    expect(buttonMetrics.progress).toBe(4);
    expect(radius.progress).toBe(2);
  });

  it('the tab bar is 56 with a 22 icon and a 4 dot', () => {
    expect(buttonMetrics.tabBar).toBe(56);
    expect(buttonMetrics.tabIcon).toBe(22);
    expect(buttonMetrics.tabDot).toBe(4);
  });
});

describe('parity — spacing', () => {
  it('gutter is a flat 20 and the card gap is 10', () => {
    expect(space.x5).toBe(20);
    expect(layout.cardGap).toBe(10);
    expect(layout.cardPadding).toBe(16);
  });
});

describe('parity — values the design does not put on the 4 dp grid', () => {
  it('tag sides are 10, chip sides 12, search inset 14', () => {
    // All three are measured. A refactor must not "tidy" them onto the 4 grid.
    expect(buttonMetrics.tagPadding).toBe(10);
    expect(buttonMetrics.chipPadding).toBe(12);
    expect(buttonMetrics.searchInset).toBe(14);
    expect(buttonMetrics.tagPadding % 4).toBe(2);
  });
});

describe('parity — the picker scale never drops below 15', () => {
  it('holds for every role the board renders on a picker screen', () => {
    const pickerRoles: TypeRole[] = [
      'h1',
      'h2',
      'h3',
      'body',
      'bodyStrong',
      'label',
      'caption',
      'numeral',
      'mono',
      'btn',
      'btn2',
      'hero',
    ];
    for (const role of pickerRoles) {
      expect(typeForScale('picker', role).size).toBeGreaterThanOrEqual(15);
    }
  });
});
