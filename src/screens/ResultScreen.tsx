import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Clipboard,
  Share,
  Alert,
  Platform,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList, ParsedResult, ProductInfo } from '../types';
import { Badge } from '../components/Badge';
import { vibrateLight } from '../utils/haptics';
import { lookupProduct, productSearchLinks } from '../utils/productLookup';

type Props = NativeStackScreenProps<RootStackParamList, 'Result'>;

const looksLikeProductCode = (value: string) =>
  /^\d{8,14}$/.test(value) || /^\d{9}[\dX]$/i.test(value);

export const ResultScreen: React.FC<Props> = ({ navigation, route }) => {
  const { result, rawBarcode, scanParams } = route.params;
  const [product, setProduct] = useState<ProductInfo | null>(null);
  const [productStatus, setProductStatus] = useState<
    'idle' | 'loading' | 'found' | 'missing'
  >('idle');

  const typeLabel = useMemo(() => getTypeLabel(result.type), [result.type]);

  const copy = useCallback(async (text: string) => {
    try {
      await Clipboard.setString(text);
      vibrateLight();
      Alert.alert('Copied', 'Value copied to clipboard.');
    } catch (e) {
      Alert.alert('Error', 'Could not copy.');
    }
  }, []);

  const share = useCallback(async () => {
    try {
      const message = buildShareMessage(result, rawBarcode.rawValue);
      await Share.share({ message });
    } catch {
      // ignore
    }
  }, [result, rawBarcode.rawValue]);

  const primaryAction = useMemo(() => getPrimaryAction(result), [result]);

  useEffect(() => {
    const shouldLookup =
      result.type === 'product' ||
      result.type === 'isbn' ||
      looksLikeProductCode(result.rawValue);
    if (!shouldLookup) return;
    let active = true;
    setProductStatus('loading');
    lookupProduct(result.rawValue).then((info) => {
      if (!active) return;
      setProduct(info);
      setProductStatus(info?.name || info?.brand ? 'found' : 'missing');
    });
    return () => {
      active = false;
    };
  }, [result.rawValue, result.type]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.popToTop()}>
          <Text style={styles.backText}>← Home</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scan Result</Text>
        <View style={{ width: 76 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <Badge type={typeLabel.toLowerCase()}>{typeLabel}</Badge>
            <Badge type={isQr(rawBarcode.format) ? 'qr' : 'barcode'}>
              {rawBarcode.format}
            </Badge>
          </View>

          <Text style={styles.primary}>
            {product?.name || getPrimaryTitle(result)}
          </Text>

          {getPrimarySubtitle(result) ? (
            <Text style={styles.secondary} selectable>
              {getPrimarySubtitle(result)}
            </Text>
          ) : null}

          {renderDetailRows(result)}

          {productStatus !== 'idle' ? (
            <View style={styles.productBlock}>
              <Text style={styles.rawLabel}>Product data</Text>
              {productStatus === 'loading' ? (
                <View style={styles.productLoading}>
                  <ActivityIndicator color="#22d3ee" />
                  <Text style={styles.productHint}>Looking up this code…</Text>
                </View>
              ) : null}
              {productStatus === 'missing' ? (
                <Text style={styles.productHint}>
                  No public catalog has a full listing for this barcode yet.
                  Use the search chips below — they work for any product worldwide.
                </Text>
              ) : null}
              {product ? (
                <View>
                  {product.imageUrl ? (
                    <Image
                      source={{ uri: product.imageUrl }}
                      style={styles.productImage}
                      resizeMode="contain"
                    />
                  ) : null}
                  {product.name && product.name !== getPrimaryTitle(result) ? (
                    <Text style={styles.productName}>{product.name}</Text>
                  ) : null}
                  {product.description ? (
                    <Text style={styles.productHint}>{product.description}</Text>
                  ) : null}
                  {renderProductRows(product)}
                  {product.source ? (
                    <Text style={styles.productSource}>
                      Source: {product.source}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              <View style={styles.linkRow}>
                {productSearchLinks(result.rawValue).map((link) => (
                  <TouchableOpacity
                    key={link.label}
                    style={styles.linkChip}
                    onPress={() => openURL(link.url)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.linkChipText}>{link.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.rawBlock}>
            <Text style={styles.rawLabel}>Raw value</Text>
            <TouchableOpacity
              onPress={() => copy(rawBarcode.rawValue)}
              activeOpacity={0.7}
              style={styles.rawValueWrap}
            >
              <Text style={styles.rawValue} selectable>
                {rawBarcode.rawValue}
              </Text>
              <Text style={styles.copyHint}>Tap to copy</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.metaRow}>
            <MetaItem label="Scanned at" value={formatTime(rawBarcode.scannedAt)} />
            <MetaItem label="Type" value={rawBarcode.valueType ?? '—'} />
          </View>
        </View>

        <View style={styles.actions}>
          {primaryAction ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={primaryAction.onPress}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>{primaryAction.label}</Text>
            </TouchableOpacity>
          ) : null}
          <View style={styles.row}>
            <ActionButton
              icon="📋"
              label="Copy"
              onPress={() => copy(rawBarcode.rawValue)}
            />
            <ActionButton
              icon="🔁"
              label="Scan Again"
              onPress={() =>
                navigation.replace('Scanner', scanParams ?? { inventoryMode: 'in' })
              }
            />
            <ActionButton icon="🗂" label="Share" onPress={share} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

interface MetaItemProps {
  label: string;
  value: string;
}

const MetaItem: React.FC<MetaItemProps> = ({ label, value }) => (
  <View style={{ flex: 1 }}>
    <Text style={styles.metaLabel}>{label}</Text>
    <Text style={styles.metaValue} numberOfLines={1}>
      {value}
    </Text>
  </View>
);

interface ActionButtonProps {
  icon: string;
  label: string;
  onPress: () => void;
}

const ActionButton: React.FC<ActionButtonProps> = ({ icon, label, onPress }) => (
  <TouchableOpacity
    style={styles.actionBtn}
    onPress={onPress}
    activeOpacity={0.8}
  >
    <Text style={styles.actionIcon}>{icon}</Text>
    <Text style={styles.actionLabel}>{label}</Text>
  </TouchableOpacity>
);

const isQr = (format: string) =>
  /qr|qrcode|qr[_-]?code/i.test(format || '');

const getTypeLabel = (type: string) => {
  const map: Record<string, string> = {
    url: 'URL',
    wifi: 'Wi‑Fi',
    email: 'Email',
    sms: 'SMS',
    geo: 'Location',
    phone: 'Phone',
    'contact-info': 'Contact',
    'calendar-event': 'Event',
    'drivers-license': 'Driver License',
    product: 'Product Code',
    isbn: 'ISBN',
    vin: 'VIN',
    text: 'Text',
    unknown: 'Unknown',
  };
  return map[type] || 'Text';
};

const formatTime = (t: number) => {
  try {
    return new Date(t).toLocaleString();
  } catch {
    return '—';
  }
};

const buildShareMessage = (result: ParsedResult, raw: string) => {
  const head = `[AR Range Scan — ${getTypeLabel(result.type)}]`;
  switch (result.type) {
    case 'wifi':
      return `${head}\nSSID: ${result.wifi?.ssid ?? ''}\nPassword: ${result.wifi?.password ?? ''}\n\nRaw: ${raw}`;
    case 'email':
      return `${head}\nTo: ${result.email?.to ?? ''}\nSubject: ${result.email?.subject ?? ''}\n\n${result.email?.body ?? ''}`;
    case 'sms':
      return `${head}\nPhone: ${result.sms?.phone ?? ''}\nMessage: ${result.sms?.message ?? ''}`;
    case 'contact-info':
      const c = result.contact;
      return [
        head,
        c?.name ? `Name: ${c.name}` : '',
        c?.company ? `Company: ${c.company}` : '',
        c?.phones?.length ? `Phones: ${c.phones.join(', ')}` : '',
        c?.emails?.length ? `Emails: ${c.emails.join(', ')}` : '',
        `Raw:\n${raw}`,
      ]
        .filter(Boolean)
        .join('\n');
    default:
      return `${head}\n${raw}`;
  }
};

const getPrimaryTitle = (result: ParsedResult) => {
  switch (result.type) {
    case 'url':
      return result.url?.url ?? result.rawValue;
    case 'wifi':
      return `Join ${result.wifi?.ssid || 'Wi‑Fi network'}`;
    case 'email':
      return result.email?.to || result.rawValue;
    case 'sms':
    case 'phone':
      return result.sms?.phone || result.text || result.rawValue;
    case 'geo':
      return `Open location (${result.geo?.latitude ?? '?'}, ${result.geo?.longitude ?? '?'})`;
    case 'contact-info':
      return result.contact?.name || 'New contact';
    case 'calendar-event':
      return result.calendar?.summary || 'Calendar event';
    case 'drivers-license':
      return (
        [result.driverLicense?.firstName, result.driverLicense?.lastName]
          .filter(Boolean)
          .join(' ') || 'Driver License'
      );
    case 'product':
    case 'isbn':
    case 'vin':
      return result.text || result.rawValue;
    case 'text':
    case 'unknown':
    default:
      return result.text || result.rawValue;
  }
};

const getPrimarySubtitle = (result: ParsedResult): string | null => {
  switch (result.type) {
    case 'wifi':
      return `Encryption: ${result.wifi?.encryption || '—'}`;
    case 'email':
      return result.email?.subject || null;
    case 'calendar-event': {
      const c = result.calendar || {};
      return [c.start, c.end].filter(Boolean).join(' → ') || null;
    }
    default:
      return null;
  }
};

interface Row {
  label: string;
  value?: string | string[];
}

const getDetailRows = (result: ParsedResult): Row[] => {
  const rows: Row[] = [];
  switch (result.type) {
    case 'wifi': {
      const w = result.wifi || {};
      rows.push({ label: 'SSID', value: w.ssid || '—' });
      rows.push({
        label: 'Password',
        value: w.password ? `••••${w.password.slice(-2)}` : 'None',
      });
      rows.push({ label: 'Encryption', value: w.encryption || '—' });
      break;
    }
    case 'contact-info': {
      const c = result.contact || {};
      if (c.name) rows.push({ label: 'Name', value: c.name });
      if (c.company) rows.push({ label: 'Company', value: c.company });
      if (c.title) rows.push({ label: 'Title', value: c.title });
      if (c.phones?.length) rows.push({ label: 'Phone', value: c.phones.join(', ') });
      if (c.emails?.length) rows.push({ label: 'Email', value: c.emails.join(', ') });
      if (c.addresses?.length) rows.push({ label: 'Address', value: c.addresses.join(', ') });
      if (c.urls?.length) rows.push({ label: 'Website', value: c.urls.join(', ') });
      if (c.note) rows.push({ label: 'Note', value: c.note });
      break;
    }
    case 'email': {
      const e = result.email || {};
      if (e.to) rows.push({ label: 'To', value: e.to });
      if (e.subject) rows.push({ label: 'Subject', value: e.subject });
      if (e.body) rows.push({ label: 'Body', value: e.body });
      break;
    }
    case 'sms': {
      const s = result.sms || {};
      if (s.phone) rows.push({ label: 'Phone', value: s.phone });
      if (s.message) rows.push({ label: 'Message', value: s.message });
      break;
    }
    case 'geo': {
      const g = result.geo || {};
      rows.push({ label: 'Latitude', value: String(g.latitude ?? '—') });
      rows.push({ label: 'Longitude', value: String(g.longitude ?? '—') });
      break;
    }
    case 'calendar-event': {
      const c = result.calendar || {};
      if (c.summary) rows.push({ label: 'Summary', value: c.summary });
      if (c.location) rows.push({ label: 'Location', value: c.location });
      if (c.start) rows.push({ label: 'Start', value: c.start });
      if (c.end) rows.push({ label: 'End', value: c.end });
      if (c.description) rows.push({ label: 'Description', value: c.description });
      break;
    }
    case 'drivers-license': {
      const d = result.driverLicense || {};
      if (d.firstName || d.lastName)
        rows.push({
          label: 'Full Name',
          value: [d.firstName, d.lastName].filter(Boolean).join(' '),
        });
      if (d.licenseNumber) rows.push({ label: 'License #', value: d.licenseNumber });
      if (d.birthDate) rows.push({ label: 'DOB', value: d.birthDate });
      if (d.expiryDate) rows.push({ label: 'Expires', value: d.expiryDate });
      if (d.address) rows.push({ label: 'Address', value: d.address });
      if (d.state || d.country)
        rows.push({
          label: 'Region',
          value: [d.state, d.country].filter(Boolean).join(', '),
        });
      break;
    }
    default:
      break;
  }
  return rows;
};

const openURL = (url: string) => {
  Linking.openURL(url).catch(() => {
    Alert.alert('Could not open', 'Unable to open the link.');
  });
};

const getPrimaryAction = (
  result: ParsedResult,
): { label: string; onPress: () => void } | null => {
  switch (result.type) {
    case 'url': {
      const u = result.url?.url;
      if (!u) return null;
      let normalized = u;
      if (!/^https?:\/\//i.test(normalized)) normalized = `https://${normalized}`;
      return { label: 'Open Link', onPress: () => openURL(normalized) };
    }
    case 'email': {
      const e = result.email || {};
      if (!e.to) return null;
      const params: string[] = [];
      if (e.subject) params.push(`subject=${encodeURIComponent(e.subject)}`);
      if (e.body) params.push(`body=${encodeURIComponent(e.body)}`);
      const url = `mailto:${e.to}${params.length ? `?${params.join('&')}` : ''}`;
      return { label: 'Compose Email', onPress: () => openURL(url) };
    }
    case 'sms': {
      const s = result.sms || {};
      const phone = s.phone || '';
      const body = s.message ? `:${encodeURIComponent(s.message)}` : '';
      return {
        label: 'Open Messages',
        onPress: () => openURL(`sms:${phone}${body}`),
      };
    }
    case 'phone': {
      const p = result.text || '';
      return { label: 'Call', onPress: () => openURL(`tel:${p}`) };
    }
    case 'geo': {
      const g = result.geo;
      if (g?.latitude == null || g?.longitude == null) return null;
      return {
        label: 'Open in Maps',
        onPress: () => {
          const query = `${g.latitude},${g.longitude}`;
          const url = Platform.select({
            ios: `maps:?q=${query}`,
            default: `geo:${query}?q=${query}`,
          });
          openURL(url);
        },
      };
    }
    case 'contact-info': {
      const c = result.contact || {};
      const phone = c.phones?.[0];
      if (!phone) {
        const email = c.emails?.[0];
        if (email) return { label: 'Send Email', onPress: () => openURL(`mailto:${email}`) };
        return null;
      }
      return { label: 'Call Contact', onPress: () => openURL(`tel:${phone}`) };
    }
    case 'product':
    case 'isbn': {
      const code = result.text || result.rawValue;
      if (!code) return null;
      return {
        label: 'Lookup Online',
        onPress: () => openURL(`https://www.google.com/search?q=${encodeURIComponent(code)}`),
      };
    }
    case 'vin': {
      const code = result.text || result.rawValue;
      if (!code) return null;
      return {
        label: 'Lookup VIN',
        onPress: () => openURL(`https://vpic.nhtsa.dot.gov/decoder/?q=${encodeURIComponent(code)}`),
      };
    }
    default:
      return null;
  }
};

const renderProductRows = (product: ProductInfo) => {
  const rows = [
    { label: 'Brand', value: product.brand },
    { label: 'Quantity', value: product.quantity },
    { label: 'Manufacturer', value: product.manufacturer },
    { label: 'Country', value: product.country },
    { label: 'Stores', value: product.stores },
    { label: 'Authors', value: product.authors },
    { label: 'Publisher', value: product.publisher },
    { label: 'Category', value: product.categories },
    { label: 'Nutri-Score', value: product.nutritionGrade?.toUpperCase() },
    { label: 'Ingredients', value: product.ingredients },
    { label: 'Barcode', value: product.barcode },
  ].filter((row) => !!row.value);
  if (!rows.length) return null;
  return (
    <View style={styles.details}>
      {rows.map((r) => (
        <View key={r.label} style={styles.detailRow}>
          <Text style={styles.detailLabel}>{r.label}</Text>
          <Text style={styles.detailValue} selectable>
            {r.value}
          </Text>
        </View>
      ))}
    </View>
  );
};

const renderDetailRows = (result: ParsedResult) => {
  const rows = getDetailRows(result);
  if (!rows.length) return null;
  return (
    <View style={styles.details}>
      {rows.map((r) => (
        <View key={r.label} style={styles.detailRow}>
          <Text style={styles.detailLabel}>{r.label}</Text>
          <Text style={styles.detailValue} numberOfLines={2} selectable>
            {(Array.isArray(r.value) ? r.value.join(', ') : r.value) ?? '—'}
          </Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1020' },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    paddingTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
  },
  backBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    minWidth: 76,
  },
  backText: {
    color: '#22d3ee',
    fontSize: 14,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#111a2e',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.12)',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  primary: {
    color: '#f8fafc',
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 28,
    marginBottom: 6,
  },
  secondary: {
    color: '#94a3b8',
    fontSize: 14,
    marginBottom: 16,
  },
  details: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(148,163,184,0.12)',
    marginTop: 8,
    paddingTop: 12,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148,163,184,0.06)',
  },
  detailLabel: {
    width: 96,
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
  },
  detailValue: {
    flex: 1,
    color: '#e2e8f0',
    fontSize: 14,
  },
  productBlock: {
    backgroundColor: 'rgba(15,23,42,0.6)',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(34,211,238,0.18)',
    marginBottom: 14,
  },
  productLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  productHint: {
    color: '#94a3b8',
    fontSize: 13,
    lineHeight: 18,
  },
  productImage: {
    width: '100%',
    height: 160,
    borderRadius: 12,
    backgroundColor: '#0b1020',
    marginBottom: 12,
  },
  productName: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  productSource: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 8,
  },
  linkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  linkChip: {
    backgroundColor: 'rgba(34,211,238,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34,211,238,0.28)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  linkChipText: {
    color: '#67e8f9',
    fontSize: 12,
    fontWeight: '700',
  },
  rawBlock: {
    backgroundColor: 'rgba(15,23,42,0.6)',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.1)',
  },
  rawLabel: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  rawValueWrap: {
    minHeight: 48,
  },
  rawValue: {
    color: '#e2e8f0',
    fontSize: 14,
    lineHeight: 20,
  },
  copyHint: {
    color: '#22d3ee',
    fontSize: 12,
    marginTop: 8,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148,163,184,0.08)',
    gap: 12,
  },
  metaLabel: {
    color: '#64748b',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 3,
  },
  metaValue: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '600',
  },
  actions: {
    gap: 12,
  },
  primaryBtn: {
    backgroundColor: '#22d3ee',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#0b1020',
    fontSize: 16,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#111a2e',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.14)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  actionLabel: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '700',
  },
});
