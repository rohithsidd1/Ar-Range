import React, {useRef, useState} from 'react';
import {Alert, Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData, useAppUi} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Kicker, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'RackDetail'>;

const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'] as const;

export const RackDetailScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const rack = app.racks.find(r => r.code === route.params.code);
  const code = route.params.code;
  const [q, setQ] = useState('');
  const contents = Object.entries(app.stock[code] || {})
    .filter(([, cell]) => (cell?.onHand || 0) > 0)
    .map(([skuCode, cell]) => {
      const sku = app.skuByCode(skuCode);
      return {
        code: skuCode,
        name: sku?.name || skuCode,
        barcode: sku?.barcode || '',
        qty: cell?.onHand || 0,
        avail: cell?.available || 0,
        res: cell?.reserved || 0,
      };
    })
    .filter(c => hit(q, c.name, c.barcode, c.code));
  const moves = app.movements
    .filter(m => m.rack === code)
    .filter(m => hit(q, m.name, m.barcode, m.actor, moveTypeLabel(m.type)))
    .slice(0, q ? 20 : 5);
  const fillLabel = rack ? FILL_LABELS[rack.fillLevel] : 'Empty';
  const sub = `${rack?.zone || 'No zone'}${rack?.note ? ` · ${rack.note}` : ''} · Fill: ${fillLabel}`;
  const reserved = Object.values(app.stock[code] || {}).reduce(
    (n, cell) => n + (cell?.reserved || 0),
    0,
  );
  const incoming = Object.values(app.stock[code] || {}).reduce(
    (n, cell) => n + (cell?.incoming || 0),
    0,
  );

  const goIn = () => {
    navigation.navigate('StockIn', {rack: code});
  };
  const goOut = () => {
    navigation.navigate('StockOut', {rack: code});
  };

  const fillBusy = useRef(false);

  const openFillSheet = () => {
    if (!rack || fillBusy.current) return;
    ui.setActionSheet({
      title: `Set fill · ${code}`,
      body: `Now: ${fillLabel}. Eyes, not numbers.`,
      actions: FILL_LABELS.map((label, level) => ({
        label: `${level} · ${label}`,
        kind: level === rack.fillLevel ? 'accent' : 'plain',
        onPress: () => {
          if (fillBusy.current) return;
          ui.setActionSheet(null);
          fillBusy.current = true;
          void (async () => {
            const err = await app.setRackFill({rack: rack.id, level});
            fillBusy.current = false;
            app.say(err || `Fill set to ${label}.`);
          })();
        },
      })),
    });
  };

  return (
    <Screen title={code} sub={sub} live onBack={() => navigation.goBack()}>
      <View style={styles.stats}>
        <View style={[styles.stat, styles.statRule]}>
          <Text style={styles.num}>{app.rackUnits(code)}</Text>
          <Text style={styles.statLabel}>Units</Text>
        </View>
        <View style={[styles.stat, styles.statRule]}>
          <Text style={styles.num}>{app.rackSkus(code)}</Text>
          <Text style={styles.statLabel}>SKUs</Text>
        </View>
        <View style={[styles.stat, styles.statRule]}>
          <Text style={styles.num}>{reserved}</Text>
          <Text style={styles.statLabel}>Reserved</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.num}>{incoming}</Text>
          <Text style={styles.statLabel}>Incoming</Text>
        </View>
      </View>
      <View style={styles.actions}>
        {app.can('create_sheet') ? (
          <Pressable onPress={goIn} style={[styles.act, styles.actIn]}>
            <Text style={styles.actInText}>STOCK IN HERE</Text>
          </Pressable>
        ) : null}
        {app.can('create_sheet') ? (
          <Pressable onPress={goOut} style={[styles.act, styles.actOut]}>
            <Text style={styles.actOutText}>STOCK OUT FROM HERE</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.metaActs}>
        {app.can('edit_rack') ? (
          <Pressable onPress={openFillSheet} style={styles.metaBtn}>
            <Text style={styles.metaTxt}>SET FILL</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => navigation.navigate('RackQr', {code})}
          style={styles.metaBtn}>
          <Text style={styles.metaTxt}>QR LABEL</Text>
        </Pressable>
      </View>
      {app.can('edit_rack') || app.can('archive_rack') ? (
        <View style={styles.metaActs}>
          {app.can('edit_rack') ? (
            <Pressable
              onPress={() => navigation.navigate('EditRack', {code})}
              style={styles.metaBtn}>
              <Text style={styles.metaTxt}>EDIT ZONE / NOTE</Text>
            </Pressable>
          ) : null}
          {app.can('archive_rack') ? (
            <Pressable
              onPress={() => {
                Alert.alert(
                  `Archive ${code}?`,
                  'Only empty racks can be archived. Stock history stays.',
                  [
                    {text: 'CANCEL', style: 'cancel'},
                    {
                      text: 'ARCHIVE',
                      style: 'destructive',
                      onPress: async () => {
                        if (fillBusy.current) return;
                        fillBusy.current = true;
                        const err = await app.archiveRack(code);
                        fillBusy.current = false;
                        if (err) {
                          app.say(err);
                          return;
                        }
                        navigation.goBack();
                      },
                    },
                  ],
                );
              }}
              style={styles.metaBtn}>
              <Text style={styles.metaTxt}>ARCHIVE</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search item, barcode or movement"
      />
      <Kicker pad>On this rack</Kicker>
      {contents.map(c => (
        <Pressable
          key={c.code}
          onPress={() => navigation.navigate('Sku', {code: c.code})}
          style={({pressed}) => [
            styles.row,
            pressed && {backgroundColor: color.n200},
          ]}>
          <View style={{flex: 1, minWidth: 0}}>
            <Text style={styles.name}>{c.name}</Text>
            <Text style={styles.bar}>{c.barcode}</Text>
            {c.res > 0 ? (
              <Text style={styles.cellSub}>
                avail {c.avail} · res {c.res}
              </Text>
            ) : null}
          </View>
          <Text style={styles.qty}>{c.qty}</Text>
        </Pressable>
      ))}
      {contents.length === 0 ? (
        <Text style={styles.empty}>
          {q
            ? 'No items on this rack match.'
            : 'Rack is empty. Valid, but nothing to dispatch.'}
        </Text>
      ) : null}
      <Kicker pad>Recent movements here</Kicker>
      {moves.length === 0 ? (
        <Text style={styles.empty}>Nothing moved here yet.</Text>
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
          <Text style={styles.moveName} numberOfLines={1}>
            {m.name}
          </Text>
          <Text style={styles.moveMeta}>
            {moveQtyLabel(m)} · {m.time}
          </Text>
        </Pressable>
      ))}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  stats: {
    flexDirection: 'row',
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  stat: {flex: 1, paddingVertical: 14, paddingHorizontal: 18},
  statRule: {borderRightWidth: 1, borderRightColor: color.divider},
  num: {
    fontFamily: font.extraBold,
    fontSize: 24,
    lineHeight: 24,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: color.n700,
  },
  actions: {
    flexDirection: 'row',
    backgroundColor: color.divider,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  act: {flex: 1, paddingVertical: 16, paddingHorizontal: 14},
  actIn: {backgroundColor: color.accent, marginRight: 1},
  actOut: {backgroundColor: color.ground},
  actInText: {
    fontFamily: font.extraBold,
    fontSize: 14,
    color: color.white,
  },
  actOutText: {
    fontFamily: font.extraBold,
    fontSize: 14,
    color: color.ink,
  },
  metaActs: {
    flexDirection: 'row',
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  metaBtn: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRightWidth: 1,
    borderRightColor: color.divider,
  },
  metaTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: color.ink,
  },
  row: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  name: {fontFamily: font.semibold, fontSize: 14, color: color.ink},
  bar: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums'],
  },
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
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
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
  moveName: {flex: 1, fontFamily: font.regular, fontSize: 13, color: color.ink},
  moveMeta: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    fontVariant: ['tabular-nums'],
  },
});
