jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

import {dark, light, type Colors} from '../index';
import {mono, scrim, status, type StatusName} from '../tokens';

/** WCAG 2.1 relative luminance + contrast ratio. */
const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};

const luminance = (hex: string) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * Design system v3 — text contrast.
 *
 * The palette is now monochrome plus five status tints, extracted from
 * `design/pages`. These tests are the executable form of the design's
 * contrast rules:
 *
 *  - `text.secondary` may only be used at >= 13 pt and must clear 4.5:1.
 *  - Every status text colour must clear 4.5:1 on its own tint, because the
 *    status tags in this design are tint-filled (12 pt caps), not solid.
 *  - White label on an ink pill clears the 3:1 large-text bar.
 */

describe('design v3 — monochrome text contrast', () => {
  it.each([['light', light], ['dark', dark]] as const)(
    'text.secondary (%s) clears 4.5:1 on every grey-able surface',
    (_name, c) => {
      for (const surface of [c.ground, c.paper, c.sunken]) {
        expect(contrast(c.n700, surface)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it.each([['light', light], ['dark', dark]] as const)(
    'text.primary (%s) clears 4.5:1 on card and ground',
    (_name, c) => {
      expect(contrast(c.ink, c.paper)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.ink, c.ground)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each([['light', light], ['dark', dark]] as const)(
    'on-ink label (%s) clears the 3:1 large-text bar',
    (_name, c) => {
      expect(contrast(c.onInk, c.ink)).toBeGreaterThanOrEqual(3);
    },
  );
});

describe('design v3 — status tags are tint-filled, so text clears 4.5:1 on its own tint', () => {
  const names: StatusName[] = ['red', 'green', 'amber', 'blue', 'grey'];

  it.each(names)('%s text on %s tint >= 4.5:1', name => {
    expect(contrast(status[name].text, status[name].tint)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(names)('%s text on the card surface >= 4.5:1', name => {
    expect(contrast(status[name].text, mono.surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('design v3 — the palette is exactly what the design declares', () => {
  it('monochrome chrome', () => {
    expect(mono.ink).toBe('#111111');
    expect(mono.white).toBe('#FFFFFF');
    expect(mono.border).toBe('#E6E6E6');
    expect(mono.track).toBe('#EEEEEE');
    expect(mono.textSecondary).toBe('#4A4A4A');
    expect(mono.disabled).toBe('#BDBDBD');
  });

  it('status text + tints', () => {
    expect(status.red).toEqual({text: '#C62828', tint: '#FDEBEB'});
    expect(status.green).toEqual({text: '#2E7D32', tint: '#E8F5E9'});
    expect(status.blue).toEqual({text: '#1E4FBF', tint: '#EAF1FB'});
    expect(status.grey).toEqual({text: '#555555', tint: '#F0F0F0'});
    expect(status.amber.text).toBe('#8A5200');
    expect(status.amber.tint).toBe('#FFF4E0');
    expect(status.amber.icon).toBe('#B26A00');
  });

  it('the scrim is the declared 40% ink', () => {
    expect(scrim).toBe('rgba(17,17,17,0.40)');
  });

  it('cards and the page share one white surface — borders do the separating', () => {
    expect(light.ground).toBe(light.paper);
    expect(light.paper).toBe(mono.surface);
  });

  /**
   * Regression guard. These three are browser UA defaults that leak into the
   * design exports and must never be promoted to tokens. If any of them
   * appears in the palette, the extraction has picked up an artefact.
   */
  it('carries no browser UA defaults', () => {
    const banned = ['#1a56db', '#000000', '#767676'];
    const flat = JSON.stringify(light);
    for (const hex of banned) {
      expect(flat.toLowerCase()).not.toContain(hex);
    }
  });
});

describe('design v3 — light and dark agree on shape', () => {
  const keys: Array<keyof Colors> = Object.keys(light) as Array<keyof Colors>;

  it.each(keys)('%s exists in both palettes', key => {
    expect(light[key]).toBeDefined();
    expect(dark[key]).toBeDefined();
  });

  it('both palettes define the same status fill keys', () => {
    expect(Object.keys(light.fill).sort()).toEqual(Object.keys(dark.fill).sort());
  });
});