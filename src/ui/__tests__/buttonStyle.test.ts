jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

import {light} from '../../theme';
import {buttonMetrics} from '../../theme/tokens';
import {
  buttonStyles,
  flattenStyle,
  primaryButtonStyle,
  secondaryButtonStyle,
} from '../buttonStyle';

/**
 * A BUTTON'S HEIGHT IS `height`. NEVER `flex`.
 *
 * The Home STOCK IN / STOCK OUT pills rendered about 250 px tall on the device.
 * A 56 px pill cannot do that on its own: `height` is a hard box, and the only
 * way to grow one is to give it `flex: 1` inside a column that has spare
 * pixels. These styles never did — but nothing could prove it, because
 * `primitives.tsx` (where the button is rendered) imports
 * `lucide-react-native`, whose untranspiled `.mjs` jest cannot parse, so the
 * *resolved* style of a `PrimaryButton` was untestable and the geometry lived
 * 2 500 lines away from any assertion.
 *
 * `ui/buttonStyle.ts` is that geometry, extracted and pure: `primitives.tsx`
 * spreads `buttonStyles(color)` into its own sheet and renders through
 * `primaryButtonStyle`, so there is one definition and it is assertable. The
 * flattened style below is the exact array the `Pressable` receives, so these
 * assertions are about the rendered box, not about a copy of it.
 */

/** The keys that would let a button grow beyond `buttonMetrics`. */
const GROWTH_KEYS = ['flex', 'flexGrow', 'flexShrink', 'flexBasis'];

const flat = (styles: Parameters<typeof flattenStyle>[0]) =>
  flattenStyle(styles) as Record<string, unknown>;

describe('PrimaryButton', () => {
  it('resolves to exactly the primary height, 56', () => {
    expect(flat(primaryButtonStyle(light)).height).toBe(
      buttonMetrics.primaryHeight,
    );
    expect(flat(primaryButtonStyle(light)).height).toBe(56);
  });

  it('resolves the picker pill to 60, with no flex either', () => {
    expect(buttonMetrics.pickerHeight).toBe(60);
    const resolved = flat(primaryButtonStyle(light, {picker: true}));
    expect(resolved.height).toBe(60);
    for (const key of GROWTH_KEYS) {
      expect([key, resolved[key]]).toEqual([key, undefined]);
    }
  });

  it('rings the primary 1 px ink with a 10 content gap', () => {
    const resolved = flat(primaryButtonStyle(light));
    expect(resolved.borderWidth).toBe(1);
    expect(resolved.gap).toBe(10);
  });

  it('carries no flex, in any of its forms', () => {
    // The defect. `flex: 1` in a growing column is the whole 250 px story.
    const resolved = flat(primaryButtonStyle(light));
    for (const key of GROWTH_KEYS) {
      expect([key, resolved[key]]).toEqual([key, undefined]);
    }
  });

  it('uses height, never minHeight alone', () => {
    // A `minHeight` is a floor, not a height: a stretched button still passes
    // it. The floor must never be the only measurement.
    expect(flat(primaryButtonStyle(light)).minHeight).toBeUndefined();
    expect(flat(secondaryButtonStyle(light)).minHeight).toBeUndefined();
  });

  it('keeps its height in every variant', () => {
    const variants = {
      outline: {outline: true},
      destructive: {destructive: true},
      tall: {tall: true},
      disabled: {disabled: true},
      busy: {busy: true},
      everything: {
        outline: true,
        destructive: true,
        disabled: true,
        busy: true,
      },
    };
    // `tall` is the one deliberate exception: the 88 px tile.
    expect(flat(primaryButtonStyle(light, variants.tall)).height).toBe(
      buttonMetrics.tileHeight,
    );
    for (const [name, flags] of Object.entries(variants)) {
      if (name === 'tall') continue;
      expect([name, flat(primaryButtonStyle(light, flags)).height]).toEqual([
        name,
        buttonMetrics.primaryHeight,
      ]);
      expect([name, flat(primaryButtonStyle(light, flags)).flex]).toEqual([
        name,
        undefined,
      ]);
    }
  });

  it('resolves to 56 in the dark scheme too', () => {
    // A height that depends on the palette is a height that can go wrong.
    const {dark} = require('../../theme');
    expect(flat(primaryButtonStyle(dark)).height).toBe(
      buttonMetrics.primaryHeight,
    );
  });

  it('never loses the height to the disabled or busy treatment', () => {
    // Those only change colour and opacity; a `height: undefined` here would
    // silently drop the box back to its content.
    expect(
      flat(primaryButtonStyle(light, {disabled: true})).backgroundColor,
    ).toBeDefined();
    expect(flat(primaryButtonStyle(light, {busy: true})).opacity).toBe(0.9);
    expect(flat(primaryButtonStyle(light, {busy: true})).height).toBe(56);
  });
});

describe('SecondaryButton', () => {
  it('resolves to the secondary height, 48, with no flex', () => {
    const resolved = flat(secondaryButtonStyle(light));
    expect(resolved.height).toBe(buttonMetrics.secondaryHeight);
    expect(resolved.height).toBe(48);
    expect(resolved.flex).toBeUndefined();
    expect(resolved.minHeight).toBeUndefined();
  });
});

describe('every button style in the sheet', () => {
  const sheet = buttonStyles(light);

  it('sets no flex anywhere', () => {
    for (const [name, style] of Object.entries(sheet)) {
      const s = style as Record<string, unknown>;
      for (const key of GROWTH_KEYS) {
        expect([name, key, s[key]]).toEqual([name, key, undefined]);
      }
    }
  });

  it('gives every filled pill a height from buttonMetrics', () => {
    expect(sheet.primary.height).toBe(buttonMetrics.primaryHeight);
    expect(sheet.tile.height).toBe(buttonMetrics.tileHeight);
    expect(sheet.secondary.height).toBe(buttonMetrics.secondaryHeight);
  });

  it('lets only the two text-ish styles get away with a minHeight floor', () => {
    const floors = Object.entries(sheet)
      .filter(([, s]) => (s as Record<string, unknown>).minHeight !== undefined)
      .map(([name]) => name);
    expect(floors.sort()).toEqual(['tertiary', 'textBtn']);
  });

describe('a destructive pill is a RED OUTLINE, not a filled red pill', () => {
  const color = light;

  it('rings the pill red and leaves the fill alone', () => {
    // A 1 px divider around a white pill on white is nearly invisible, so the one
    // control that ends a session could look exactly like a neutral one until you
    // read the words. The red ring and the red label say it twice, at two sizes.
    //
    // It is deliberately NOT a solid red pill: on both settings screens this is the
    // last control on a long page, and a filled red pill there reads as a primary
    // action rather than as the end of a session. Signalled, not shouted.
    const destructive = flattenStyle(primaryButtonStyle(color, {destructive: true}));
    expect(destructive.borderColor).toBe(color.statusText.red);
    expect(destructive.backgroundColor).toBe(color.paper);
    expect(destructive.backgroundColor).not.toBe(color.statusText.red);
  });

  it('leaves the plain outline pill on the neutral hairline', () => {
    // Otherwise `destructive` would have been indistinguishable from `outline`
    // at a glance, which is the only reason to have the variant at all.
    const outline = flattenStyle(primaryButtonStyle(color, {outline: true}));
    expect(outline.borderColor).toBe(color.divider);
    expect(outline.borderColor).not.toBe(color.statusText.red);
  });

  it('still rings the solid primary in ink', () => {
    const solid = flattenStyle(primaryButtonStyle(color, {}));
    expect(solid.borderColor).toBe(color.ink);
  });
});
});
