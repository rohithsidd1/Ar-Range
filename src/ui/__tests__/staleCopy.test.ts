import fs from 'fs';
import path from 'path';

/**
 * NO STALE COPY ON THE SCREEN.
 *
 * `refreshControlProps` handed every list screen the same iOS spinner caption,
 * "Release for live stock" — a line from before the release, repeated thirteen
 * times, and on Home it landed under the stats row where it read as part of the
 * design. The spinner is the platform's; its caption is the platform's too, and
 * the pull control has nothing to say that the header's live state does not
 * already say.
 *
 * A `<RefreshControl title=…>` prop is the same defect wearing a different hat,
 * so both are scanned for.
 */

const ROOTS = [
  path.join(__dirname, '..'),
  path.join(__dirname, '..', 'platform'),
  path.join(__dirname, '..', 'screens'),
];

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      // tests never render; `dev` is the specimen board
      if (e.name === '__tests__' || e.name === 'dev') return [];
      return walk(p);
    }
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });

const sources = (): Array<{file: string; src: string}> =>
  ROOTS.filter(fs.existsSync).flatMap(root =>
    walk(root).map(f => ({file: path.relative(process.cwd(), f), src: fs.readFileSync(f, 'utf8')})),
  );

describe('the refresh control carries no caption', () => {
  it('never says "Release for live stock" anywhere', () => {
    const offenders = sources()
      .filter(({src}) => /Release for live stock/.test(src))
      .map(({file}) => file);
    expect(offenders).toEqual([]);
  });

  it('gives no RefreshControl a title prop', () => {
    const offenders = sources()
      .filter(({src}) => /<RefreshControl[^>]*?title=/.test(src))
      .map(({file}) => file);
    expect(offenders).toEqual([]);
  });

  it('leaves titleColor off as well, or it is dead copy', () => {
    const offenders = sources()
      .filter(({src}) => /titleColor/.test(src))
      .map(({file}) => file);
    expect(offenders).toEqual([]);
  });

  it('keeps the factory itself caption-free', () => {
    const scroll = fs.readFileSync(
      path.join(__dirname, '..', '..', 'platform', 'scroll.ts'),
      'utf8',
    );
    expect(scroll).not.toMatch(/^\s*title:/m);
    expect(scroll).toMatch(/progressBackgroundColor: c\.paper/);
  });
});

describe('copy under the stats row', () => {
  const home = fs.readFileSync(
    path.join(__dirname, '..', '..', 'screens', 'HomeScreen.tsx'),
    'utf8',
  );

  it('has no release note left on Home', () => {
    expect(home).not.toMatch(/Release for live stock/);
    expect(home).not.toMatch(/<RefreshControl[^>]*?title=/);
  });

it('greets by name instead of naming the role', () => {
    // DESIGN.md: separators are a comma or a second line, never a middle dot.
    // Step 7 rebuilt Home to `7 — Manager`, whose header caption reads
    // `Good morning, Priya` — the role is not on the frame at all.
    expect(home).toMatch(/greetingFor\(me\.name\.trim\(\)\.split/);
    expect(home).not.toMatch(/ROLE_LABEL/);
    const strings = fs.readFileSync(
      path.join(__dirname, '..', '..', 'screens', 'home', 'strings.ts'),
      'utf8',
    );
    expect(strings).toMatch(/greetingMorning: 'Good morning'/);
  });
});
