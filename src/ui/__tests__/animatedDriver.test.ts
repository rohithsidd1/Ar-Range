import fs from 'fs';
import path from 'path';

/**
 * The native animated driver accepts only `transform` and `opacity`.
 *
 * Anything else — `width`, `height`, `top`, a padding change — throws at mount
 * with "Style property 'X' is not supported by native animated module", and
 * the resulting RCTUIManager cascade leaves the view with no `parentNode`.
 * That is not a warning: it is a red screen on the launch path.
 *
 * These animations run with `useNativeDriver: true`, so this scans for a
 * layout property fed from an `Animated.Value`. It cannot catch every possible
 * mistake, but it catches the shape this bug actually took.
 */

const ROOTS = [
  path.join(__dirname, '..'),
  path.join(__dirname, '..', '..', 'platform'),
  path.join(__dirname, '..', '..', 'screens'),
];

const LAYOUT_PROPS = [
  'width',
  'height',
  'top',
  'left',
  'right',
  'bottom',
  'margin',
  'marginTop',
  'marginBottom',
  'marginHorizontal',
  'padding',
  'paddingTop',
  'paddingBottom',
  'borderWidth',
];

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      // tests never render, so skip them
      if (e.name === '__tests__') return [];
      return walk(p);
    }
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });

const layoutFromAnimated = new RegExp(
  `(?:${LAYOUT_PROPS.join('|')})\\s*:\\s*[A-Za-z_$][A-Za-z0-9_$.]*\\.interpolate`,
);

describe('animated — the native driver only takes transform and opacity', () => {
  it('never feeds a layout property from an Animated value', () => {
    const offenders: string[] = [];
    for (const root of ROOTS) {
      if (!fs.existsSync(root)) continue;
      for (const file of walk(root)) {
        const src = fs.readFileSync(file, 'utf8');
        if (!src.includes('useNativeDriver')) continue;
        const hits = src.match(layoutFromAnimated);
        if (hits) {
          offenders.push(
            `${path.relative(process.cwd(), file)}: ${[...new Set(hits)].join(', ')}`,
          );
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('scales the splash track from the left instead of animating width', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '..', 'Splash.tsx'),
      'utf8',
    );
    expect(src).toContain('scaleX');
    expect(src).toContain("transformOrigin: 'left center'");
    expect(layoutFromAnimated.test(src)).toBe(false);
  });
});
