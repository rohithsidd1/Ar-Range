import fs from 'fs';
import path from 'path';

/**
 * FIX LOOP ROUND 7, step 3 — corrected: the callers already match the frames.
 *
 * Round 7 suspected `InLineEditor` and `OutLineEditor` of a double header
 * (`title` plus an in-body item header) and ordered the `title` prop dropped
 * on both. The rendered frames say otherwise, so this pins what they say:
 *
 * - `design/renders/step8/20-line-editor.png` (Stock IN) shows the sheet
 *   title row ("Toor dal 1 kg" + X) AND the in-body item row (photo + name +
 *   barcode). Title plus item row IS the design — and the title row carries
 *   the sheet's only X, so dropping `title` would remove the close control,
 *   not just a heading.
 * - `design/renders/step8/21-line-editor.png` (Stock OUT) shows the sheet
 *   title row ("Basmati rice 5 kg bag" + X) and NO in-body item header: the
 *   body starts at the rack row. There is nothing to drop — removing `title`
 *   would delete the item name from the sheet entirely.
 *
 * The "double header" on the device was the overlap symptom (rounds 5–6),
 * not a caller defect: with the single-column wrapper the title row sits
 * above the body in flow, exactly as the frames draw it. No caller changed
 * in round 7; this test fails if one ever drifts from its frame.
 */

const ROOT = path.join(__dirname, '..', '..', '..', '..');
const read = (f: string): string =>
  fs.readFileSync(path.join(ROOT, 'src', 'screens', 'stock', f), 'utf8');

/** The props on the file's single `<BottomSheet` element. */
const sheetProps = (src: string): string => {
  const open = src.indexOf('<BottomSheet');
  expect(open).toBeGreaterThan(-1);
  return src.slice(open, src.indexOf('>', src.indexOf('onClose', open)));
};

describe('round 7 step 3 — the line editors match their frames', () => {
  it('InLineEditor keeps the title AND the item row (20-line-editor)', () => {
    const src = read('InLineEditor.tsx');
    // The sheet title row: item name + the X.
    expect(sheetProps(src)).toMatch(/title=\{sku\.name\}/);
    // The in-body item header the frame draws below it.
    expect(src).toMatch(/<SkuPhoto sku=\{sku\}/);
    expect(src).toMatch(/\{sku\.barcode\}/);
  });

  it('OutLineEditor keeps the title and has no item row (21-line-editor)', () => {
    const src = read('OutLineEditor.tsx');
    // The sheet's only item name.
    expect(sheetProps(src)).toMatch(/title=\{sku\.name\}/);
    // No in-body item header exists to duplicate it: no photo, and the only
    // `h2` is the status card (`maxHere`/`reservedNow`), not the item name.
    // `{sku.name}` occurs exactly once — in the `title` prop above.
    expect(src).not.toMatch(/SkuPhoto|sku\.barcode/);
    expect(src.match(/\{sku\.name\}/g)).toHaveLength(1);
  });
});
