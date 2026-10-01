export type RootStackParamList = {
  Login: undefined;
  Home: undefined;
  StockIn: {rack?: string; sheetId?: string};
  StockOut: {rack?: string; sku?: string; sheetId?: string};
  Sheets: {filter?: 'in' | 'out' | 'mine'} | undefined;
  SheetDetail: {id: string};
  PickerHome: undefined;
  PickerLine: {lineId: string};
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
  EditGodown: undefined;
  EditRack: {code: string};
  Gallery: undefined;
};
