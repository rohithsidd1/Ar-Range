import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, Kicker, Screen, SearchBar} from '../ui/primitives';
import {SkuPhoto} from '../ui/SkuPhoto';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Sku'>;

export const SkuDetailScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [q, setQ] = useState('');
  const sku = app.skuByCode(route.params.code);
  if (!sku) return null;
  const holders = app.racks
    .filter(r => {
      const cell = app.qty(r.code, sku.code);
      return cell.onHand > 0 || cell.incoming > 0;
    })
    .sort((a, b) => {
      const ca = app.qty(a.code, sku.code);
      const cb = app.qty(b.code, sku.code);
      return cb.onHand - ca.onHand || cb.incoming - ca.incoming;
    })
    .filter(r => hit(q, r.code, r.zone, r.note));
  const moves = app.movements
    .filter(m => m.barcode === sku.barcode)
    .filter(m => hit(q, m.rack, m.actor, moveTypeLabel(m.type), m.day, m.time))
    .slice(0, q ? 20 : 8);
  const identity = [
    {k: 'Name', v: sku.name},
    {k: 'Barcode', v: sku.barcode},
    {k: 'SKU', v: sku.code},
    {k: 'Pack', v: String(sku.pack)},
    {k: 'Total', v: String(app.totalOf(sku.code))},
  ];

  return (
    <Screen
      title={sku.name}
      sub={`${sku.code} · pack ${sku.pack}`}
      live
      onBack={() => navigation.goBack()}>
      <View style={styles.photoHead}>
        <SkuPhoto sku={sku} size={120} editable={app.can('edit_sku')} />
      </View>
      <View style={styles.id}>
        {identity.map(i => (
          <View key={i.k} style={styles.idRow}>
            <Text style={styles.k}>{i.k}</Text>
            <Text style={styles.v}>{i.v}</Text>
          </View>
        ))}
      </View>
      {app.can('edit_sku') ? (
        <Pressable
          onPress={() =>
            navigation.navigate('CreateSku', {editCode: sku.code})
          }
          style={styles.edit}>
          <Text style={styles.editTxt}>EDIT NAME / PACK</Text>
        </Pressable>
      ) : null}
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search rack or movement"
      />
      <Kicker pad>Where it lives</Kicker>
      {holders.map(r => {
        const cell = app.qty(r.code, sku.code);
        const parts: string[] = [];
        if (cell.available > 0 || cell.onHand > 0) {
          parts.push(`avail ${cell.available}`);
        }
        if (cell.reserved > 0) {
          parts.push(`res ${cell.reserved}`);
        }
        if (cell.incoming > 0) {
          parts.push(`in ${cell.incoming}`);
        }
        return (
          <View key={r.code} style={styles.live}>
            <View style={{flex: 1, minWidth: 0}}>
              <Text style={styles.rack}>{r.code}</Text>
              <Text style={styles.zone}>{r.zone}</Text>
              {parts.length > 0 ? (
                <Text style={styles.cellSub}>{parts.join(' · ')}</Text>
              ) : null}
            </View>
            <Text style={styles.qty}>{cell.onHand}</Text>
            {app.can('create_sheet') ? (
              <Pressable
                onPress={() => {
                  navigation.navigate('StockOut', {sku: sku.code, rack: r.code});
                }}
                style={styles.out}>
                <Text style={styles.outTxt}>OUT</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
      {holders.length === 0 ? (
        <EmptyWarn
          text={
            q
              ? 'No racks match.'
              : 'In the catalog, but not on any rack.'
          }
        />
      ) : null}
      <Kicker pad>Recent movements</Kicker>
      {moves.length === 0 ? (
        <Text style={styles.empty}>Nothing moved yet.</Text>
      ) : null}
      {moves.map(m => (
        <Pressable
          key={m.id}
          onPress={() => navigation.navigate('MoveDetail', {id: m.id})}
          style={({pressed}) => [
            styles.move,
            pressed && {backgroundColor: color.n200},
          ]}>
          <Text
            style={[
              styles.kind,
              {color: m.type === 'out' ? color.accent : color.ink},
            ]}>
            {moveTypeLabel(m.type)}
          </Text>
          <Text style={styles.moveRack}>{m.rack}</Text>
          <Text style={styles.moveMeta}>
            {moveQtyLabel(m)} · {m.time}
          </Text>
        </Pressable>
      ))}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  photoHead: {
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  id: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  idRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 6,
  },
  k: {fontFamily: font.regular, fontSize: 13, color: color.n700},
  v: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  edit: {
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  editTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: color.ink,
  },
  live: {
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    paddingVertical: 12,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rack: {fontFamily: font.extraBold, fontSize: 18, color: color.ink},
  zone: {fontFamily: font.regular, fontSize: 12, color: color.n700},
  cellSub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums'],
  },
  qty: {
    fontFamily: font.extraBold,
    fontSize: 18,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  out: {
    borderWidth: 1,
    borderColor: color.divider,
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  outTxt: {fontFamily: font.extraBold, fontSize: 11, color: color.ink},
  move: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  kind: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.88,
    width: 34,
  },
  moveRack: {flex: 1, fontFamily: font.regular, fontSize: 13, color: color.ink},
  moveMeta: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    fontVariant: ['tabular-nums'],
  },
  empty: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
