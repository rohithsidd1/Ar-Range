import type {NavigatorScreenParams} from '@react-navigation/native';

/**
 * NAVIGATION TYPES — the tab shell.
 *
 * Five tabs, each hosting its own native stack, so a tab keeps its own history
 * (Sheets → SheetDetail → RackDetail does not disturb Home's stack).
 *
 * `RootStackParamList` below stays the union of every screen name, because
 * the screens themselves are typed against it and Step 9 does not rebuild
 * them. `TAB_FOR` is what turns a screen name into a tab target when a
 * navigate call crosses a tab boundary.
 */

/* ------------------------------------------------------------------ */
/* Per-tab stacks                                                      */
/* ------------------------------------------------------------------ */

export type HomeStackParamList = {
  Home: undefined;
  SheetDetail: {id: string};
  Notifications: undefined;
  StockIn: {rack?: string; sheetId?: string};
  StockOut: {rack?: string; sku?: string; sheetId?: string};
  Sku: {code: string};
  RackDetail: {code: string};
  MoveDetail: {id: number};
};

export type SheetsStackParamList = {
  Sheets: {filter?: 'in' | 'out' | 'mine'} | undefined;
  SheetDetail: {id: string};
  StockIn: {rack?: string; sheetId?: string};
  StockOut: {rack?: string; sku?: string; sheetId?: string};
  Notifications: undefined;
};

export type InboxStackParamList = {
  Inbox:
    | {issueId?: string; requestId?: string; tab?: 'problems' | 'requests' | 'desk'}
    | undefined;
  SheetDetail: {id: string};
  Sku: {code: string};
  RackDetail: {code: string};
};

export type StockStackParamList = {
  Stock: {tab?: 'racks' | 'catalog' | 'find' | 'history'; q?: string} | undefined;
  RackDetail: {code: string};
  Sku: {code: string};
  MoveDetail: {id: number};
  CreateRack: undefined;
  EditRack: {code: string};
  CreateSku: {barcode?: string; rack?: string; applyScan?: boolean; editCode?: string; mode?: 'request'};
  RackQr: {code: string};
  RackLabels: undefined;
  FindScan: {fill?: 'CreateSku'};
  StockIn: {rack?: string; sheetId?: string};
  StockOut: {rack?: string; sku?: string; sheetId?: string};
};

export type MoreStackParamList = {
  More: undefined;
  Users: undefined;
  UserDetail: {id: string};
  CreateUser: undefined;
  Settings: undefined;
  RackLabels: undefined;
  Gallery: undefined;
};

/** Picker users get one stack and no tabs at all. */
export type PickerStackParamList = {
  PickerHome: undefined;
  PickerLine: {lineId: string};
  PickerProblem: {lineId?: string; counted?: number} | undefined;
  Notifications: undefined;
  Settings: undefined;
};

export type AuthStackParamList = {Login: undefined};

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

export const TAB_ORDER = ['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab'] as const;
export type TabName = (typeof TAB_ORDER)[number];

export type TabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList>;
  SheetsTab: NavigatorScreenParams<SheetsStackParamList>;
  InboxTab: NavigatorScreenParams<InboxStackParamList>;
  StockTab: NavigatorScreenParams<StockStackParamList>;
  MoreTab: NavigatorScreenParams<MoreStackParamList>;
};

/**
 * Every screen name, and the tab that owns it. This is the single source of
 * truth for "which tab does a navigate call have to cross to reach this".
 *
 * A screen may appear in more than one tab (SheetDetail is reachable from
 * Home, Sheets and Inbox). The first tab listed is the one used when a
 * navigate must cross tabs, because it is the tab that owns the screen.
 */
export const TAB_FOR: Record<string, TabName> = {
  Home: 'HomeTab',
  SheetDetail: 'HomeTab',
  Notifications: 'HomeTab',
  StockIn: 'HomeTab',
  StockOut: 'HomeTab',
  Sku: 'HomeTab',
  RackDetail: 'HomeTab',
  MoveDetail: 'HomeTab',

  Sheets: 'SheetsTab',

  Inbox: 'InboxTab',

  Stock: 'StockTab',
  CreateRack: 'StockTab',
  EditRack: 'StockTab',
  CreateSku: 'StockTab',
  RackQr: 'StockTab',
  FindScan: 'StockTab',

  More: 'MoreTab',
  Users: 'MoreTab',
  UserDetail: 'MoreTab',
  CreateUser: 'MoreTab',
  Settings: 'MoreTab',
  RackLabels: 'MoreTab',
  Gallery: 'MoreTab',
};

/** The tabs a given tab can also reach without crossing. */
export const TAB_STACKS: Record<TabName, readonly string[]> = {
  HomeTab: [
    'Home',
    'SheetDetail',
    'Notifications',
    'StockIn',
    'StockOut',
    'Sku',
    'RackDetail',
    'MoveDetail',
  ],
  SheetsTab: [
    'Sheets',
    'SheetDetail',
    'StockIn',
    'StockOut',
    'Notifications',
  ],
  InboxTab: ['Inbox', 'SheetDetail', 'Sku', 'RackDetail'],
  StockTab: [
    'Stock',
    'RackDetail',
    'Sku',
    'MoveDetail',
    'CreateRack',
    'EditRack',
    'CreateSku',
    'RackQr',
    'RackLabels',
    'FindScan',
    'StockIn',
    'StockOut',
  ],
  MoreTab: [
    'More',
    'Users',
    'UserDetail',
    'CreateUser',
    'Settings',
    'RackLabels',
    'Gallery',
  ],
};

/**
 * Flow screens: a single primary CTA, so the tab bar is hidden. Applied as
 * `options` on the Tab.Screen that hosts them, not on the stack screen.
 */
export const FLOW_ROUTES = [
  'StockIn',
  'StockOut',
  'CreateRack',
  'EditRack',
  'CreateSku',
  'CreateUser',
  'FindScan',
  'RackQr',
  'RackLabels',
] as const;

/**
 * The legacy union, kept because every screen is typed against it. Step 9
 * retires it once the screens take real per-stack props.
 */
export type RootStackParamList = {
  Login: undefined;
  Home: undefined;
  StockIn: {rack?: string; sheetId?: string};
  StockOut: {rack?: string; sku?: string; sheetId?: string};
  Sheets: {filter?: 'in' | 'out' | 'mine'} | undefined;
  SheetDetail: {id: string};
  PickerHome: undefined;
  PickerLine: {lineId: string};
  PickerProblem: {lineId?: string; counted?: number} | undefined;
  Inbox:
    | {issueId?: string; requestId?: string; tab?: 'problems' | 'requests' | 'desk'}
    | undefined;
  Notifications: undefined;
  RackQr: {code: string};
  RackLabels: undefined;
  Racks: undefined;
  RackDetail: {code: string};
  Find: {q?: string};
  FindScan: {fill?: 'CreateSku'};
  Catalog: undefined;
  Sku: {code: string};
  History: undefined;
  MoveDetail: {id: number};
  Settings: undefined;
  Users: undefined;
  UserDetail: {id: string};
  CreateRack: undefined;
  CreateUser: undefined;
  CreateSku: {barcode?: string; rack?: string; applyScan?: boolean; editCode?: string; mode?: 'request'};
  EditRack: {code: string};
  Gallery: undefined;
  More: undefined;
  Stock: {tab?: 'racks' | 'catalog' | 'find' | 'history'; q?: string} | undefined;
};
