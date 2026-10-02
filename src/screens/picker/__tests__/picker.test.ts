import fs from 'fs';
import path from 'path';

/**
 * STEP 5 — picker structural tests (snapshot-free).
 *
 * The picker screens reach the store, the theme and the camera, so they
 * cannot be rendered in jest. Like `homeActions.test.ts`, these tests read
 * source and pin the behaviour the brief makes load-bearing.
 */

const dir = path.join(__dirname, '..');

const read = (f: string): string =>
  fs.readFileSync(path.join(dir, f), 'utf8');

describe('PickerHome: N line cards grouped by rack', () => {
  const src = fs.readFileSync(path.join(dir, '..', 'PickerHomeScreen.tsx'), 'utf8');

  it('groups pending lines by rackCode into sections', () => {
    expect(src).toMatch(/groups\.find\(gg => gg\.rack === l\.rackCode\)/);
    expect(src).toMatch(/cardSections\.push\(\{[\s\S]*?title: g\.rack/);
    expect(src).toMatch(/renderSectionHeader/);
  });

  it('renders one card per line via SectionList', () => {
    expect(src).toMatch(/<SectionList/);
    expect(src).toMatch(/keyExtractor=\{cell/);
  });

  it('types every line on the picker scale', () => {
    const ts = src.match(/<T [^>]*>/g) ?? [];
    expect(ts.length).toBeGreaterThan(0);
    for (const t of ts) {
      expect(t).toMatch(/scale="picker"/);
    }
  });
});

describe('Count: primary disabled when empty', () => {
  const src = read('CountStep.tsx');

  it('starts empty and disables the primary', () => {
    expect(src).toMatch(/count == null \? \(/);
    expect(src).toMatch(/<PrimaryButton label=\{tr\('enterCount'\)\} onPress=\{\(\) => \{\}\} disabled picker/);
  });

  it('turns the primary into Report problem when count differs', () => {
    expect(src).toMatch(/tr\('reportProblem'\)\} · \$\{count\}/);
    expect(src).toMatch(/variant="destructive"/);
  });
});

describe('Fill: preselects the current level', () => {
  const line = read('PickerLineScreen.tsx');
  const fill = read('FillStep.tsx');

  it('preselects the rack fill level on entry', () => {
    expect(line).toMatch(/setFill\(rack\?\.fillLevel \?\? 0\)/);
  });

  it('marks the selected tile and states the effect on CONFIRM', () => {
    expect(fill).toMatch(/const on = fill === level/);
    expect(fill).toMatch(/confirmShelve|confirmTake/);
  });
});

describe('Problem: requires a kind before SEND', () => {
  const src = fs.readFileSync(
    path.join(__dirname, '..', '..', '..', 'ui', 'picker', 'ProblemPanel.tsx'),
    'utf8',
  );

  it('asks which pending line first', () => {
    expect(src).toMatch(/tr\('whichOne'\)/);
  });

  it('gates SEND on line + kind', () => {
    expect(src).toMatch(/const ready = line != null && kind != null && !busy/);
    expect(src).toMatch(/disabled=\{!ready\}/);
  });

  it('offers all five kinds with a stepper for Less stock / Wrong item', () => {
    for (const k of ['rack_full', 'short_stock', 'wrong_item', 'damaged', 'other']) {
      expect(src).toContain(k);
    }
    expect(src).toMatch(/\['short_stock', 'wrong_item'\]/);
  });

  it('records voice via useVoiceNote and rides in a BottomSheet', () => {
    expect(src).toMatch(/useVoiceNote\(\)/);
    expect(src).toMatch(/<BottomSheet/);
  });
});

describe('PickerLine: rack gate and navigation', () => {
  const scan = read('ScanHandlers.ts');
  const line = read('PickerLineScreen.tsx');

  it('unlocks only on ARR-RACK:<token> matching the line rack', () => {
    expect(scan).toMatch(/stripToken\(payload\)/);
    expect(scan).toMatch(/token === d\.expectedToken/);
  });

  it('names the scanned rack and the needed rack on mismatch', () => {
    expect(scan).toMatch(/wrongRackDetail/);
    expect(scan).toMatch(/scanned:[\s\S]*?needed:/);
  });

  it('steps back before leaving on swipe-back / hardware back', () => {
    expect(line).toMatch(/beforeRemove/);
    expect(line).toMatch(/setStep\(s === 3 \? 2 : 1\)/);
  });
});
