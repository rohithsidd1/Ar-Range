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
    expect(src).toMatch(/FILL_LABELS\.map/);
    expect(src).toMatch(/tr\('nowWord'\)/);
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
    expect(scan).toMatch(/token === d\.expectedToken/);
  });

  it('cards You scanned vs Go to with Scan again to resume', () => {
    expect(src).toMatch(/tr\('youScanned'\)/);
    expect(src).toMatch(/tr\('goToWord'\)/);
    expect(src).toMatch(/tr\('scanAgain'\)/);
    expect(src).toMatch(/tr\('buzzesNote'\)/);
  });

  it('covers gun, camera-off and the Camera/Gun switch', () => {
    expect(src).toMatch(/tr\('pressTrigger'\)/);
    expect(src).toMatch(/tr\('cameraOffTitle'\)/);
    expect(src).toMatch(/setPreference\('hardware'\)/);
  });
});

describe('Problem: full screens, kind required, voice via useVoiceNote', () => {
  const src = read('PickerProblemScreen.tsx');

  it('asks which pending line first on its own screen', () => {
    expect(src).toMatch(/tr\('whichOne'\)/);
    expect(src).toMatch(/ChildHeader/);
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
    expect(line).toMatch(/`\$\{step\} \/ 3`/);
    expect(line).toMatch(/`\$\{found\.linePos\} \/ \$\{found\.lineTotal\}`/);
  });

  it('steps back before leaving on swipe-back / hardware back', () => {
    expect(line).toMatch(/beforeRemove/);
    expect(line).toMatch(/setStep\(step === 3 \? 2 : 1\)/);
  });

  it('sends differing counts to the problem screen with the count', () => {
    expect(line).toMatch(/navigate\('PickerProblem', \{lineId: line\.id, counted: count\}\)/);
  });
});

describe('Picker settings + messages: dedicated screens', () => {
  it('settings carries account, five rows and sign out', () => {
    const src = read('PickerSettingsScreen.tsx');
    expect(src).toMatch(/ChildHeader/);
    expect(src).toMatch(/tr\('scanWith'\)/);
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
