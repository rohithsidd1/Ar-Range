import fs from 'fs';
import path from 'path';

/**
 * ROUND 9 — USERS SECTION ONLY (list, detail, toggles).
 *
 * Frames: `design/renders/round9/06-staff-inventory--users-and-adjust--25-*.png`
 * and `26-user-detail.png` (`25 — Users` is the child header USERS + back
 * chevron + filled user-plus disc, search, All/Pickers/Floor/Managers chips,
 * then role sections with counts; `26 — User detail` is the inverted header,
 * template chips, one card per permission group, Save in the BottomBar).
 *
 * As with the other screen suites these screens cannot be rendered in jest
 * (store, theme, lucide), so what is asserted here is what source can show.
 */

const read = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const users = read('UsersScreen.tsx');
const userDetail = read('UserDetailScreen.tsx');
const userCards = read('inventory/UserCards.tsx');
const primitives = fs.readFileSync(
  path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
  'utf8',
);
const strings = read('inventory/strings.ts');

describe('Round 9 #1 — `25 — Users` keeps its header on the populated list', () => {
  it('mounts the AppHeader above the SectionList, in normal flow', () => {
    // The populated branch returned the bare SectionList, so the role chips
    // sat directly under the status bar. Every branch now mounts the header.
    //
    // Round 12: every branch renders through `Screen`, which takes the header
    // in its `header` slot and owns the 16 under the hairline — so the header
    // is passed, not hand-placed above a scroll this file owns.
    const hits = users.match(/header=\{header\}/g) ?? [];
    expect(hits.length).toBeGreaterThanOrEqual(5);
    expect(users).toMatch(/<Screen[\s\S]*?header=\{header\}[\s\S]*?<SectionList<User>/);
    expect(users).not.toMatch(/<View style=\{styles\.root\}>/);
    // The list fills the space under the header; the header itself is never
    // inside the list and never absolute.
    expect(users).toMatch(/listFlex: \{flex: 1\}/);
    expect(users).not.toMatch(/position: 'absolute'/);
  });

  it('keeps the frame header: child USERS, back chevron, filled user-plus', () => {
    expect(users).toMatch(/variant="child"/);
    expect(users).toMatch(/closeIcon="chevron-left"/);
    expect(users).toMatch(
      /allowed\s*\?\s*\[\{icon: 'user-plus', label: s\.addUser/,
    );
    expect(users).toMatch(/filled: true/);
  });

  it('filters by role chip and sections by role with counts', () => {
    expect(users).toMatch(/selected=\{group\}/);
    expect(users).toMatch(/title: g\.label, meta: String\(data\.length\), data/);
    expect(users).toMatch(
      /<SectionHeader row title=\{section\.title\} meta=\{section\.meta\} \/>/,
    );
  });
});

describe('Round 9 #2 — `26 — User detail` scrolls to the bottom', () => {
  it('chains flex:1 from the root to the ScrollView, padding on the content', () => {
    // Round 12: the screen renders through `Screen`, whose root, body and
    // trailing spacer carry the `flex: 1` and the bottom clearance that used
    // to be spelled out here. The guarantee is unchanged; the owner moved.
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    expect(primitives).toMatch(/body: \{flex: 1\}/);
    expect(primitives).toMatch(
      /scrollUnderClearance\(edges\.bottomInset, tabRoot\)/,
    );
    expect(userDetail).toMatch(/<Screen[\s\S]*?keyboard/);
    expect(userDetail).not.toMatch(/KeyboardShell|ScrollView/);
    expect(userDetail).not.toMatch(/bottomClearance/);
  });

  it('keeps the Save CTA in a BottomBar, in the footer slot', () => {
    // It used to be an in-flow child, which put it inside the body's scroll: the
    // bar scrolled away with the permission groups and came back from the
    // bottom. `Screen` draws `footer` after the body and outside it.
    expect(userDetail).toMatch(/<BottomBar>/);
    expect(userDetail).toMatch(/<PrimaryButton\s*\n\s*label=\{s\.save\}/);
    expect(userDetail).toMatch(/footer=\{saveBar\}/);
  });
});

describe('Round 9 #3 — Toggle is exactly one native Switch', () => {
  it('renders a single Switch and no wrapper visuals', () => {
    const block = primitives.slice(primitives.indexOf('export const Toggle'));
    const body = block.slice(0, block.indexOf('\n};'));
    expect((body.match(/<Switch/g) ?? []).length).toBe(1);
    expect(body).not.toMatch(/borderRadius/);
    expect(body).not.toMatch(/<View/);
    expect(body).toMatch(
      /trackColor=\{\{false: color\.divider, true: color\.statusText\.green\}\}/,
    );
    expect(body).toMatch(/thumbColor=\{color\.paper\}/);
    expect(body).toMatch(/ios_backgroundColor=\{color\.divider\}/);
  });

  it('is the only Switch in src — no screen draws its own', () => {
    const src = path.join(__dirname, '..', '..');
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
        if (e.name === 'node_modules') continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name === '__tests__') continue;
          walk(p);
        } else if (/\.(tsx|ts)$/.test(e.name)) {
          const code = fs.readFileSync(p, 'utf8');
          if (/<Switch[\s>]/.test(code)) hits.push(path.relative(src, p));
        }
      }
    };
    walk(src);
    expect(hits).toEqual(['ui/primitives.tsx']);
  });
});

describe('Round 9 #4 — permission list anatomy', () => {
  it('groups Sheets, Racks and items, Admin as cards with toggles right', () => {
    expect(userDetail).toMatch(/title: s\.sheets,/);
    expect(userDetail).toMatch(/title: s\.racksAndItems,/);
    expect(userDetail).toMatch(/title: s\.admin,/);
    expect(userDetail).toMatch(/<PermissionCard/);
    expect(userCards).toMatch(
      /<Toggle value=\{r\.on\} onChange=\{r\.onToggle\} disabled=\{r\.locked\} label=\{r\.label\} \/>/,
    );
  });

  it('rows a 15 label with a 13 caption when present, toggle centred', () => {
    expect(userCards).toMatch(/<T v="section" numberOfLines=\{2\}>/);
    expect(userCards).toMatch(/<T v="caption" color="secondary" numberOfLines=\{2\}>/);
    expect(userCards).not.toMatch(/fontSize/);
    expect(userCards).toMatch(/permRow: \{[\s\S]*?alignItems: 'center' as const/);
  });

  it('disables Admin rows with the caption saying why', () => {
    expect(userDetail).toMatch(
      /caption: u\.template === 'Admin' \? s\.adminLocked : undefined,/,
    );
    expect(strings).toMatch(/adminLocked: 'Admin has everything'/);
  });

  it('keeps the template chips, account tag, and reset sheet', () => {
    expect(userDetail).toMatch(
      /const TEMPS: RoleTemplate\[\] = \['Picker', 'FloorManager', 'Manager', 'Admin'\];/,
    );
    expect(userDetail).toMatch(/<AccountTag active=\{u\.active\} onPress=\{setActive\} \/>/);
    expect(userDetail).toMatch(/icon: 'key-round',\s*\n\s*label: s\.resetPassword,/);
    expect(userDetail).toMatch(/<Field\s*\n\s*label=\{s\.tempPassword\}/);
    expect(userDetail).toMatch(
      /<PrimaryButton label=\{s\.resetPassword\} onPress=\{reset\} busy=\{resetBusy\} \/>/,
    );
  });
});
