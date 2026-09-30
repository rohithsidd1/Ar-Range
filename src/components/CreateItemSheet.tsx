import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { lookupProduct } from '../utils/productLookup';

interface Props {
  visible: boolean;
  barcode: string;
  onCancel: () => void;
  onIgnore: () => void;
  onCreate: (input: {
    name: string;
    sku: string;
    packQty: number;
    location: string;
    imageUrl?: string;
  }) => Promise<void>;
}

export const CreateItemSheet: React.FC<Props> = ({
  visible,
  barcode,
  onCancel,
  onIgnore,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [sku, setSku] = useState(barcode);
  const [packQty, setPackQty] = useState('1');
  const [location, setLocation] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>();
  const [looking, setLooking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName('');
    setSku(barcode);
    setPackQty('1');
    setLocation('');
    setImageUrl(undefined);
    setHint(null);
    setSaving(false);
  }, [visible, barcode]);

  const fillFromWeb = async () => {
    setLooking(true);
    setHint(null);
    try {
      const info = await lookupProduct(barcode);
      if (info?.name) {
        setName(info.name);
        if (info.imageUrl) setImageUrl(info.imageUrl);
        setHint(`Filled from ${info.source || 'catalog'}. This is not stock.`);
      } else {
        setHint('No catalog name found. Type the name yourself.');
      }
    } catch {
      setHint('Lookup failed. Type the name yourself.');
    } finally {
      setLooking(false);
    }
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onCreate({
        name: name.trim() || barcode,
        sku: sku.trim() || barcode,
        packQty: Math.max(1, parseInt(packQty, 10) || 1),
        location: location.trim(),
        imageUrl,
      });
    } catch (error: any) {
      setHint(error?.message || 'Could not create item');
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <Text style={styles.kicker}>Unknown barcode</Text>
          <Text style={styles.barcode}>{barcode}</Text>
          <Text style={styles.copy}>
            This code is not in your inventory. Create it, or ignore this scan.
          </Text>

          <Field label="Name" value={name} onChangeText={setName} placeholder="Item name" />
          <Field label="SKU" value={sku} onChangeText={setSku} placeholder="SKU" />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field
                label="Pack qty"
                value={packQty}
                onChangeText={setPackQty}
                placeholder="1"
                keyboardType="number-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="Location"
                value={location}
                onChangeText={setLocation}
                placeholder="Aisle / bin"
              />
            </View>
          </View>

          {hint ? <Text style={styles.hint}>{hint}</Text> : null}

          <TouchableOpacity style={styles.lookup} onPress={fillFromWeb} disabled={looking}>
            {looking ? (
              <ActivityIndicator color="#67e8f9" />
            ) : (
              <Text style={styles.lookupText}>Optional: fill name from web</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.primary} onPress={save} disabled={saving}>
            <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Create item'}</Text>
          </TouchableOpacity>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.ghost} onPress={onIgnore}>
              <Text style={styles.ghostText}>Ignore</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.ghost} onPress={onCancel}>
              <Text style={styles.ghostText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const Field = ({
  label,
  ...props
}: {
  label: string;
} & React.ComponentProps<typeof TextInput>) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      placeholderTextColor="#64748b"
      style={styles.input}
      autoCapitalize="none"
      {...props}
    />
  </View>
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(2,6,23,0.72)',
  },
  sheet: {
    backgroundColor: '#111a2e',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.16)',
  },
  kicker: {
    color: '#fbbf24',
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  barcode: {
    color: '#f8fafc',
    fontSize: 22,
    fontWeight: '800',
    marginTop: 6,
  },
  copy: {
    color: '#94a3b8',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 14,
  },
  field: { marginBottom: 10 },
  label: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: '#0b1020',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.16)',
    borderRadius: 12,
    color: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  row: { flexDirection: 'row', gap: 10 },
  hint: { color: '#67e8f9', fontSize: 12, marginBottom: 8 },
  lookup: {
    alignItems: 'center',
    paddingVertical: 10,
    marginBottom: 8,
  },
  lookupText: { color: '#67e8f9', fontWeight: '700', fontSize: 13 },
  primary: {
    backgroundColor: '#22d3ee',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: { color: '#0b1020', fontWeight: '800', fontSize: 15 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  ghost: { paddingVertical: 12, paddingHorizontal: 8 },
  ghostText: { color: '#94a3b8', fontWeight: '700' },
});
