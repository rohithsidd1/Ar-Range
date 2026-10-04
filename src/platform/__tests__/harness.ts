import fs from 'fs';
import path from 'path';

/**
 * SHARED HARNESS FOR THE PLATFORM SUITES.
 *
 * Four Step 11 suites assert the same kinds of thing — a per-OS branch, a
 * source invariant, a native config file — and all three need the same three
 * pieces: a way to read a repo file, a way to read it without its comments, and
 * a way to load a platform module with `Platform.OS` set the other way round.
 *
 * Not a `.test.ts` file, so jest's `testMatch` does not pick it up as a suite.
 */

export const ROOT = path.join(__dirname, '..', '..', '..');

export const read = (...p: string[]): string =>
  fs.readFileSync(path.join(ROOT, ...p), 'utf8');

/** Strip comments so prose that *describes* a rule does not trip it. */
export const code = (src: string): string =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

/** Every `.ts`/`.tsx` under a directory, minus its own tests. */
export const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '__tests__') return [];
      return walk(p);
    }
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });

/** Walk `src`, and `App.tsx`, the way the ownership rules read the app. */
export const appSources = (): Array<{file: string; src: string}> => {
  const files = [path.join(ROOT, 'src', ...walk(path.join(ROOT, 'src'))), path.join(ROOT, 'App.tsx')];
  return files.map(f => ({file: path.relative(ROOT, f), src: fs.readFileSync(f, 'utf8')}));
};

/**
 * `src/screens` without `dev/`.
 *
 * The Gallery is a specimen board for the primitives, not a screen: it holds a
 * `Field` and a `SearchField` outside any `KeyboardShell` on purpose, because
 * its job is to show the primitives rather than to behave like a route. Rules
 * about what a *screen* must do are written over this list.
 */
export const screens = (): string[] =>
  walk(path.join(ROOT, 'src', 'screens')).filter(
    f => !f.includes(`${path.sep}dev${path.sep}`),
  );

/** The files a screen-side rule is written over. */
export const uiAndScreens = (): string[] => [
  ...walk(path.join(ROOT, 'src', 'ui')),
  ...walk(path.join(ROOT, 'src', 'screens')),
];

/**
 * A react-native mock complete enough to load every module under test.
 * `tokens.ts` reads `StyleSheet.hairlineWidth` at module scope, so a bare
 * `{Platform}` blows up before any assertion runs.
 */
export const rnMock = (
  os: 'ios' | 'android',
  extra: Record<string, unknown> = {},
) => ({
  Platform: {OS: os, select: (o: Record<string, unknown>) => o[os]},
  StyleSheet: {
    hairlineWidth: 0.5,
    create: <T,>(o: T): T => o,
    absoluteFillObject: {},
    absoluteFill: {},
  },
  Vibration: {vibrate: jest.fn()},
  Dimensions: {get: () => ({width: 360, height: 800})},
  BackHandler: {addEventListener: jest.fn(), exitApp: jest.fn()},
  ...extra,
});

/** Load a platform module with `Platform.OS` mocked. */
export const loadFor = (os: 'ios' | 'android', mod: string): Promise<any> =>
  new Promise(resolve => {
    jest.isolateModules(() => {
      jest.doMock('react-native', () => rnMock(os));
      resolve(require(path.join(ROOT, 'src', 'platform', mod)));
    });
  });

/**
 * The same, with the mocked `react-native` handed to the assertions too.
 * `isolateModules` gives the callback its own module registry, so a spy read
 * after it returns would be a different instance from the one the module under
 * test called — the assertion has to happen inside.
 */
export const withRN = (
  os: 'ios' | 'android',
  mod: string,
  fn: (m: any, rn: any) => void,
): void => {
  jest.isolateModules(() => {
    jest.doMock('react-native', () => rnMock(os));
    const rn = require('react-native');
    fn(require(path.join(ROOT, 'src', 'platform', mod)), rn);
  });
};

afterEach(() => {
  jest.dontMock('react-native');
  jest.resetModules();
});
