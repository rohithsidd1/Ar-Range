import {
  FLOW_ROUTES,
  TAB_FOR,
  TAB_ORDER,
  TAB_STACKS,
  type TabName,
} from '../types';

describe('the staff tab shell', () => {
  it('has the five tabs the design shows, in order', () => {
    expect(TAB_ORDER).toEqual(['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab']);
  });

  it('gives every tab a non-empty stack of its own', () => {
    for (const tab of TAB_ORDER) {
      expect(TAB_STACKS[tab].length).toBeGreaterThan(0);
    }
  });

  it('roots every tab stack in its inner screen, so a stack is never nameless', () => {
    const root: Record<TabName, string> = {
      HomeTab: 'Home',
      SheetsTab: 'Sheets',
      InboxTab: 'Inbox',
      StockTab: 'Stock',
      MoreTab: 'More',
    };
    for (const tab of TAB_ORDER) {
      expect(TAB_STACKS[tab]).toContain(root[tab]);
    }
  });

  it('never reuses an inner screen name for a tab (no nested-name collision)', () => {
    const inner = new Set(TAB_ORDER.flatMap(t => TAB_STACKS[t]));
    for (const tab of TAB_ORDER) {
      expect(inner.has(tab)).toBe(false);
    }
  });

  it('puts Stock management under Stock, and no longer under Home', () => {
    expect(TAB_STACKS.StockTab).toEqual(
      expect.arrayContaining([
        'Stock',
        'CreateRack',
        'EditRack',
        'CreateSku',
        'RackQr',
        'FindScan',
      ]),
    );
    expect(TAB_STACKS.HomeTab).not.toContain('CreateSku');
    expect(TAB_STACKS.HomeTab).not.toContain('CreateRack');
  });

  it('routes every screen in every stack to a tab that can show it', () => {
    for (const tab of TAB_ORDER) {
      for (const screen of TAB_STACKS[tab]) {
        const owner = TAB_FOR[screen];
        expect(TAB_STACKS[owner]).toContain(screen);
      }
    }
  });
});

describe('TAB_FOR', () => {
  it('resolves a shared screen to the tab that owns it', () => {
    // SheetDetail is in three stacks; a cross-tab push must pick one, and
    // Home is the one that owns it.
    expect(TAB_FOR.SheetDetail).toBe('HomeTab');
    expect(TAB_FOR.Sku).toBe('HomeTab');
    expect(TAB_FOR.Notifications).toBe('HomeTab');
  });

  it('keeps management and admin screens on their own tabs', () => {
    expect(TAB_FOR.CreateSku).toBe('StockTab');
    expect(TAB_FOR.RackQr).toBe('StockTab');
    expect(TAB_FOR.Settings).toBe('MoreTab');
    expect(TAB_FOR.Users).toBe('MoreTab');
    expect(TAB_FOR.CreateUser).toBe('MoreTab');
  });

  it('has no entry for the picker stack, which has no tabs', () => {
    for (const screen of ['PickerHome', 'PickerLine']) {
      expect(TAB_FOR[screen]).toBeUndefined();
    }
  });
});

describe('FLOW_ROUTES', () => {
  it('lists the screens that take over the screen on their own', () => {
    // The sheet flows, stock admin, and the dark scanner.
    for (const screen of [
      'StockIn',
      'StockOut',
      'CreateRack',
      'EditRack',
      'CreateSku',
      'RackQr',
      'RackLabels',
      'FindScan',
      'CreateUser',
    ]) {
      expect(FLOW_ROUTES).toContain(screen);
    }
  });

  it('excludes tab roots, which must keep the bar visible', () => {
    for (const tab of TAB_ORDER) {
      expect(FLOW_ROUTES).not.toContain(tab);
    }
  });

  it('excludes the detail screens, which keep the bar', () => {
    for (const screen of ['SheetDetail', 'Sku', 'RackDetail', 'MoveDetail']) {
      expect(FLOW_ROUTES).not.toContain(screen);
    }
  });

  it('only names screens that are registered in some stack', () => {
    const registered = new Set(TAB_ORDER.flatMap(t => TAB_STACKS[t]));
    for (const screen of FLOW_ROUTES) {
      expect(registered.has(screen)).toBe(true);
    }
  });
});

describe('picker shell', () => {
  it('is a single stack with no tab-bar hiding involved', () => {
    // Nothing in the picker stack is a flow route, so `flowOptions` returns
    // undefined for all of them and the bar logic never runs.
    for (const screen of ['PickerHome', 'PickerLine', 'Notifications']) {
      expect((FLOW_ROUTES as readonly string[]).includes(screen)).toBe(false);
    }
  });
});

describe('tab names', () => {
  it('are exactly the five keys TAB_STACKS is built on', () => {
    expect(Object.keys(TAB_STACKS).sort()).toEqual([...TAB_ORDER].sort());
  });

  it('are all valid TabName values', () => {
    const valid: TabName[] = ['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab'];
    for (const tab of TAB_ORDER) {
      expect(valid).toContain(tab);
    }
  });
});
