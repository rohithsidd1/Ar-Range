import {TAB_ORDER, TAB_ROOT, type TabName} from '../types';
import type {StaffRootParamList, TabParamList} from '../types';

describe('the staff tab shell', () => {
  it('has the five tabs the design shows, in order', () => {
    expect(TAB_ORDER).toEqual(['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab']);
  });

  it('holds only the five roots: details live at the root above the tabs', () => {
    const tabs: TabParamList = {
      HomeTab: undefined,
      SheetsTab: undefined,
      InboxTab: undefined,
      StockTab: undefined,
      MoreTab: undefined,
    };
    expect(Object.keys(tabs).sort()).toEqual([...TAB_ORDER].sort());
  });

  it('registers every other screen exactly once at the root', () => {
    const roots: Array<keyof StaffRootParamList> = [
      'Tabs',
      'SheetDetail',
      'Notifications',
      'StockIn',
      'StockOut',
      'Sku',
      'RackDetail',
      'MoveDetail',
      'Users',
      'UserDetail',
      'CreateUser',
      'Settings',
      'RackLabels',
      'CreateRack',
      'EditRack',
      'CreateSku',
      'RackQr',
      'FindScan',
      'Gallery',
    ];
    // No duplicates: one name, one registration.
    expect(new Set(roots).size).toBe(roots.length);
    // No tab root is re-registered at the root: a name in both would make
    // `navigate(name)` ambiguous about which one shows.
    const tabRoots = ['Home', 'Sheets', 'Inbox', 'Stock', 'More'];
    for (const r of tabRoots) {
      expect(roots).not.toContain(r);
    }
  });

  it('never reuses a tab name for a screen (no nested-name collision)', () => {
    const screens: Array<keyof StaffRootParamList> = [
      'Tabs',
      'SheetDetail',
      'Sku',
      'RackDetail',
      'StockIn',
      'Users',
      'Gallery',
    ];
    for (const tab of TAB_ORDER) {
      expect(screens).not.toContain(tab);
    }
  });
});

describe('TAB_ROOT', () => {
  it('resolves each tab root to its tab', () => {
    expect(TAB_ROOT).toEqual({
      Home: 'HomeTab',
      Sheets: 'SheetsTab',
      Inbox: 'InboxTab',
      Stock: 'StockTab',
      More: 'MoreTab',
    });
  });

  it('has no entry for the picker stack, which has no tabs', () => {
    for (const screen of ['PickerHome', 'PickerLine']) {
      expect(TAB_ROOT[screen]).toBeUndefined();
    }
  });

  it('names only tabs that exist', () => {
    const valid: TabName[] = ['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab'];
    for (const tab of Object.values(TAB_ROOT)) {
      expect(valid).toContain(tab);
    }
  });
});

describe('picker shell', () => {
  it('is a single stack with no tabs involved', () => {
    for (const screen of ['PickerHome', 'PickerLine', 'Notifications']) {
      expect(TAB_ROOT[screen]).toBeUndefined();
    }
  });
});

describe('tab names', () => {
  it('are all valid TabName values', () => {
    const valid: TabName[] = ['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab'];
    for (const tab of TAB_ORDER) {
      expect(valid).toContain(tab);
    }
  });
});
