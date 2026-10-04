import fs from 'fs';
import path from 'path';

/**
 * FIX LOOP ROUND 2 — one regression test per defect row (#1, #5, #6 live
 * here; #2–#4 live in `src/ui/scan/__tests__/round2.test.ts`, and the inset
 * ownership additions in `src/ui/__tests__/headerInset.test.ts`).
 *
 * `primitives.tsx` imports `lucide-react-native`, whose untranspiled `.mjs`
 * jest cannot parse, so the header tests assert the wiring as source — the
 * same convention `headerInset.test.ts` documents — rather than mounting.
 */

const ROOT = path.join(__dirname, '..', '..');

const read = (...p: string[]): string =>
  fs.readFileSync(path.join(ROOT, ...p), 'utf8');

const primitives = read('ui', 'primitives.tsx');

describe('round 2 #1 — all three header variants apply the inset once', () => {
  it('reads the inset once in AppHeader and hands it to every variant', () => {
    expect(primitives).toMatch(/const topInset = useEdges\(\)\.top;/);
    expect(
      primitives.match(/topInset=\{topInset\}/g),
    ).toHaveLength(4); // root, child, inverted + the child delegation
  });

  it('pads the child header by the inset', () => {
    expect(primitives).toMatch(
      /ChildHeader[\s\S]*?style=\{\[styles\.header, \{paddingTop: topInset\}/,
    );
  });

  it('keeps the stock screens off bare ChildHeader', () => {
    for (const f of [
      ['screens', 'stock', 'StockBody.tsx'],
      ['screens', 'stock', 'StockInScreen.tsx'],
      ['screens', 'stock', 'StockOutScreen.tsx'],
    ] as const) {
      const src = read(...f);
      expect(src).toMatch(/variant="child"/);
      expect(src).not.toMatch(/<ChildHeader/);
    }
  });
});

describe('round 2 #5 — docs name the *Tab routes', () => {
  const arch = fs.readFileSync(
    path.join(__dirname, '..', '..', '..', 'docs', 'APP-ARCH.md'),
    'utf8',
  );

  it('lists the renamed tabs in the shell table', () => {
    for (const tab of ['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab']) {
      expect(arch).toContain(tab);
    }
  });
});

describe('round 2 #6 — item history trails the signed qty', () => {
  const sku = read('screens', 'SkuDetailScreen.tsx');

  it('titles the row with the rack and trails the signed qty', () => {
    expect(sku).toMatch(/title=\{m\.rack \|\| m\.name\}/);
    expect(sku).toMatch(/qty=\{moveQtyLabel\(m\)\}/);
    expect(sku).not.toMatch(/moveToRack\(moveQtyLabel/);
  });
});
