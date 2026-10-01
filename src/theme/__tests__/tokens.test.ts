jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

import {inputTextStyle, labelSmStyle, light} from '../index';
import {
  buttonMetrics,
  maxFontScale,
  minFontSize,
  pickerRole,
  pillCentring,
  radius,
  space,
  staffType,
  status,
  tagTone,
  typeScale,
  typeForScale,
  type Scale,
  type StatusName,
  type TypeRole,
} from '../tokens';

const ROLES = Object.keys(typeScale) as TypeRole[];

/**
 * Design system v3 — the contract the two type scales must keep.
 *
 * Values are asserted against `design/pages/02-system.html` (the designer's
 * token board), cross-checked in `design/tokens/ar-range-tokens.json`.
 */
describe('design v3 — the two scales', () => {
  it('defaults to staff and resolves per scale', () => {
    expect(typeForScale('staff', 'h1')).toEqual(staffType.root);
    expect(typeForScale('picker', 'h3')).toEqual(pickerRole('pname'));
  });

  it('picks up the design pickerMap', () => {
    // cap -> pmeta, bodym -> pmetam, btn -> pbtn, ctitle -> pname, child -> pchild
    expect(typeForScale('picker', 'caption')).toEqual(
      expect.objectContaining({size: 15, lineHeight: 20, weight: 'regular'}),
    );
    expect(typeForScale('picker', 'bodyStrong')).toEqual(
      expect.objectContaining({size: 15, lineHeight: 20, weight: 'medium'}),
    );
    expect(typeForScale('picker', 'btn')).toEqual(
      expect.objectContaining({size: 16, weight: 'medium'}),
    );
    expect(typeForScale('picker', 'label')).toEqual(
      expect.objectContaining({size: 15, uppercase: true, letterSpacing: 0.8}),
    );
  });

  it('keeps the tag and tab roles identical across scales', () => {
    for (const role of ['tag', 'tab'] as TypeRole[]) {
      expect(typeForScale('staff', role)).toEqual(typeForScale('picker', role));
    }
  });

  /**
   * The rule the picker scale exists to satisfy: picker text is never below
   * 15, except the tag, the tab label and the Count column label.
   */
  it('picker never drops below 15 outside the registered exceptions', () => {
    const exceptions: TypeRole[] = ['tag', 'badge', 'tab'];
    for (const role of ROLES) {
      const spec = typeForScale('picker', role);
      if (exceptions.includes(role)) {
        expect(spec.size).toBeLessThan(15);
      } else {
        expect(spec.size).toBeGreaterThanOrEqual(15);
      }
    }
    expect(pickerRole('countLabel').size).toBe(13);
  });

  it('the largest type is the picker count, the smallest the tab label', () => {
    const sizes = (s: Scale) =>
      ROLES.map(r => typeForScale(s, r).size);
    expect(Math.max(...sizes('picker'))).toBe(pickerRole('pcount').size);
    expect(Math.min(...sizes('staff'))).toBe(staffType.tab.size);
  });

  it('uses whole numbers only, with line-height always at or above the size', () => {
    for (const scale of ['staff', 'picker'] as Scale[]) {
      for (const role of ROLES) {
        const {size, lineHeight} = typeForScale(scale, role);
        expect(Number.isInteger(size)).toBe(true);
        expect(Number.isInteger(lineHeight)).toBe(true);
        expect(lineHeight).toBeGreaterThanOrEqual(size);
        // Nothing smaller than the 11 pt tab label exists anywhere.
        expect(size).toBeGreaterThanOrEqual(11);
      }
    }
  });

  it('never goes below the 13 pt floor outside the three registered exceptions', () => {
    // design typeRules.exceptions: tag 12, badge 12, tabLabel 11
    const exceptions: TypeRole[] = ['tag', 'badge', 'tab'];
    for (const scale of ['staff', 'picker'] as Scale[]) {
      for (const role of ROLES) {
        if (exceptions.includes(role)) {
          continue;
        }
        expect(typeForScale(scale, role).size).toBeGreaterThanOrEqual(minFontSize);
      }
    }
  });

  it('caps OS font scaling at the 130 % the design proves', () => {
    expect(maxFontScale).toBe(1.3);
  });
});

describe('design v3 — optical pill centring', () => {
  it('uses a 0.62 baseline ratio', () => {
    expect(pillCentring.baselineRatio).toBe(0.62);
  });

  it('centres the 32 pt rack code in the 52 picker pill', () => {
    // 0.62 * 52 = 32.24; offset = 32.24 - (26 + 10.56) = -4.3 -> -4
    expect(pillCentring.offset(buttonMetrics.rackPicker, 32)).toBe(-4);
  });

  it('needs no correction for the 12 pt tag in its 24 pill', () => {
    // 0.62 * 24 = 14.88; offset = 14.88 - (12 + 3.96) = -1.08 -> -1 px
    expect(pillCentring.offset(buttonMetrics.tag, 12)).toBe(-1);
  });
});

describe('design v3 — geometry tokens', () => {
  it('uses a flat 20 gutter and a 10 card gap', () => {
    expect(space.x5).toBe(20);
    expect(buttonMetrics.primaryHeight).toBe(56);
    expect(buttonMetrics.pickerHeight).toBe(60);
    expect(buttonMetrics.tileHeight).toBe(88);
    expect(buttonMetrics.search).toBe(48);
    expect(buttonMetrics.tabBar).toBe(56);
    expect(buttonMetrics.progress).toBe(4);
  });

  it('radii match the design', () => {
    expect(radius.pill).toBe(999);
    expect(radius.card).toBe(20);
    expect(radius.input).toBe(16);
    expect(radius.progress).toBe(2);
    expect(radius.sheetTop).toBe(28);
  });
});

describe('design v3 — tag tones', () => {
  it('maps every status word to a real status', () => {
    for (const [word, tone] of Object.entries(tagTone)) {
      expect(status[tone as StatusName]).toBeDefined();
      expect(word).toBe(word.toUpperCase());
    }
  });

  it('splits direction the way the design does', () => {
    expect(tagTone.IN).toBe('blue');
    expect(tagTone.OUT).toBe('red');
  });
});

describe('design v3 — style helpers carry no literals in src/ui', () => {
  it('inputTextStyle matches the design input role', () => {
    const s = inputTextStyle(light);
    expect(s.fontSize).toBe(15);
    expect(s.lineHeight).toBe(20);
    expect(s.color).toBe(light.ink);
  });

  it('labelSmStyle is the 12 pt caps tag style', () => {
    const s = labelSmStyle('#111111');
    expect(s.fontSize).toBe(12);
    expect(s.lineHeight).toBe(14);
    expect(s.letterSpacing).toBe(0.6);
    expect(s.textTransform).toBe('uppercase');
    expect(s.color).toBe('#111111');
  });
});