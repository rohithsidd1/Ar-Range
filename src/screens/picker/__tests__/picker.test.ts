import fs from 'fs';
import path from 'path';

/**
 * STEP 5b — picker structural tests (snapshot-free).
 *
 * The picker screens reach the store, the theme and the camera, so they
 * cannot be rendered in jest. Like `homeActions.test.ts`, these tests read
 * source and pin the behaviour the frames make load-bearing. Frame
 * references are `design/renders/step5/*.png`, rendered at 2x by
 * `scripts/render-frames.mjs`.
 */

const dir = path.join(__dirname, '..');

const read = (f: string): string =>
  fs.readFileSync(path.join(dir, f), 'utf8');

const home = fs.readFileSync(path.join(dir, '..', 'PickerHomeScreen.tsx'), 'utf8');
// Step 10 split the no-sheet states and the landscape arrangement out of the
// screen; the finished and empty copy now lives beside them.
const homeEmpty = read('PickerHomeEmpty.tsx');

const everyT = (src: string): string[] => src.match(/<T [^>]*>/g) ?? [];

describe('PickerHome: Up next + Later grouped by rack', () => {
  it('features the first pending line and groups the rest by rack', () => {
    expect(home).toMatch(/tr\('upNext'\)/);
    expect(home).toMatch(/tr\('later'\)/);
    expect(home).toMatch(/restGroups\.find\(gg => gg\.rack === l\.rackCode\)/);
  });

  it('sends the picker down the line with Go to {rack}', () => {
    expect(home).toMatch(/goToRackFmt/);
    expect(home).toMatch(/go\('PickerLine', \{lineId: first\.id\}\)/);
  });

  it('finishes full-screen with Back to My work', () => {
    expect(homeEmpty).toMatch(/tr\('backToMyWork'\)/);
    expect(home).toMatch(/setTimeout\(\(\) => setFinished\(null\), 10000\)/);
  });

  it('names a taken-back sheet in a card, then shows the empty state', () => {
    expect(homeEmpty).toMatch(/tr\('takenBack'\)/);
    expect(homeEmpty).toMatch(/tr\('nothingYet'\)/);
  });

  it('types every line on the picker scale', () => {
    const ts = everyT(home);
    expect(ts.length).toBeGreaterThan(0);
    for (const t of ts) {
      expect(t).toMatch(/scale="picker"/);
    }
  });
});

describe('Count: Confirm count disabled when empty', () => {
  const src = read('CountStep.tsx');

  it('starts empty and disables the primary', () => {
    expect(src).toMatch(/count == null \? '—'/);
    expect(src).toMatch(/<PrimaryButton label=\{tr\('confirmCount'\)\} onPress=\{\(\) => \{\}\} disabled picker/);
  });

  it('matches into Check fill and differs into Report problem', () => {
    expect(src).toMatch(/tr\('checkFill'\)/);
    expect(src).toMatch(/label=\{tr\('reportProblem'\)\}/);
    expect(src).toMatch(/icon="flag"/);
  });

  it('steps with four round keys', () => {
    for (const k of ['−10', '−1', '+1', '+10']) {
      expect(src).toContain(`label="${k}"`);
    }
  });
});

describe('Fill: five pills, Now tag, confirm states the effect', () => {
  const src = read('FillStep.tsx');

  it('renders five level pills and tags the current one Now', () => {
    // The rows live in the shared FillLevelRows (the manager's Resolve panel
    // draws the same rows): five levels with the current one tagged Now.
    expect(src).toMatch(/<FillLevelRows/);
    expect(src).toMatch(/scale="picker"/);
    expect(src).toMatch(/nowWord=\{tr\('nowWord'\)\}/);
    expect(src).toMatch(/fillEmpty.*fillLow.*fillHalf.*fillHigh.*fillFull/s);
  });

  it('states the effect on CONFIRM (IN with rack, OUT take)', () => {
    expect(src).toMatch(/confirmPutFmt/);
    expect(src).toMatch(/confirmTakeFmt/);
  });

  it('shows Already recorded as a black notice pill', () => {
    expect(src).toMatch(/alreadyRecorded/);
    expect(src).toMatch(/recordedPill/);
  });
});

describe('Rack: wrong-rack card names scanned and needed', () => {
  const src = read('RackStep.tsx');
  const scan = read('ScanHandlers.ts');

  it('unlocks only on ARR-RACK:<token> matching the line rack', () => {
    expect(scan).toMatch(/stripToken\(payload\)/);
    expect(scan).toMatch(/token === d\.lineToken/);
  });

  it('cards You scanned vs Go to with Scan again to resume', () => {
    expect(src).toMatch(/tr\('youScanned'\)/);
    expect(src).toMatch(/tr\('goToWord'\)/);
    expect(src).toMatch(/tr\('scanAgain'\)/);
    expect(src).toMatch(/tr\('buzzesNote'\)/);
  });

  it('covers camera-off with a way out, and no source switch', () => {
    // The gun is gone: no gun card, no Camera/Gun switch, no preference.
    expect(src).toMatch(/tr\('cameraOffTitle'\)/);
    expect(src).toMatch(/tr\('openSettingsBtn'\)/);
    expect(src).not.toMatch(/pressTrigger|gunTitle|setPreference|'hardware'|sourceSwitch/);
  });
});

describe('Problem: full screens, kind required, voice via useVoiceNote', () => {
  const src = read('PickerProblemScreen.tsx');

  it('asks which pending line first on its own screen', () => {
    expect(src).toMatch(/tr\('whichOne'\)/);
    expect(src).toMatch(/ChildHeader/);
  });

  it('centres every picker tag that sits in a row, and ends on a red sign out', () => {
    // `Pill` sets `alignSelf: 'flex-start'` so a pill in a COLUMN keeps its content
    // width. Every one of these is a `flexDirection: 'row'`, so on a direct child
    // that alignSelf lands on the VERTICAL axis and pinned the tag to the top while
    // the text beside it was centred.
    const settings = read('PickerSettingsScreen.tsx');
    expect(settings).toMatch(/\{trailing \? <View style=\{styles\.rowTrail\}>\{trailing\}<\/View> : null\}/);
    // The camera row's ON tag is the one that showed it.
    expect(settings).toMatch(/text="ON" tone="ok"/);
    // ...and PROBLEM in a later row.
    const wide = read('PickerHomeWide.tsx');
    expect(wide).toMatch(/<View style=\{styles\.tagSlot\}>\s*\n\s*<Pill text="PROBLEM"/);
    expect(wide).toMatch(
      /tagSlot: \{\s*\n\s*flexDirection: 'column' as const,\s*\n\s*alignItems: 'flex-start' as const,\s*\n\s*justifyContent: 'center' as const,/,
    );
    // The picker's sign out is the same red pill the staff settings screen ends on;
    // it was `outline`, the only button on that screen that looked like any other
    // neutral button.
    expect(settings).toMatch(/variant="destructive"\s*\n\s*picker/);
    expect(settings).not.toMatch(/variant="outline"\s*\n\s*picker/);
  });

  it('fills the settings header to the top, and insets the account card', () => {
    // The same two defects the problem screen had, one line each.
    const settings = read('PickerSettingsScreen.tsx');
    // `paddingTop: insets.top` on the root left a dark `ground` band above the
    // header's `paper` — invisible on staff, obvious on the dark picker palette.
    expect(settings).toMatch(/topInset=\{insets\.top\}/);
    expect(settings).not.toMatch(/styles\.root, \{paddingTop: insets\.top\}/);
    // No `paddingTop` on the body meant the account card sat against the header
    // while carrying 20 at the sides and the bottom.
    expect(settings).toMatch(
      /bodyGrow: \{\s*\n\s*paddingHorizontal: space\.x5,\s*\n\s*paddingTop: space\.x5,/,
    );
  });

  it('lets the picker reach settings, and so sign out', () => {
    // `PickerSettingsScreen` has been registered on the picker stack as `Settings`
    // — account card, three rows, sign out — with NOTHING in the picker linking to
    // it. Staff get there through the More tab; the picker has no tabs, and its
    // header carried only a bell, so a picker could not sign out at all.
    expect(home).toMatch(/\{icon: 'settings' as const, label: tr\('settingsTitle'\), onPress: \(\) => go\('Settings'\)\}/);
    // Both branches of the home screen carry it: the one with a sheet and the
    // "no active sheet" one.
    expect(home.match(/headerActions=\{settingsAction\}/g)).toHaveLength(2);
    // `Screen` could only pass a bell and ONE action, which is why the picker's
    // header had to be hand-rolled to get a second disc at all.
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    expect(primitives).toMatch(/headerActions\?: Array<\{/);
    expect(primitives).toMatch(/actions=\{headerActions\}/);
  });

  it('fills the header to the top of the screen, and insets the cards under it', () => {
    // `paddingTop: insets.top` on the ROOT left the header's background starting
    // below the status bar with the page's ground above it. Invisible in the light
    // palette, where ground and paper are both white; obvious on the picker, which
    // runs dark with ground #0E0E0E and paper #161616 — a dark band across the
    // very top of the screen.
    expect(src).toMatch(/topInset=\{insets\.top\}/);
    expect(src).not.toMatch(/styles\.root, \{paddingTop: insets\.top\}/);
    // The body does not render through `Screen`, so nothing supplied the shell's
    // 16 under the hairline and the first card sat against it — with 20 at the
    // sides. 20 on all four now.
    expect(src).toMatch(
      /bodyGrow: \{\s*\n\s*paddingHorizontal: space\.x5,\s*\n\s*paddingTop: space\.x5,/,
    );
  });

  it('gates SEND on line + kind', () => {
    expect(src).toMatch(/const ready = line != null && kind != null && !busy && !sent/);
    expect(src).toMatch(/disabled=\{!ready\}/);
  });

  it('offers all five kinds with a stepper for short/wrong/damaged', () => {
    for (const k of ['rack_full', 'short_stock', 'wrong_item', 'damaged', 'other']) {
      expect(src).toContain(k);
    }
    expect(src).toMatch(/\['short_stock', 'wrong_item', 'damaged'\]/);
  });

  it('records voice via useVoiceNote and confirms in-flow', () => {
    expect(src).toMatch(/useVoiceNote\(\)/);
    expect(src).toMatch(/tr\('sentManager'\)/);
  });
});

describe('PickerLine: rack gate and navigation', () => {
  const line = read('PickerLineScreen.tsx');

  it('shows rack code / COUNT with step and line positions', () => {
    expect(line).toMatch(/tr\('countTitle'\)/);
    // Sandwich redesign: 4 gates (rack, item, count, rack-again).
    expect(line).toMatch(/`\$\{step\} \/ 4`/);
    expect(line).toMatch(/`\$\{found\.linePos\} \/ \$\{found\.lineTotal\}`/);
  });

  it('steps back before leaving on swipe-back / hardware back', () => {
    expect(line).toMatch(/beforeRemove/);
    // Sandwich redesign: one step back with downstream proofs cleared.
    expect(line).toMatch(/setStepAndClear\(\(s - 1\) as ScanStep\)/);
    expect(line).toMatch(/setStepAndClear\(\(step - 1\) as ScanStep\)/);
  });

  it('sends differing counts to the problem screen with the count', () => {
    expect(line).toMatch(/navigate\('PickerProblem', \{lineId: line\.id, counted: count\}\)/);
  });
});

describe('Picker settings + messages: dedicated screens', () => {
  it('settings carries account, three rows and sign out', () => {
    const src = read('PickerSettingsScreen.tsx');
    expect(src).toMatch(/ChildHeader/);
    // Language, camera, sound — the scan-source row and gun toggle are gone
    // with the gun.
    expect(src).not.toMatch(/tr\('scanWith'\)/);
    expect(src).toMatch(/tr\('cameraTitle'\)/);
    expect(src).toMatch(/tr\('soundWord'\)/);
    expect(src).toMatch(/tr\('signOutBtn'\)/);
    expect(src).toMatch(/<BottomSheet/);
  });

  it('messages carries time + unread dot rows and mark-all-read', () => {
    const src = read('PickerMessagesScreen.tsx');
    expect(src).toMatch(/tr\('messagesTitle'\)/);
    expect(src).toMatch(/markNotificationsRead\(\{\}\)/);
  });

  it('the picker stack hosts problem, messages and settings', () => {
    const app = fs.readFileSync(path.join(dir, '..', '..', '..', 'App.tsx'), 'utf8');
    expect(app).toMatch(/name="PickerProblem"/);
    expect(app).toMatch(/component=\{PickerMessagesB\}/);
    expect(app).toMatch(/component=\{PickerSettingsB\}/);
  });
});
