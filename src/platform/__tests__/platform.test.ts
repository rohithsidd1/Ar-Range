/**
 * PLATFORM LAYER — the units that can be tested without a device.
 *
 * `Platform.OS` is mocked per suite so both branches are covered: these are
 * exactly the places where the two platforms must diverge.
 *
 * (Round 4 deleted `sheetMath`: TrueSheet owns detent geometry now, so the
 * detent-geometry suite below went with it.)
 */

/**
 * A react-native mock complete enough to load the modules under test.
 * `tokens.ts` reads `StyleSheet.hairlineWidth` at module scope, so a bare
 * `{Platform}` mock blows up before any assertion runs.
 */
const rnMock = (os: 'ios' | 'android', extra: Record<string, unknown> = {}) => ({
  Platform: {OS: os, select: (o: Record<string, unknown>) => o[os]},
  StyleSheet: {
    hairlineWidth: 0.5,
    create: <T,>(o: T): T => o,
    absoluteFillObject: {},
    absoluteFill: {},
  },
  Vibration: {vibrate: jest.fn()},
  Dimensions: {get: () => ({width: 360, height: 800})},
  ...extra,
});

type ConfirmFn = (o: {
  title: string;
  body?: string;
  ok: string;
  cancel?: string;
  destructive?: boolean;
}) => Promise<boolean>;

describe('platform/confirm — promise mapping', () => {
  let alertSpy: jest.Mock;

  beforeEach(() => {
    jest.resetModules();
    alertSpy = jest.fn();
    jest.doMock('react-native', () => rnMock('ios', {Alert: {alert: alertSpy}}));
  });

  afterEach(() => {
    jest.dontMock('react-native');
  });

  // Dynamic import() is unavailable under this babel-jest setup, so each case
  // loads the module afresh through require() with the Alert mock in place.
  const load = (): Promise<ConfirmFn> =>
    new Promise(resolve => {
      jest.isolateModules(() => {
        resolve(require('../confirm').confirm);
      });
    });

  it('resolves true when the confirm button is pressed', async () => {
    const confirm = await load();
    const p = confirm({title: 'Cancel sheet?', ok: 'Cancel'});
    const buttons = alertSpy.mock.calls[0][2];
    buttons.find((b: {style?: string}) => b.style === 'default').onPress();
    await expect(p).resolves.toBe(true);
  });

  it('resolves false when the cancel button is pressed', async () => {
    const confirm = await load();
    const p = confirm({title: 'Cancel sheet?', ok: 'Cancel'});
    alertSpy.mock.calls[0][2].find((b: {style?: string}) => b.style === 'cancel').onPress();
    await expect(p).resolves.toBe(false);
  });

  it('resolves false when dismissed, never rejects', async () => {
    const confirm = await load();
    const p = confirm({title: 'Cancel sheet?', ok: 'Cancel'});
    alertSpy.mock.calls[0][3].onDismiss();
    await expect(p).resolves.toBe(false);
  });

  it('marks the confirm button destructive on request', async () => {
    const confirm = await load();
    // Distinct labels: `ok` and the default `cancel` would otherwise collide.
    confirm({title: 'Cancel?', ok: 'Yes, cancel it', cancel: 'Keep', destructive: true});
    const buttons = alertSpy.mock.calls[0][2];
    expect(
      buttons.find((b: {text: string}) => b.text === 'Yes, cancel it').style,
    ).toBe('destructive');
    expect(buttons.find((b: {text: string}) => b.text === 'Keep').style).toBe(
      'cancel',
    );
  });

  it('leaves the confirm button as default when not destructive', async () => {
    const confirm = await load();
    confirm({title: 'Publish?', ok: 'Publish', cancel: 'Not yet'});
    const buttons = alertSpy.mock.calls[0][2];
    expect(buttons.find((b: {text: string}) => b.text === 'Publish').style).toBe(
      'default',
    );
  });

  it('defaults the cancel label and marks the dialog cancelable', async () => {
    const confirm = await load();
    confirm({title: 't', ok: 'OK'});
    const buttons = alertSpy.mock.calls[0][2];
    expect(buttons[0].text).toBe('Cancel');
    expect(alertSpy.mock.calls[0][3].cancelable).toBe(true);
  });

  it('settles once even if the dialog fires twice', async () => {
    const confirm = await load();
    const p = confirm({title: 't', ok: 'OK'});
    const buttons = alertSpy.mock.calls[0][2];
    buttons.find((b: {style?: string}) => b.style === 'default').onPress();
    alertSpy.mock.calls[0][3].onDismiss();
    await expect(p).resolves.toBe(true);
  });
});

describe('platform/press — per-OS props', () => {
  afterEach(() => {
    jest.dontMock('react-native');
    jest.resetModules();
  });

  const loadFor = (os: 'ios' | 'android'): Promise<typeof import('../press')> =>
    new Promise(resolve => {
      jest.isolateModules(() => {
        jest.doMock('react-native', () => rnMock(os));
        resolve(require('../press'));
      });
    });

  it('gives Android a bounded, non-foreground ripple', async () => {
    const {rippleFor} = await loadFor('android');
    const r = rippleFor('pill', '#E6E6E6');
    expect(r).toEqual({
      color: '#E6E6E6',
      borderless: false,
      foreground: false,
    });
  });

  it('does not dim on Android', async () => {
    const {pressedStyle} = await loadFor('android');
    expect(pressedStyle('pill')({pressed: true})).toBeNull();
  });

  it('dims to 0.72 on iOS', async () => {
    const {pressedStyle} = await loadFor('ios');
    expect(pressedStyle('pill')({pressed: true})).toEqual({opacity: 0.72});
    expect(pressedStyle('pill')({pressed: false})).toBeNull();
  });

  it('masks the ripple radius to each shape', async () => {
    const {pressRadius} = await loadFor('android');
    expect(pressRadius.pill).toBe(999);
    expect(pressRadius.card).toBe(20);
    expect(pressRadius.icon).toBe(20);
    expect(pressRadius.row).toBe(0);
  });
});

describe('platform/scroll — per-OS defaults', () => {
  afterEach(() => {
    jest.dontMock('react-native');
    jest.resetModules();
  });

  const loadFor = (os: 'ios' | 'android'): Promise<typeof import('../scroll')> =>
    new Promise(resolve => {
      jest.isolateModules(() => {
        jest.doMock('react-native', () => rnMock(os));
        resolve(require('../scroll'));
      });
    });

  it('bounces but never auto-insets on iOS', async () => {
    const {scrollDefaults} = await loadFor('ios');
    expect(scrollDefaults.bounces).toBe(true);
    // 'automatic' would add the notch inset a second time: AppHeader is the
    // first child of the scroll and pads by insets.top itself.
    expect(scrollDefaults.contentInsetAdjustmentBehavior).toBe('never');
    expect(scrollDefaults.removeClippedSubviews).toBe(false);
    expect(scrollDefaults.overScrollMode).toBe('auto');
  });

  it('over-scrolls on Android and never clips on either platform', async () => {
    const {scrollDefaults} = await loadFor('android');
    expect(scrollDefaults.bounces).toBe(false);
    // Must stay false: TrueSheet's native host is off-screen by design and
    // lives inside these scrollers — clipping detaches it so no sheet opens.
    expect(scrollDefaults.removeClippedSubviews).toBe(false);
    expect(scrollDefaults.overScrollMode).toBe('always');
    expect(scrollDefaults.contentInsetAdjustmentBehavior).toBe('never');
  });

  it('always hides the scroll indicator, on both platforms', async () => {
    const a = await loadFor('ios');
    const b = await loadFor('android');
    expect(a.scrollDefaults.showsVerticalScrollIndicator).toBe(false);
    expect(b.scrollDefaults.showsVerticalScrollIndicator).toBe(false);
  });

  it('tints the refresh control to the palette', async () => {
    const {refreshControlProps} = await loadFor('ios');
    const p = refreshControlProps(
      {ink: '#111111', paper: '#FFFFFF', n700: '#4A4A4A'} as never,
    );
    expect(p.tintColor).toBe('#111111');
    expect(p.colors).toEqual(['#111111']);
    expect(p.progressBackgroundColor).toBe('#FFFFFF');
    expect(p.refreshing).toBe(false);
  });

  it('carries no spinner caption', async () => {
    // The caption was "Release for live stock" on every list screen, and it
    // landed under the stats row on Home on pull. `title` must stay unset:
    // if a caption is ever wanted it belongs to the screen that pulls.
    const {refreshControlProps} = await loadFor('ios');
    const p = refreshControlProps({ink: '#111111', paper: '#FFFFFF'} as never);
    expect(p.title).toBeUndefined();
    expect(p.titleColor).toBeUndefined();
  });
});
