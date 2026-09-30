import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { InventoryItem, Movement, RootStackParamList } from '../types';
import { getItem, listMovements, updateItem } from '../utils/inventoryStore';
import { formatShort, movementColor } from './HomeScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'ItemDetail'>;

export const ItemDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { itemId } = route.params;
  const [item, setItem] = useState<InventoryItem | null>(null);
  const [logs, setLogs] = useState<Movement[]>([]);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [location, setLocation] = useState('');
  const [packQty, setPackQty] = useState('1');

  const load = useCallback(async () => {
    const next = await getItem(itemId);
    setItem(next);
    if (next) {
      setName(next.name);
      setSku(next.sku);
      setLocation(next.location);
      setPackQty(String(next.packQty));
    }
    const all = await listMovements(400);
    setLogs(all.filter((row) => row.itemId === itemId));
  }, [itemId]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    try {
      const next = await updateItem(itemId, {
        name,
        sku,
        location,
        packQty: parseInt(packQty, 10) || 1,
      });
      setItem(next);
      Alert.alert('Saved', 'Item details updated. Stock was not changed.');
    } catch (error: any) {
      Alert.alert('Could not save', error?.message || 'Try again');
    }
  };

  if (!item) {
    return (
      <SafeAreaView style={styles.root}>
        <Text style={styles.missing}>Item not found.</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.link}>Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.link}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Item</Text>
        <TouchableOpacity onPress={save}>
          <Text style={styles.link}>Save</Text>
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.qty}>{item.qtyOnHand}</Text>
        <Text style={styles.qtyLabel}>on hand</Text>
        <Text style={styles.barcode}>{item.barcode}</Text>

        <Label>Name</Label>
        <TextInput style={styles.input} value={name} onChangeText={setName} />
        <Label>SKU</Label>
        <TextInput style={styles.input} value={sku} onChangeText={setSku} />
        <Label>Location</Label>
        <TextInput style={styles.input} value={location} onChangeText={setLocation} />
        <Label>Pack qty (box size)</Label>
        <TextInput
          style={styles.input}
          value={packQty}
          onChangeText={setPackQty}
          keyboardType="number-pad"
        />

        <Text style={styles.section}>Ledger for this item</Text>
        {logs.map((row) => (
          <View key={row.id} style={styles.log}>
            <Text style={[styles.logType, { color: movementColor(row.type) }]}>
              {row.type.toUpperCase()}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.logLine}>
                {row.qtyBefore} → {row.qtyAfter}
                {row.packMode ? ' · box' : ''}
              </Text>
              <Text style={styles.logMeta}>
                {row.actor} · {formatShort(row.createdAt)}
                {row.note ? ` · ${row.note}` : ''}
              </Text>
            </View>
          </View>
        ))}
        {!logs.length ? <Text style={styles.empty}>No movements yet.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const Label = ({ children }: { children: string }) => (
  <Text style={styles.label}>{children}</Text>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1020' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerTitle: { color: '#f8fafc', fontWeight: '700' },
  link: { color: '#22d3ee', fontWeight: '700' },
  body: { padding: 20, paddingBottom: 40 },
  qty: { color: '#22d3ee', fontSize: 48, fontWeight: '800' },
  qtyLabel: { color: '#64748b', marginBottom: 8 },
  barcode: { color: '#94a3b8', marginBottom: 18, fontWeight: '600' },
  label: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#111a2e',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.12)',
    color: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  section: { color: '#e2e8f0', fontWeight: '700', marginTop: 12, marginBottom: 10 },
  log: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#111a2e',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  logType: { fontWeight: '800', fontSize: 11, width: 56 },
  logLine: { color: '#e2e8f0', fontWeight: '700' },
  logMeta: { color: '#64748b', fontSize: 11, marginTop: 2 },
  empty: { color: '#64748b' },
  missing: { color: '#f8fafc', textAlign: 'center', marginTop: 40 },
});
