import fs from 'fs';
import path from 'path';

const ROOTS = [
  path.join(__dirname, '..', '..', 'screens'),
  path.join(__dirname, '..'),
];
const HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;

/**
 * Allowlist (shrinks in Prompts 17–20 as screens migrate to tokens):
 * - labels.ts print colours (spec'd whitelist; matched by filename).
 * - RackQrScreen: QR print colours (paper output, same rationale).
 * - LabelsPdfScreen: PDF print surface colours.
 * - racks/RackLabel.tsx: the on-screen label preview, which must print
 *   identically to the PDF, so it shares media/labels.ts' print palette.
 * - FindScanScreen + src/ui/scan/**: camera-overlay whites on the
 *   viewfinder (scan surfaces rebuilt in Prompt 18/19).
 * - src/ui/picker/**: picker surfaces rebuilt in Prompt 18/19.
 */
const ALLOW = [
  'labels',
  'RackQrScreen',
  'LabelsPdfScreen',
  `${path.sep}racks${path.sep}RackLabel`,
  'FindScanScreen',
  `${path.sep}scan${path.sep}`,
  `${path.sep}picker${path.sep}`,
];

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });

describe('design v2 — no hardcoded hex outside theme/', () => {
  it('fails on any #rrggbb in src/screens or src/ui', () => {
    const offenders: string[] = [];
    for (const root of ROOTS) {
      if (!fs.existsSync(root)) continue;
      for (const file of walk(root)) {
        if (ALLOW.some(a => file.includes(a))) continue;
        const src = fs.readFileSync(file, 'utf8');
        const hits = src.match(HEX);
        if (hits) offenders.push(`${path.relative(process.cwd(), file)}: ${hits.join(', ')}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
