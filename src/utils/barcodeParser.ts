import {
  BarcodeResult,
  BarcodeValueType,
  ParsedResult,
  ParsedWifiData,
  ParsedContactData,
  ParsedEmailData,
  ParsedSmsData,
  ParsedGeoData,
  ParsedUrlData,
  ParsedCalendarData,
  ParsedDriverLicenseData,
} from '../types';

const VALUE_TYPE_MAP: Record<string, BarcodeValueType> = {
  TEXT: 'text',
  URL: 'url',
  URL_BOOKMARK: 'url',
  WIFI: 'wifi',
  SMS: 'sms',
  MMS: 'mms',
  EMAIL: 'email',
  GEO: 'geo',
  PHONE: 'phone',
  TEL: 'phone',
  CONTACT_INFO: 'contact-info',
  CALENDAR_EVENT: 'calendar-event',
  DRIVER_LICENSE: 'drivers-license',
  PRODUCT: 'product',
  ISBN: 'isbn',
  VIN: 'vin',
  UNKNOWN: 'unknown',
};

export const normalizeValueType = (raw: string | undefined): BarcodeValueType => {
  if (!raw) return 'unknown';
  return VALUE_TYPE_MAP[raw.toUpperCase()] ?? 'text';
};

const parseWifi = (raw: string): ParsedWifiData => {
  const match = raw.match(/^WIFI:T:(.*?);P:(.*?);S:(.*?);(?:H:(true|false);)?;;?/i);
  if (match) {
    return {
      encryption: match[1] || 'nopass',
      password: match[2],
      ssid: match[3],
    };
  }
  const ssidMatch = raw.match(/S:(.+?);/);
  const passMatch = raw.match(/P:(.+?);/);
  const encMatch = raw.match(/T:(.+?);/);
  return {
    ssid: ssidMatch?.[1],
    password: passMatch?.[1],
    encryption: encMatch?.[1] || 'nopass',
  };
};

const parseVCard = (raw: string): ParsedContactData => {
  const result: ParsedContactData = {
    phones: [],
    emails: [],
    addresses: [],
    urls: [],
  };

  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const [key, ...rest] = line.split(':');
    const value = rest.join(':');
    const k = key.split(';')[0].toUpperCase();

    if (k === 'FN' || k === 'N') {
      result.name = value || result.name;
    } else if (k === 'ORG') {
      result.company = value;
    } else if (k === 'TITLE') {
      result.title = value;
    } else if (k === 'TEL') {
      result.phones?.push(value);
    } else if (k === 'EMAIL') {
      result.emails?.push(value);
    } else if (k === 'ADR') {
      result.addresses?.push(value.replace(/;/g, ', '));
    } else if (k === 'URL') {
      result.urls?.push(value);
    } else if (k === 'NOTE') {
      result.note = value;
    }
  }

  return result;
};

const parseEmail = (raw: string): ParsedEmailData => {
  if (raw.toLowerCase().startsWith('mailto:')) {
    const body = raw.slice(7);
    const [to, query] = body.split('?');
    const result: ParsedEmailData = { to };
    if (query) {
      const params = new URLSearchParams(query);
      result.subject = params.get('subject') ?? undefined;
      result.body = params.get('body') ?? undefined;
    }
    return result;
  }
  return { to: raw };
};

const parseSms = (raw: string): ParsedSmsData => {
  const match = raw.match(/^(sms|smsto):([^?]+)?(?:\?body=)?(.*)?$/i);
  if (match) {
    return {
      phone: match[2],
      message: match[3] ? decodeURIComponent(match[3]) : undefined,
    };
  }
  return { phone: raw };
};

const parseGeo = (raw: string): ParsedGeoData => {
  const match = raw.match(/^geo:([-+]?\d+(?:\.\d+)?),([-+]?\d+(?:\.\d+)?)/);
  if (match) {
    return {
      latitude: parseFloat(match[1]),
      longitude: parseFloat(match[2]),
    };
  }
  return {};
};

const parseUrl = (raw: string): ParsedUrlData => {
  return { url: raw };
};

const parseCalendar = (raw: string): ParsedCalendarData => {
  const result: ParsedCalendarData = {};
  if (raw.startsWith('BEGIN:VEVENT')) {
    const lines = raw.split(/\r?\n/);
    for (const line of lines) {
      const [key, ...rest] = line.split(':');
      const value = rest.join(':');
      switch (key.toUpperCase()) {
        case 'SUMMARY':
          result.summary = value;
          break;
        case 'DESCRIPTION':
          result.description = value;
          break;
        case 'LOCATION':
          result.location = value;
          break;
        case 'DTSTART':
          result.start = value;
          break;
        case 'DTEND':
          result.end = value;
          break;
        case 'ORGANIZER':
          result.organizer = value;
          break;
      }
    }
  }
  return result;
};

const parseDriverLicense = (raw: string): ParsedDriverLicenseData => {
  const result: ParsedDriverLicenseData = {};
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    if (line.startsWith('DAA ')) result.firstName = line.slice(4).trim();
    else if (line.startsWith('DCS ')) result.lastName = line.slice(4).trim();
    else if (line.startsWith('DAQ ')) result.licenseNumber = line.slice(4).trim();
    else if (line.startsWith('DBB ')) result.birthDate = line.slice(4).trim();
    else if (line.startsWith('DBD ')) result.expiryDate = line.slice(4).trim();
    else if (line.startsWith('DAG ')) {
      result.address = (result.address ? result.address + ', ' : '') + line.slice(4).trim();
    } else if (line.startsWith('DAI ')) result.state = line.slice(4).trim();
    else if (line.startsWith('DCG ')) result.country = line.slice(4).trim();
    else if (line.startsWith('DBC ')) result.gender = line.slice(4).trim();
  }
  return result;
};

export const parseBarcode = (raw: string, valueType: BarcodeValueType, format: string): ParsedResult => {
  const base: ParsedResult = {
    type: valueType,
    rawValue: raw,
    format,
  };

  const lower = raw.trim();

  if (valueType === 'wifi' || /^WIFI:/i.test(lower)) {
    base.type = 'wifi';
    base.wifi = parseWifi(lower);
    return base;
  }

  if (valueType === 'contact-info' || /^BEGIN:VCARD/i.test(lower)) {
    base.type = 'contact-info';
    base.contact = parseVCard(lower);
    return base;
  }

  if (valueType === 'email' || /^mailto:/i.test(lower)) {
    base.type = 'email';
    base.email = parseEmail(lower);
    return base;
  }

  if (valueType === 'sms' || valueType === 'mms' || /^sms(to)?:/i.test(lower)) {
    base.type = valueType === 'mms' ? 'mms' : 'sms';
    base.sms = parseSms(lower);
    return base;
  }

  if (valueType === 'geo' || /^geo:/i.test(lower)) {
    base.type = 'geo';
    base.geo = parseGeo(lower);
    return base;
  }

  if (valueType === 'phone' || /^tel:/i.test(lower)) {
    base.type = 'phone';
    base.text = lower.replace(/^tel:/i, '');
    return base;
  }

  if (valueType === 'url' || /^https?:\/\//i.test(lower) || /^www\./i.test(lower)) {
    base.type = 'url';
    base.url = parseUrl(lower);
    return base;
  }

  if (valueType === 'calendar-event' || /^BEGIN:VEVENT/i.test(lower)) {
    base.type = 'calendar-event';
    base.calendar = parseCalendar(lower);
    return base;
  }

  if (valueType === 'drivers-license' || /^@\n?ANSI/i.test(lower) || raw.includes('ANSI ')) {
    base.type = 'drivers-license';
    base.driverLicense = parseDriverLicense(raw);
    return base;
  }

  const formatKey = (format || '').toLowerCase();
  const isProductFormat =
    formatKey.includes('ean') ||
    formatKey.includes('upc') ||
    formatKey.includes('itf') ||
    formatKey.includes('codabar');
  if (/^\d{8,14}$/.test(lower) && (isProductFormat || !formatKey.includes('qr'))) {
    if (isProductFormat || /^\d{12,13}$/.test(lower)) {
      base.type = 'product';
      base.text = lower;
      return base;
    }
  }

  if (/^97[89]\d{10}$/.test(lower) || /^\d{9}[\dX]$/.test(lower)) {
    base.type = 'isbn';
    base.text = lower;
    return base;
  }

  if (valueType === 'text' || valueType === 'unknown') {
    base.type = 'text';
    base.text = raw;
  } else {
    base.text = raw;
  }

  return base;
};

export const mapScannerToBarcodeResult = (
  scannerResult: { rawValue: string; format: string; valueType?: string; boundingBox?: any },
): BarcodeResult => {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    rawValue: scannerResult.rawValue,
    format: scannerResult.format,
    valueType: normalizeValueType(scannerResult.valueType),
    boundingBox: scannerResult.boundingBox
      ? {
          x: scannerResult.boundingBox.x ?? 0,
          y: scannerResult.boundingBox.y ?? 0,
          width: scannerResult.boundingBox.width ?? 0,
          height: scannerResult.boundingBox.height ?? 0,
        }
      : undefined,
    scannedAt: Date.now(),
  };
};
