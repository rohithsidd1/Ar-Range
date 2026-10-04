import fs from 'fs';
import path from 'path';

import {hit} from '../../../utils/search';

/**
 * FIX LOOP ROUND 2 — scan block regressions (#2–#4 live here; #1 lives in
 * `src/ui/__tests__/headerInset.test.ts` plus `fixloop-round2.test.ts`, #5
 * and #6 in `fixloop-round2.test.ts`).
 */

const read = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const chrome = read('ScanChrome.tsx');
const picker = read('CatalogPicker.tsx');
const body = fs.readFileSync(
  path.join(__dirname, '..', '..', '..', 'screens', 'stock', 'StockBody.tsx'),
  'utf8',
);

describe('round 2 #2 — caption and chrome sit inside the gutter', () => {
  it('wraps both in the body gutter, never full-bleed', () => {
    expect(body).toMatch(
      /<View style=\{\[styles\.chromeWrap, \{paddingHorizontal: gutter\}\]\}>/,
    );
    expect(body).toMatch(/styles\.chromeWrap/);
  });

  it('insets the plate itself, so only the header is full-width', () => {
    expect(chrome).toMatch(/plateBox: \{borderRadius: 20, overflow/);
  });
});

describe('round 2 #3 — the camera chain asks, resolves and reports', () => {
  it('auto resolves to camera when no gun has been heard', () => {
    // `ScanSourceProvider` pulls native modules jest cannot mount, so the
    // resolver is pinned as source: explicit camera wins, zebra wins over
    // HID, an explicit hardware choice or a heard HID takes the gun, and
    // the fallthrough is the camera.
    const provider = fs.readFileSync(
      path.join(
        __dirname,
        '..',
        '..',
        '..',
        'scan',
        'ScanSourceProvider.tsx',
      ),
      'utf8',
    );
    expect(provider).toMatch(/if \(preference === 'camera'\) return 'camera';/);
    expect(provider).toMatch(/if \(zebra\) return 'zebra';/);
    expect(provider).toMatch(
      /if \(preference === 'hardware' \|\| hidLive\) return 'hid';/,
    );
    expect(provider).toMatch(/return 'camera';/);
  });

  it('asks the OS on mount when never asked, never re-asks a refusal', () => {
    expect(chrome).toMatch(/Camera\.getCameraPermissionStatus\(\)/);
    expect(chrome).toMatch(/!== 'not-determined'/);
    expect(chrome).toMatch(/void requestPermission\(\)\.then/);
  });

  it('keeps the denied state on the Camera-off card with Open settings', () => {
    // Round 3 #3: the Camera is FinderPlate's first layer (above the plate
    // background, below reticle/hint) — never a preceding sibling under the
    // plate's opaque body, which rendered black.
    expect(chrome).toMatch(/camera=\{\s*\n\s*device && hasPermission \? \(/);
    expect(chrome).toMatch(/<CameraOff \/>/);
    expect(chrome).toMatch(/Linking\.openSettings\(\)/);
  });

  it('gates the preview on focus and pause together', () => {
    expect(chrome).toMatch(/isActive=\{focused && !paused\}/);
  });

  it('prints the dev readout with permission, source, device and gate', () => {
    expect(chrome).toMatch(/\{__DEV__ \? \(/);
    expect(chrome).toMatch(/perm:\$\{perm\} src:\$\{ingress\.kind\}/);
    expect(chrome).toMatch(/dev:\$\{device \? 'y' : 'n'\}/);
    expect(chrome).toMatch(/active:\$\{/);
  });
});

describe('round 2 #4 — the catalog lists on an empty query', () => {
  it('matches every sku on an empty query', () => {
    expect(hit('', 'Detergent', '8901', 'C-03')).toBe(true);
  });

  it('lists all skus while no lines exist, never on camera permission', () => {
    expect(picker).toMatch(/linesEmpty\?: boolean/);
    expect(picker).toMatch(/if \(!q && !linesEmpty\) \{\s*return null;\s*\}/);
    expect(picker).not.toMatch(/hasPermission|useCamera/);
  });

  it('surfaces the empty state instead of blank when no skus load', () => {
    expect(picker).toMatch(/if \(rows\.length === 0\) \{[\s\S]*?<EmptyState/);
    expect(picker).not.toMatch(/ListEmptyComponent/);
  });
});
