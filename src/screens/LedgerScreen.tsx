import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { Movement, RootStackParamList } from '../types';
import { listMovements } from '../utils/inventoryStore';
import { formatShort, movementColor } from './HomeScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Ledger'>;

export const LedgerScreen: React.FC<Props> = ({ navigation }) => {
  const [rows, setRows] = useState<Movement[]>([]);

  const load = useCallback(async () => {
    setRows(await listMovements(500));
  }, []);

  useEffect(() => {
    return navigation.addListener('focus', load);
  }, [navigation, load]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.link}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Ledger</Text>
        <View style={{ width: 48 }} />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No movements yet. Scan to start the log.</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => navigation.navigate('ItemDetail', { itemId: item.itemId })}
          >
            <Text style={[styles.type, { color: movementColor(item.type) }]}>
              {item.type.toUpperCase()}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.itemName}</Text>
              <Text style={styles.meta}>
                {item.barcode} · {item.qtyBefore} → {item.qtyAfter}
                {item.packMode ? ' · box' : ''}
              </Text>
              <Text style={styles.meta}>
                {item.actor} · {new Date(item.createdAt).toLocaleString()}
                {item.note ? ` · ${item.note}` : ''}
              </Text>
            </View>
            <Text style={styles.time}>{formatShort(item.createdAt)}</Text>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1020' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  title: { color: '#f8fafc', fontWeight: '800', fontSize: 16 },
  link: { color: '#22d3ee', fontWeight: '700' },
  list: { padding: 16, paddingBottom: 40 },
  row: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#111a2e',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.1)',
  },
  type: { fontWeight: '800', fontSize: 11, width: 56, marginTop: 2 },
  name: { color: '#f8fafc', fontWeight: '700' },
  meta: { color: '#64748b', fontSize: 11, marginTop: 2 },
  time: { color: '#64748b', fontSize: 11 },
  empty: { color: '#94a3b8', textAlign: 'center', marginTop: 40 },
});
