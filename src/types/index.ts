export type BarcodeValueType =
  | 'unknown'
  | 'text'
  | 'url'
  | 'wifi'
  | 'sms'
  | 'mms'
  | 'email'
  | 'geo'
  | 'phone'
  | 'contact-info'
  | 'calendar-event'
  | 'drivers-license'
  | 'product'
  | 'isbn'
  | 'vin';

export interface BarcodeResult {
  id: string;
  rawValue: string;
  format: string;
  valueType: BarcodeValueType;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  scannedAt: number;
}

export interface ParsedWifiData {
  ssid?: string;
  password?: string;
  encryption?: string;
}

export interface ParsedContactData {
  name?: string;
  company?: string;
  title?: string;
  phones?: string[];
  emails?: string[];
  addresses?: string[];
  urls?: string[];
  note?: string;
}

export interface ParsedEmailData {
  to?: string;
  subject?: string;
  body?: string;
}

export interface ParsedSmsData {
  phone?: string;
  message?: string;
}

export interface ParsedGeoData {
  latitude?: number;
  longitude?: number;
}

export interface ParsedUrlData {
  url: string;
  title?: string;
}

export interface ParsedCalendarData {
  summary?: string;
  description?: string;
  location?: string;
  start?: string;
  end?: string;
  organizer?: string;
}

export interface ParsedDriverLicenseData {
  firstName?: string;
  lastName?: string;
  licenseNumber?: string;
  birthDate?: string;
  expiryDate?: string;
  address?: string;
  state?: string;
  country?: string;
  gender?: string;
}

export interface ProductInfo {
  name?: string;
  brand?: string;
  quantity?: string;
  categories?: string;
  imageUrl?: string;
  ingredients?: string;
  nutritionGrade?: string;
  authors?: string;
  publisher?: string;
  description?: string;
  manufacturer?: string;
  country?: string;
  stores?: string;
  barcode?: string;
  source?: string;
  sources?: string[];
}

export interface ParsedResult {
  type: BarcodeValueType;
  rawValue: string;
  format: string;
  wifi?: ParsedWifiData;
  contact?: ParsedContactData;
  email?: ParsedEmailData;
  sms?: ParsedSmsData;
  geo?: ParsedGeoData;
  url?: ParsedUrlData;
  calendar?: ParsedCalendarData;
  driverLicense?: ParsedDriverLicenseData;
  text?: string;
}

export type ScanMode = 'any' | 'qr-only' | 'product' | 'data';

export type InventoryMode = 'in' | 'out' | 'count';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  barcode: string;
  qtyOnHand: number;
  packQty: number;
  location: string;
  imageUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Movement {
  id: string;
  itemId: string;
  itemName: string;
  barcode: string;
  type: InventoryMode | 'adjust';
  qty: number;
  qtyBefore: number;
  qtyAfter: number;
  packMode: boolean;
  actor: string;
  createdAt: number;
  note?: string;
}

export type ScannerParams = {
  inventoryMode: InventoryMode;
  format?: string;
  formats?: string[];
  mode?: ScanMode;
};

export type RootStackParamList = {
  Home: undefined;
  Scanner: ScannerParams;
  ItemDetail: { itemId: string };
  Ledger: undefined;
  Result: {
    result: ParsedResult;
    rawBarcode: BarcodeResult;
    scanParams?: ScannerParams;
  };
};
