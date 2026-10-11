import type {NavigatorScreenParams} from '@react-navigation/native';

/**
 * NAVIGATION TYPES — tabs inside one root stack.
 *
 * Round 4 killed "stack per tab": five native stacks meant five copies of
 * every shared screen, so opening a detail from any tab pushed onto the
 * wrong stack, back landed on Home, and flows felt random. Now the staff
 * shell is ONE native stack. Its first screen is `Tabs`, the bottom-tab
 * navigator holding ONLY the five roots; every other screen is registered
 * once at the root and slides in above the tabs (which is also why the bar
 * needs no hiding logic any more — a root screen covers it by structure).
 *
 * `RootStackParamList` stays the union of every screen name, because the
 * screens themselves are typed against it and `useGo` derives its call
 * shapes from it. `StaffRootParamList` is what the root navigator is
 * actually built from; `TabParamList` is what `Tabs` holds.
 */

export const TAB_ORDER = ['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab'] as const;
export type TabName = (typeof TAB_ORDER)[number];

export type TabParamList = {
  HomeTab: undefined;
  SheetsTab: {filter?: 'in' | 'out' | 'mine'} | undefined;
  InboxTab:
    | {
        issueId?: string;
        requestId?: string;
        rackRequestId?: string;
        tab?: 'problems' | 'requests' | 'desk' | 'racks';
      }
    | undefined;
  StockTab: {tab?: 'racks' | 'catalog' | 'find' | 'history' | 'backlog'; q?: string} | undefined;
  MoreTab: undefined;
};

/** The tab root a root-screen name belongs to when a call must switch tabs. */
export const TAB_ROOT: Record<string, TabName> = {
  Home: 'HomeTab',
  Sheets: 'SheetsTab',
  Inbox: 'InboxTab',
  Stock: 'StockTab',
  More: 'MoreTab',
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

/**
 * The staff root stack, in mount order: the tabs first, then every detail,
 * flow and admin screen exactly once. A detail opened from any tab pushes
 * here, so back always returns to the tab that opened it and each tab's own
 * state is untouched.
 */
export type StaffRootParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  SheetDetail: {id: string};
  Notifications: undefined;
  StockIn: {rack?: string; sheetId?: string; backlogIds?: string[]};
  StockOut: {rack?: string; sku?: string; sheetId?: string};
  Sku: {code: string};
  RackDetail: {code: string};
  MoveDetail: {id: number};
  Users: undefined;
  UserDetail: {id: string};
  CreateUser: undefined;
  Settings: undefined;
  RackLabels: undefined;
  CreateRack: undefined;
  EditRack: {code: string};
  CreateSku: {barcode?: string; rack?: string; applyScan?: boolean; editCode?: string; mode?: 'request'};
  RackQr: {code: string};
  FindScan: {fill?: 'CreateSku'};
  Gallery: undefined;
  Backlog: undefined;
};

/**
 * Every screen name, kept because every screen is typed against it and
 * `useGo` derives its call shapes from it. Tab roots resolve through
 * `TAB_ROOT`; everything else navigates by name at the root.
 */
export type RootStackParamList = {
  Login: undefined;
  Tabs: NavigatorScreenParams<TabParamList>;
  Home: undefined;
  StockIn: {rack?: string; sheetId?: string; backlogIds?: string[]};
  StockOut: {rack?: string; sku?: string; sheetId?: string};
  Sheets: {filter?: 'in' | 'out' | 'mine'} | undefined;
  SheetDetail: {id: string};
  PickerHome: undefined;
  PickerLine: {lineId: string};
  PickerProblem: {lineId?: string; counted?: number} | undefined;
  Inbox:
    | {
        issueId?: string;
        requestId?: string;
        rackRequestId?: string;
        tab?: 'problems' | 'requests' | 'desk' | 'racks';
      }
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
  Backlog: undefined;
  Stock: {tab?: 'racks' | 'catalog' | 'find' | 'history' | 'backlog'; q?: string} | undefined;
};
