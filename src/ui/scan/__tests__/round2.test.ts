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
  it('wraps both in one gutter, never full-bleed and never twice', () => {
    // The gutter is `Screen`'s, and it pads the body the stock screens hand
    // it — so `StockBody` must NOT add it again, or the caption, the plate and
    // every body row sit 40 in. And the header is `Screen`'s `header` slot, so
    // it is the one full-width element.
    expect(body).toMatch(/<View style=\{styles\.chromeWrap\}>/);
    expect(body).toMatch(/styles\.chromeWrap/);
    expect(body).not.toMatch(/paddingHorizontal: gutter/);
  });

  it('insets the plate itself, so only the header is full-width', () => {
    expect(chrome).toMatch(/plateBox: \{borderRadius: 20, overflow/);
  });
});

describe('round 2 #3 — the camera chain asks, resolves and reports', () => {
  it('is camera-only: no gun, no resolver, no native bridge', () => {
    // The hardware gun (HID wedge, Zebra imager) was removed from the app:
    // `ScanSourceProvider` is a camera-always stub, so there is no resolver
    // chain and no native module to mock.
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
    expect(provider).toMatch(/useCamera: true/);
    // Code, not comments: no resolver, no native bridge, no gun identifiers.
    const code = provider.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).not.toMatch(/hardware|zebra|hid|native|NativeModules/i);
    expect(code).not.toMatch(/setPreference|ScanPreference/);
    expect(fs.existsSync(
      path.join(__dirname, '..', '..', '..', 'scan', 'native.ts'),
    )).toBe(false);
  });

  it('asks the OS on mount when never asked, never re-asks a refusal', () => {
    expect(chrome).toMatch(/Camera\.getCameraPermissionStatus\(\)/);
    expect(chrome).toMatch(/!== 'not-determined'/);
    // The promise is fired for its effect on the OS, not for a value to print:
    // there is no permission readout on the plate any more (see below).
    expect(chrome).toMatch(/void requestPermission\(\);/);
    expect(chrome).not.toMatch(/setPerm/);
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

  it('prints nothing over the live preview', () => {
    // The `perm:` / `src:` / `dev:` / `active:` readout was a `__DEV__` overlay
    // drawn on top of the camera plate. On a device that line is the first
    // thing anyone sees with the camera on, so the plate carries no text but
    // its own hint pill. The state it reported is still reachable: the denied
    // case draws `CameraOff`, and the gate is on the `Camera` itself.
    expect(chrome).not.toMatch(/__DEV__/);
    expect(chrome).not.toMatch(/perm:/);
    expect(chrome).not.toMatch(/devOverlay/);
  });

  it('draws the camera plate and always keeps the search', () => {
    // The Camera/Gun two-up and the gun branch are gone with the gun: the
    // plate is always the camera plate and the catalog search is unconditional.
    expect(chrome).not.toMatch(/gunWins|HardwarePlate|SourceRow/);
    expect(chrome).toMatch(/<FinderPlate/);
    expect(chrome).toMatch(/<SearchField/);
  });
});

describe('round 2 #4 — the catalog lists on an empty query', () => {
  it('matches every sku on an empty query', () => {
    expect(hit('', 'Detergent', '8901', 'C-03')).toBe(true);
  });

  it('lists all skus, bounded only by its own browse limit', () => {
    expect(picker).not.toMatch(/linesEmpty/);
    expect(picker).not.toMatch(/return null;/);
    expect(picker).toMatch(/browseLimit\?: number/);
    // Never bounded by the sheet's lines (the screen decides which ONE list the
    // body holds) and never by the camera.
    expect(picker).toMatch(/const browsing = q === '' && rows\.length > browseLimit;/);
    expect(picker).not.toMatch(/hasPermission|useCamera/);
  });

  it('surfaces the empty state instead of blank when no skus load', () => {
    expect(picker).toMatch(/if \(rows\.length === 0\) \{[\s\S]*?<EmptyState/);
    expect(picker).not.toMatch(/ListEmptyComponent/);
  });
});
