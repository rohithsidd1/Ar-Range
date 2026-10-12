import type {Lang} from '../../store/persist';
import type {
  AppNotification,
  BacklogItem,
  CatalogRequest,
  Movement,
  PickerStatus,
  Rack,
  RackRequest,
  Sheet,
  SheetIssue,
  Sku,
  StockMap,
  User,
} from '../../store/types';

export type {StockMap};
export type GodownSnapshot = {
  meId: string;
  lang: Lang;
  godownId: string;
  godownName: string;
  minVersion: string;
  configNotice: string;
  users: User[];
  racks: Rack[];
  skus: Sku[];
  skuRacks: Record<string, Rack[]>;
  rackOverrides: Record<string, Record<string, Rack[]>>;
  stock: StockMap;
  movements: Movement[];
  sheets: Sheet[];
  issues: SheetIssue[];
  requests: CatalogRequest[];
  notifications: AppNotification[];
  pickers: PickerStatus[];
  rackRequests: RackRequest[];
  backlog: BacklogItem[];
  audit: string;
};
export type SheetsSnapshot = {
  sheets: Sheet[];
  issues: SheetIssue[];
  requests: CatalogRequest[];
  notifications: AppNotification[];
  pickers: PickerStatus[];
  stock: StockMap;
  skuRacks: Record<string, Rack[]>;
  rackOverrides: Record<string, Record<string, Rack[]>>;
  backlog: BacklogItem[];
  rackRequests?: RackRequest[];
};
