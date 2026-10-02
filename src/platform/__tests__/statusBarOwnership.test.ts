import fs from 'fs';
import path from 'path';

/**
 * THE STATUS BAR HAS EXACTLY ONE OWNER.
 *
 * Two React Native modules fight over `UIViewControllerBasedStatusBarAppearance`
 * and they demand opposite values:
 *
 *   RN core            `StatusBar.setBarStyle`      asserts unless the key is NO
 *   react-native-screens `RNSScreenWindowTraits`     asserts unless the key is YES
 *
 * Using both guarantees one of the two red screens, whichever platform you are
 * on. This app goes with YES — react-native-screens — because the native stack
 * gives per-screen control, which `FindScanScreen` needs over its dark camera
 * plate.
 *
 * So: no `StatusBar.setBarStyle`, and no `<StatusBar barStyle>` component,
 * anywhere in `src` or `App.tsx`. The appearance is set only through
 * `statusBarStyle` on a Stack.Screen, resolved by `statusBarStyleFor`.
 */

const ROOTS = [
  path.join(__dirname, '..'),
  path.join(__dirname, '..', '..', 'platform'),
  path.join(__dirname, '..', '..', 'screens'),
];

const FILES = [path.join(__dirname, '..', '..', '..', 'App.tsx')];

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '__tests__') return [];
      return walk(p);
    }
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });

const sources = (): Array<{file: string; src: string}> => {
  const out: Array<{file: string; src: string}> = [];
  for (const root of ROOTS) {
    if (!fs.existsSync(root)) continue;
    for (const f of walk(root)) {
      out.push({file: path.relative(process.cwd(), f), src: fs.readFileSync(f, 'utf8')});
    }
  }
  for (const f of FILES) {
    if (fs.existsSync(f)) {
      out.push({file: path.relative(process.cwd(), f), src: fs.readFileSync(f, 'utf8')});
    }
  }
  return out;
};

/** Strip comments so the docs that *describe* the rule do not trip it. */
const code = (src: string): string =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('status bar — one owner only', () => {
  it('never calls StatusBar.setBarStyle', () => {
    const offenders = sources()
      .filter(({src}) => /\bStatusBar\s*\.\s*setBarStyle/.test(code(src)))
      .map(({file}) => file);
    expect(offenders).toEqual([]);
  });

  it('never renders a <StatusBar> component', () => {
    const offenders = sources()
      .filter(({src}) => /<StatusBar[\s/>]/.test(code(src)))
      .map(({file}) => file);
    expect(offenders).toEqual([]);
  });

  it('does not import StatusBar from react-native at all', () => {
    const offenders = sources()
      .filter(({src}) => /import\s*\{[^}]*\bStatusBar\b[^}]*\}\s*from\s*'react-native'/.test(code(src)))
      .map(({file}) => file);
    expect(offenders).toEqual([]);
  });

  it('sets the appearance through screen options instead', () => {
    const nav = fs.readFileSync(
      path.join(__dirname, '..', '..', 'platform', 'navigation.ts'),
      'utf8',
    );
    expect(nav).toContain('statusBarStyleFor');
    expect(nav).toMatch(/statusBarStyle:\s*statusBarStyleFor\(c\)/);
  });

  it('maps the palette to the right glyph style', () => {
    // Static require: dynamic import() is unavailable under this babel-jest
    // setup. navigation.ts pulls in @react-navigation, which needs no mocks.
    const {statusBarStyleFor} = require('../navigation');
    // Light scheme: #111111 ink is dark, so the bar wants dark glyphs.
    expect(statusBarStyleFor({ink: '#111111'} as never)).toBe('dark');
    // Dark scheme: #F2F2F2 ink is light, so the bar wants light glyphs.
    expect(statusBarStyleFor({ink: '#F2F2F2'} as never)).toBe('light');
  });
});
