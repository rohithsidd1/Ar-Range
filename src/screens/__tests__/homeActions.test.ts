import fs from 'fs';
import path from 'path';

/**
 * THE HOME QUICK ACTIONS ARE TWO 56 px PILLS.
 *
 * They rendered about 250 px tall on the device — a quarter of the screen each.
 * A `PrimaryButton` cannot grow on its own (`buttonStyle.test.ts` pins that),
 * so the shape of the Home layout is what let it: two full-width buttons
 * stacked in a column, on the 88 px `tall` tile variant, in a column that had
 * spare pixels to hand out. They are now the design's own two-up pair — an
 * equal row, each cell holding a plain primary pill — and this test pins the
 * shape of that layout, since a stretched button is only one `flex` away from
 * coming back.
 *
 * `HomeScreen.tsx` cannot be rendered in jest (it reaches the store, the theme
 * and the icon set), so the layout is read from source. What matters here is
 * exactly what source can show: which variant each button asks for, and what
 * its wrapper contributes.
 */

const home = fs.readFileSync(
  path.join(__dirname, '..', 'HomeScreen.tsx'),
  'utf8',
);

/** Strip comments: the prose that explains a fix must not trip its assertion. */
const code = (src: string): string =>
  src
    .replace(/\{[^{}]*\/\*[\s\S]*?\*\/\s*[^{}]*\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

/** The Actions zone, from its section header to the end of the block. */
const actionsZone = (): string => {
  const start = home.indexOf('{/* 4 — Actions */}');
  expect(start).toBeGreaterThan(-1);
  const end = home.indexOf('{/* 5 —', start);
  return code(home.slice(start, end < 0 ? undefined : end));
};

describe('the Home actions zone', () => {
  const zone = actionsZone();

  it('lays the two actions out in a row, not a column', () => {
    expect(zone).toMatch(/<Stack direction="row" gap="x3" style=\{styles\.actionsRow\}>/);
  });

  it('wraps each button in a cell that shares the width', () => {
    // `flex: 1` belongs on the cell. The button must never carry it.
    expect(home).toMatch(/actionCell: \{flex: 1, minWidth: 0\}/);
    expect(zone.match(/<View style=\{styles\.actionCell\}>/g)).toHaveLength(2);
  });

  it('asks for the primary pill, not the 88 px tile', () => {
    // `tall` was the second half of the defect: the tile variant in a column.
    expect(zone).not.toMatch(/\btall\b/);
    expect(zone.match(/<PrimaryButton/g)).toHaveLength(2);
  });

  it('keeps STOCK IN and STOCK OUT as verb and object, all caps', () => {
    expect(zone).toMatch(/label="STOCK IN"/);
    expect(zone).toMatch(/label="STOCK OUT"/);
  });

  it('gives both buttons an icon and their own destination', () => {
    expect(zone).toMatch(/icon="arrow-down-to-line"[\s\S]*?go\('StockIn', \{\}\)/);
    expect(zone).toMatch(/icon="arrow-up-from-line"[\s\S]*?go\('StockOut', \{\}\)/);
  });

  it('never hands the row a style that could stretch a child', () => {
    // `alignItems: stretch` divides the width between the cells — which is the
    // point — so no style on the row may add height or flex of its own.
    expect(home).toMatch(/actionsRow: \{alignItems: 'stretch' as const\}/);
    expect(zone).not.toMatch(/justifyContent/);
  });
});

describe('the stats row above it', () => {
  it('is three equal cells that wrap on a phone', () => {
    expect(home).toMatch(/statCell: \{flexGrow: 1, flexBasis: '30%' as const, minWidth: 96\}/);
  });

  it('is not the thing that has to grow, and does not', () => {
    // A `flex` leak here would have pushed the actions down the screen.
    expect(home).not.toMatch(/statsRow: \{[^}]*flex:/);
  });
});
