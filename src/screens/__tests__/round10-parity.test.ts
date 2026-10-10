import fs from 'fs';
import path from 'path';

/**
 * ROUND 10 — PIXEL PARITY: NOTIFICATIONS, SETTINGS (+ CAMERA OFF), MORE,
 * HOME (+ TOAST).
 *
 * Frames (renders: `design/renders/round10/`): `04-shared` board
 * `Notifications, Settings, More` (`5 — List/Empty/Loading/No internet`,
 * `5 — In-app toast`, `6 — Settings/Camera off`, `More tab`) and the
 * `05-staff-sheets-stock` `7 — Manager` board. Every px below was confirmed
 * against the frames' own DOM (CSS px == design px) and the 2× PNGs, which
 * is why several differ from the ticket's first pass (discs are 36, not 44;
 * rows are 64, not 60/72; kickers are 15/20 section and caps-13 labels, not
 * h3 17; the toast radius is 16, not 999; loading blocks are 60 high, not
 * 80; the Settings tag reads ON, not Allowed).
 *
 * These screens cannot be rendered in jest (store, theme, lucide), so what
 * is asserted here is what source can show.
 */

const read = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

/** Strip comments, so prose describing a rule cannot trip a `not` assertion. */
const code = (src: string): string =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

const notifications = read('NotificationsScreen.tsx');
const settings = read('SettingsScreen.tsx');
const more = read('MoreScreen.tsx');
const home = read('HomeScreen.tsx');
const parts = read('home/parts.tsx');
const store = fs.readFileSync(
  path.join(__dirname, '..', '..', 'store', 'AppStore.tsx'),
  'utf8',
);
const primitives = fs.readFileSync(
  path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
  'utf8',
);

describe('Round 10 — Notifications (`5 — *`)', () => {
  it('headers the child variant: back left, mark-read right, no caption', () => {
    expect(notifications).toMatch(/<AppHeader\s*\n\s*variant="child"/);
    expect(notifications).toMatch(/closeIcon="chevron-left"/);
    expect(notifications).toMatch(/icon: 'check-check',/);
    expect(notifications).toMatch(/app\.unreadCount > 0\s*\n\s*\? \[/);
    expect(code(notifications)).not.toMatch(/paddingTop: edges\.top/);
  });

  it('groups unread into New (with count) and read into Earlier', () => {
    expect(notifications).toMatch(/const fresh = rows\.filter\(n => !n\.readAt\);/);
    expect(notifications).toMatch(/const earlier = rows\.filter\(n => n\.readAt\);/);
    expect(notifications).toMatch(/\{s\.new\}/);
    expect(notifications).toMatch(/\{String\(fresh\.length\)\}/);
    expect(notifications).toMatch(/\{s\.earlier\}/);
  });

  it('dots only the unread rows, with the red badge dot', () => {
    expect(notifications).toMatch(
      /\{\s*!item\.readAt \? <View style=\{styles\.dot\} \/> : null\s*\}/,
    );
    expect(notifications).toMatch(
      /dot: \{[\s\S]*?backgroundColor: color\.badgeAlert/,
    );
  });

  it('rows the frame anatomy: 36 tinted disc, 16 title, 13 caption, time, no chevron', () => {
    expect(notifications).toMatch(/width: 36,\s*\n\s*height: 36,/);
    expect(notifications).toMatch(/<T v="h3" numberOfLines=\{1\}>/);
    expect(notifications).toMatch(/<T v="caption" color="secondary" numberOfLines=\{1\}>/);
    expect(code(notifications)).not.toMatch(/chevron-right/);
  });

  it('loads six 60-high 16-radius blocks, 10 apart, from the header', () => {
    expect(notifications).toMatch(/\[0, 1, 2, 3, 4, 5\]\.map\(i => \(/);
    expect(notifications).toMatch(/<Skeleton key=\{i\} h=\{60\} radius=\{16\} \/>/);
    // Round 12: the six blocks are a branch of the shell's body now, so their
    // bottom padding is `Screen`'s `bodyBottom` and this style keeps only its
    // 10 gap.
    expect(notifications).toMatch(/loading: \{gap: layout\.cardGap\}/);
    expect(notifications).toMatch(/bodyBottom=\{space\.x6\}/);
  });

  it('empties to the bell disc and offines to the retry card', () => {
    expect(notifications).toMatch(/<EmptyState\s*\n\s*icon="bell"/);
    expect(notifications).toMatch(/title=\{picker \? tr\('nothingYet'\) : s\.empty\}/);
    expect(notifications).toMatch(/<OfflineState/);
  });
});

describe('Round 10 — Settings (`6 — *`)', () => {
  it('titles the sections in 15/20 with 24 above and 10 below', () => {
    expect(settings.match(/<T v="section" numberOfLines=\{1\}>/g)).toHaveLength(3);
    expect(settings).toMatch(
      /kicker: \{paddingTop: space\.x6, paddingBottom: layout\.cardGap\},/,
    );
  });

  it('rows 36 discs with the state in the tag, never a caption on Camera', () => {
    expect(settings).toMatch(/width: 36,\s*\n\s*height: 36,/);
    // The camera is the only source: a static ON tag, no preference, no toggle.
    expect(settings).toMatch(/text=\{s\.on\}/);
    expect(settings).not.toMatch(/hidCapture|setPreference|scan\.useCamera/);
  });

  it('has no camera-off banner: the camera row opens system Settings', () => {
    // The gun-era camera-off card is gone with the gun. The Scanning section
    // is one row — Camera with an ON tag — opening system Settings.
    expect(settings).not.toMatch(/cameraOffRow|cameraOffDisc|bannerWrap/);
    expect(settings).toMatch(/name="camera"/);
    expect(settings).toMatch(/onPress=\{\(\) => void Linking\.openSettings\(\)\}/);
  });

  it('gates the Godown card and confirms the fixed, destructive sign-out', () => {
    expect(settings).toMatch(/\{manages \? \(/);
    expect(settings).toMatch(/title=\{s\.people\}/);
    expect(settings).toMatch(/sub=\{String\(app\.users\.length\)\}/);
    expect(settings).toMatch(/await confirm\(\{/);
    // Sign out is `destructive`, not `outline`: a white pill with a RED label AND
    // a red hairline ring. It used to be the last thing in the body's scroll, so
    // it was the one control on a settings screen you had to scroll to reach.
    expect(settings).toMatch(/<PrimaryButton\s*\n\s*variant="destructive"\s*\n\s*label=\{s\.signOut\}/);
    expect(settings).toMatch(
      /<Screen\s*\n\s*keyboard\s*\n\s*bodyBottom=\{space\.x0\}\s*\n\s*footer=\{signOutBar\}/,
    );
    expect(settings).toMatch(/const signOutBar = \(/);
    expect(settings.match(/<BottomBar>/g)).toHaveLength(1);
    // The version line stays in the scroll: metadata about the build, not an
    // action.
    expect(settings).toMatch(/style=\{styles\.version\}/);
  });
});

describe('Round 10 — More tab', () => {
  it('roots the header and cards the rows with counts', () => {
    expect(more).toMatch(/<AppHeader title=\{s\.title\} variant="root" \/>/);
    expect(more).toMatch(/meta: String\(app\.users\.length\)/);
    expect(more).toMatch(/meta: String\(app\.racks\.length\)/);
    expect(more).toMatch(/meta: String\(app\.unreadCount\)/);
  });

  it('gates Users, Labels and the gallery, with no profile row', () => {
    expect(more).toMatch(/hidden: !app\.can\('manage_users'\)/);
    expect(more).toMatch(/hidden: !app\.can\('edit_rack'\)/);
    expect(more).toMatch(/hidden: !__DEV__/);
    expect(code(more)).not.toMatch(/profile|avatar/i);
  });
});

describe('Round 10 — Home (`7 — Manager`)', () => {
  it('parks search and the bell beside the greeting, badge = unreadCount', () => {
    expect(home).toMatch(/bell=\{\{count: app\.unreadCount, onPress: \(\) => go\('Notifications'\)\}\}/);
    expect(primitives).toMatch(/\{bell \? \(/);
    expect(primitives).toMatch(/\{bell\.count > 0 \? \(\s*\n?\s*<View style=\{styles\.bellBadge\}/);
  });

  it('kicks the zones in sentence case, a step up from the caps it replaced', () => {
    expect(home).toMatch(/<Kicker title=\{s\.needsAttention\} meta=\{String\(attentionTotal\)\} \/>/);
    expect(home).toMatch(/<Kicker title=\{s\.today\} \/>/);
    expect(home).toMatch(/<Kicker title=\{s\.recentSheets\} \/>/);
    // `7 — Manager` draws these as 13 pt caps. On a screen whose job is "what
    // needs me" they read as three more labels, so they are the `section` role
    // instead: sentence case, and UP in both size (15) and weight (medium) —
    // hierarchy by prominence rather than by capitals.
    expect(home).toMatch(/<T v="section" numberOfLines=\{1\}>/);
    expect(home).not.toMatch(/<T v="label"/);
    const roles = require('../../theme/tokens');
    const section = roles.typeForScale('staff', 'section');
    const caps = roles.typeForScale('staff', 'label');
    expect(section.uppercase).toBeUndefined();
    expect(section.size).toBeGreaterThan(caps.size);
    expect(section.weight).toBe(caps.weight);
    expect(home).toMatch(
      /kicker: \{[\s\S]*?paddingTop: space\.x6,[\s\S]*?paddingBottom: layout\.cardGap,/,
    );
  });

  it('lets tile titles wrap instead of truncating', () => {
    expect(primitives).toMatch(/<T v="h3" numberOfLines=\{2\} ellipsizeMode="tail">/);
    expect(primitives).toMatch(/tileCard: \{[\s\S]*?height: buttonMetrics\.tileHeight/);
  });

  it('captions attention rows only when there is one', () => {
    expect(parts).toMatch(/\{row\.caption \? \(\s*\n?\s*<T v="caption" color="secondary" numberOfLines=\{1\}>/);
  });

  it('cards recent sheets with the numeral right and the Card chevron', () => {
    expect(parts).toMatch(/<Numeral value=\{units\} unit=\{s\.units\} \/>/);
    expect(parts).toMatch(/<Card gapless onPress=\{go\}>/);
    expect(home).toMatch(/units=\{r\.units\}/);
  });
});

describe('Round 10 — In-app toast (`5 — In-app toast`)', () => {
  it('pills the 56/16 ink block with 16/22 text and an underlined View', () => {
    expect(primitives).toMatch(/minHeight: slots\.toastMin/);
    expect(primitives).toMatch(/borderRadius: slots\.toastRadius/);
    expect(primitives).toMatch(/<T v="h3" color="inverse" numberOfLines=\{1\} style=\{styles\.toastText\}>/);
    expect(primitives).toMatch(/toastAction: \{textDecorationLine: 'underline' as const\}/);
  });

  it('floats 12 above the tab bar and dismisses after 4 s', () => {
    expect(primitives).toMatch(
      /\{bottom: tabBarHeight\(bottomInset\) \+ space\.x3\}/,
    );
    expect(store.match(/\}, 4000\);/g)).toHaveLength(2);
  });

  it('navigates View through the existing plan', () => {
    expect(store).toMatch(/plan \? \{label: 'View', plan\} : null/);
  });
});
