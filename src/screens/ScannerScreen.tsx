import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
  type Code,
  type CodeType,
} from 'react-native-vision-camera';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { InventoryItem, InventoryMode, Movement, RootStackParamList } from '../types';
import { ScanOverlay } from '../components/ScanOverlay';
import { CreateItemSheet } from '../components/CreateItemSheet';
import { vibrateError, vibrateLight, vibrateSuccess } from '../utils/haptics';
import {
  applyScan,
  commitCount,
  createItem,
  findItemByBarcode,
  undoMovement,
} from '../utils/inventoryStore';

type Props = NativeStackScreenProps<RootStackParamList, 'Scanner'>;

const INVENTORY_CODE_TYPES: CodeType[] = [
  'ean-13',
  'ean-8',
  'upc-a',
  'upc-e',
  'code-128',
  'code-39',
  'code-93',
  'itf',
  'codabar',
  'qr',
  'data-matrix',
  'pdf-417',
  'aztec',
];

const MODE_META: Record<
  InventoryMode,
  { title: string; hint: string; color: string; verb: string }
> = {
  in: {
    title: 'Receive',
    hint: 'Scan to add stock. Camera stays open.',
    color: '#22c55e',
    verb: 'IN',
  },
  out: {
    title: 'Issue',
    hint: 'Scan to remove stock. Camera stays open.',
    color: '#f97316',
    verb: 'OUT',
  },
  count: {
    title: 'Count',
    hint: 'Scan each unit. Commit when the shelf is done.',
    color: '#22d3ee',
    verb: 'COUNT',
  },
};

interface SessionLine {
  barcode: string;
  name: string;
  qty: number;
  onHand: number;
}

export const ScannerScreen: React.FC<Props> = ({ navigation, route }) => {
  const inventoryMode = route.params?.inventoryMode ?? 'in';
  const meta = MODE_META[inventoryMode];
  const isFocused = useIsFocused();
  const { hasPermission, requestPermission } = useCameraPermission();
  const permissionChecked = useRef(false);
  const lastScanRef = useRef<number>(0);
  const lastValueRef = useRef<string>('');
  const busyRef = useRef(false);
  const lastMovementIdRef = useRef<string | null>(null);

  const [permissionState, setPermissionState] = useState<
    'unknown' | 'granted' | 'denied'
  >('unknown');
  const [isTorchOn, setTorchOn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [packMode, setPackMode] = useState(false);
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null);
  const [lastLine, setLastLine] = useState<SessionLine | null>(null);
  const [sessionCount, setSessionCount] = useState(0);
  const [countTallies, setCountTallies] = useState<
    Record<string, { item: InventoryItem; counted: number }>
  >({});

  const device = useCameraDevice('back');

  useEffect(() => {
    if (hasPermission) {
      setPermissionState('granted');
      return;
    }
    if (permissionChecked.current) return;
    permissionChecked.current = true;
    requestPermission()
      .then((granted) => setPermissionState(granted ? 'granted' : 'denied'))
      .catch(() => setPermissionState('denied'));
  }, [hasPermission, requestPermission]);

  const sheetOpen = !!unknownBarcode;
  const isActive =
    isFocused && permissionState === 'granted' && !!device && !sheetOpen;

  const rememberLine = (item: InventoryItem, qty: number, onHand: number) => {
    setLastLine({ barcode: item.barcode, name: item.name, qty, onHand });
    setSessionCount((n) => n + 1);
  };

  const handleKnown = useCallback(
    async (item: InventoryItem) => {
      if (inventoryMode === 'count') {
        const add = packMode ? item.packQty : 1;
        setCountTallies((prev) => {
          const current = prev[item.id]?.counted ?? 0;
          return { ...prev, [item.id]: { item, counted: current + add } };
        });
        rememberLine(item, add, item.qtyOnHand);
        vibrateLight();
        return;
      }

      const movement: Movement = await applyScan({
        barcode: item.barcode,
        type: inventoryMode,
        packMode,
      });
      lastMovementIdRef.current = movement.id;
      rememberLine(item, movement.qty, movement.qtyAfter);
      vibrateSuccess();
    },
    [inventoryMode, packMode],
  );

  const handleCodeScanned = useCallback(
    async (codes: Code[]) => {
      if (busyRef.current || sheetOpen || !codes?.length) return;
      const now = Date.now();
      for (const code of codes) {
        const rawValue = (code.value || '').trim();
        if (!rawValue) continue;
        const isRepeat =
          rawValue === lastValueRef.current && now - lastScanRef.current < 900;
        if (isRepeat) continue;

        busyRef.current = true;
        lastScanRef.current = now;
        lastValueRef.current = rawValue;
        setErrorMessage(null);

        try {
          const item = await findItemByBarcode(rawValue);
          if (!item) {
            vibrateLight();
            setUnknownBarcode(rawValue);
            return;
          }
          await handleKnown(item);
        } catch (error: any) {
          vibrateError();
          setErrorMessage(error?.message || 'Scan failed');
        } finally {
          busyRef.current = false;
        }
        break;
      }
    },
    [handleKnown, sheetOpen],
  );

  const codeScanner = useCodeScanner({
    codeTypes: INVENTORY_CODE_TYPES,
    onCodeScanned: handleCodeScanned,
  });

  const createUnknown = async (input: {
    name: string;
    sku: string;
    packQty: number;
    location: string;
    imageUrl?: string;
  }) => {
    if (!unknownBarcode) return;
    const item = await createItem({
      ...input,
      barcode: unknownBarcode,
      openingQty: 0,
    });
    setUnknownBarcode(null);
    await handleKnown(item);
  };

  const undoLast = async () => {
    if (inventoryMode === 'count') {
      if (!lastLine) return;
      setCountTallies((prev) => {
        const match = Object.values(prev).find(
          (row) => row.item.barcode === lastLine.barcode,
        );
        if (!match) return prev;
        const nextCounted = match.counted - lastLine.qty;
        const copy = { ...prev };
        if (nextCounted <= 0) delete copy[match.item.id];
        else copy[match.item.id] = { ...match, counted: nextCounted };
        return copy;
      });
      setLastLine(null);
      setSessionCount((n) => Math.max(0, n - 1));
      return;
    }
    if (!lastMovementIdRef.current) return;
    try {
      await undoMovement(lastMovementIdRef.current);
      lastMovementIdRef.current = null;
      setLastLine(null);
      setSessionCount((n) => Math.max(0, n - 1));
      vibrateLight();
    } catch (error: any) {
      Alert.alert('Cannot undo', error?.message || 'Try again');
    }
  };

  const leave = () => navigation.goBack();

  const commitAndLeave = async () => {
    if (inventoryMode === 'count') {
      const rows = Object.values(countTallies).map((row) => ({
        itemId: row.item.id,
        counted: row.counted,
      }));
      if (rows.length) await commitCount(rows);
    }
    navigation.goBack();
  };

  const countedSummary = useMemo(
    () =>
      Object.values(countTallies)
        .map((row) => `${row.item.name}: ${row.counted}`)
        .slice(0, 3)
        .join('  ·  '),
    [countTallies],
  );

  if (permissionState === 'unknown') {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Camera access required</Text>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() =>
            requestPermission().then((granted) =>
              setPermissionState(granted ? 'granted' : 'denied'),
            )
          }
        >
          <Text style={styles.primaryBtnText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (permissionState === 'denied') {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Camera permission denied</Text>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() =>
            Platform.OS === 'ios'
              ? Linking.openURL('app-settings:')
              : Linking.openSettings()
          }
        >
          <Text style={styles.primaryBtnText}>Open Settings</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>No camera found</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isActive}
        torch={isTorchOn ? 'on' : 'off'}
        codeScanner={codeScanner}
        enableZoomGesture
        onError={(e: any) => setErrorMessage(e?.message ?? String(e))}
      />

      <ScanOverlay
        scanning={isActive}
        onCancel={leave}
        title={meta.title}
        hint={meta.hint}
        formats={`${meta.verb}${packMode ? ' · BOX' : ' · UNIT'}`}
      />

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      <View style={styles.panel}>
        {lastLine ? (
          <View style={styles.lastCard}>
            <Text style={[styles.lastVerb, { color: meta.color }]}>{meta.verb}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.lastName} numberOfLines={1}>
                {lastLine.name}
              </Text>
              <Text style={styles.lastMeta}>
                +{lastLine.qty} · on hand {lastLine.onHand}
              </Text>
            </View>
            <Text style={styles.session}>{sessionCount}</Text>
          </View>
        ) : (
          <Text style={styles.idle}>Point at a barcode. Do not leave this screen.</Text>
        )}
        {inventoryMode === 'count' && countedSummary ? (
          <Text style={styles.countHint}>{countedSummary}</Text>
        ) : null}

        <View style={styles.row}>
          <Chip
            active={packMode}
            label={packMode ? 'Box' : 'Unit'}
            onPress={() => setPackMode((v) => !v)}
          />
          {device.hasTorch ? (
            <Chip
              active={isTorchOn}
              label={isTorchOn ? 'Torch on' : 'Torch'}
              onPress={() => setTorchOn((v) => !v)}
            />
          ) : null}
          <Chip label="Undo" onPress={undoLast} />
          <Chip
            label={inventoryMode === 'count' ? 'Commit' : 'Done'}
            onPress={inventoryMode === 'count' ? commitAndLeave : leave}
            strong
          />
        </View>
      </View>

      <CreateItemSheet
        visible={sheetOpen}
        barcode={unknownBarcode || ''}
        onCancel={() => setUnknownBarcode(null)}
        onIgnore={() => setUnknownBarcode(null)}
        onCreate={createUnknown}
      />
    </View>
  );
};

const Chip = ({
  label,
  onPress,
  active,
  strong,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  strong?: boolean;
}) => (
  <TouchableOpacity
    onPress={onPress}
    style={[
      styles.chip,
      active && styles.chipActive,
      strong && styles.chipStrong,
    ]}
  >
    <Text
      style={[
        styles.chipText,
        active && styles.chipTextActive,
        strong && styles.chipTextStrong,
      ]}
    >
      {label}
    </Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#0b1020',
  },
  title: { color: '#fff', fontSize: 20, fontWeight: '700', marginBottom: 16 },
  primaryBtn: {
    backgroundColor: '#22d3ee',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
  },
  primaryBtnText: { color: '#0b1020', fontWeight: '700' },
  errorBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 118,
    backgroundColor: 'rgba(239,68,68,0.95)',
    padding: 12,
    borderRadius: 12,
  },
  errorText: { color: '#fff', fontWeight: '700' },
  panel: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 24,
    backgroundColor: 'rgba(11,16,32,0.92)',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.16)',
  },
  lastCard: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  lastVerb: { fontWeight: '800', fontSize: 12, width: 52 },
  lastName: { color: '#f8fafc', fontWeight: '800', fontSize: 15 },
  lastMeta: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  session: { color: '#22d3ee', fontSize: 22, fontWeight: '800' },
  idle: { color: '#94a3b8', fontSize: 13, marginBottom: 10 },
  countHint: { color: '#67e8f9', fontSize: 12, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  chipActive: {
    backgroundColor: 'rgba(34,211,238,0.2)',
    borderColor: '#22d3ee',
  },
  chipStrong: { backgroundColor: '#22d3ee', borderColor: '#22d3ee' },
  chipText: { color: '#e2e8f0', fontWeight: '700', fontSize: 12 },
  chipTextActive: { color: '#67e8f9' },
  chipTextStrong: { color: '#0b1020' },
});
