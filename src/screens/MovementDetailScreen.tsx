import React from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveTypeLabel, useAppData} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'MoveDetail'>;

export const MovementDetailScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const m = app.movements.find(x => x.id === route.params.id);
  if (!m) return null;
  const typeLabel = m.type === 'adjust' ? 'Adjust' : moveTypeLabel(m.type);
  const reason =
    m.type === 'adjust' && m.note.startsWith('Adjust: ')
      ? m.note.slice('Adjust: '.length)
      : null;
  const sheetNumber =
    m.sheetNumber ||
    (m.sheetId ? (app.sheetById(m.sheetId)?.number ?? null) : null);
  const rows = [
    {k: 'Type', v: typeLabel},
    {k: 'Barcode', v: m.barcode},
    {k: 'Rack', v: m.rack},
    {k: 'Quantity', v: String(m.qty)},
    {k: 'Before', v: String(m.before)},
    {k: 'After', v: String(m.after)},
    {k: 'Mode', v: m.box ? 'Box' : 'Unit'},
    {k: 'Actor', v: m.actor},
    {k: 'Time', v: `${m.day} · ${m.time}`},
    ...(reason ? [{k: 'Reason', v: reason}] : []),
  ];

  return (
    <Screen title="Movement" sub="Immutable record" live onBack={() => navigation.goBack()}>
      <View style={styles.pad}>
        <View
          style={[
            styles.badge,
            {backgroundColor: m.type === 'out' ? color.accent : color.ink},
          ]}>
          <Text
            style={[
              styles.badgeTxt,
              {color: m.type === 'out' ? color.white : color.onInk},
            ]}>
            {typeLabel}
          </Text>
        </View>
        <Text style={styles.name}>{m.name}</Text>
        <View style={styles.rule} />
        {rows.map(r => (
          <View key={r.k} style={styles.row}>
            <Text style={styles.k}>{r.k}</Text>
            <Text style={styles.v}>{r.v}</Text>
          </View>
        ))}
        {m.sheetId && sheetNumber ? (
          <Pressable
            onPress={() =>
              navigation.navigate('SheetDetail', {id: m.sheetId as string})
            }
            style={({pressed}) => [
              styles.row,
              pressed && {backgroundColor: color.n200},
            ]}>
            <Text style={styles.k}>Sheet</Text>
            <Text style={styles.v}>{sheetNumber}</Text>
          </Pressable>
        ) : null}
        <Text style={styles.note}>
          Movements are append-only. No edit, no delete — corrections are written
          as a reversing row.
        </Text>
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  pad: {padding: 18},
  badge: {alignSelf: 'flex-start', paddingVertical: 5, paddingHorizontal: 10},
  badgeTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 1.2,
    color: color.white,
  },
  name: {
    fontFamily: font.extraBold,
    fontSize: 26,
    letterSpacing: -0.52,
    lineHeight: 27,
    color: color.ink,
    marginTop: 12,
  },
  rule: {height: 2, backgroundColor: color.divider, marginVertical: 16},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  k: {fontFamily: font.regular, fontSize: 13, color: color.n700},
  v: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.ink,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    flex: 1,
  },
  note: {
    marginTop: 18,
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
  },
});
