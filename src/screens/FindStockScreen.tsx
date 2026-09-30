import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, todayLabel, useApp} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Chip, EmptyWarn, Kicker, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Find'>;

export const FindStockScreen = ({navigation, route}: Props) => {
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const preset = route.params?.q || '';
  const [query, setQuery] = useState(preset);
  useEffect(() => {
    if (route.params?.q) setQuery(route.params.q);
  }, [route.params?.q]);
  const [findType, setFindType] = useState<'any' | 'in' | 'out'>('any');
  const [today, setToday] = useState(false);
  if (!app.can('find_stock')) {
    return (
      <Screen title="Find Stock" live onBack={() => navigation.goBack()}>
        <EmptyWarn text="You do not have find_stock." />
      </Screen>
    );
  }
  const q = query.trim().toLowerCase();
  const found = q
    ? app.skus.find(s => hit(q, s.barcode, s.code, s.name))
    : undefined;
  const foundRack = q
    ? app.racks.find(r => hit(q, r.code, r.zone, r.note))
    : undefined;
  const foundUser = q
    ? app.users.find(u => hit(q, u.name, u.email))
    : undefined;
  const loc = found
    ? app.racksWith(found.code).map(r => ({
        rack: r.code,
        zone: r.zone,
        qty: app.qty(r.code, found.code),
      }))
    : foundRack
      ? [
          {
            rack: foundRack.code,
            zone: foundRack.zone,
            qty: app.rackUnits(foundRack.code),
          },
        ]
      : [];
  const total = found
    ? app.totalOf(found.code)
    : foundRack
      ? app.rackUnits(foundRack.code)
      : 0;
  const moves = app.movements.filter(m => {
    if (findType !== 'any' && m.type !== findType) return false;
    if (today && m.day !== todayLabel()) return false;
    if (found) return m.barcode === found.barcode;
    if (foundRack) return m.rack === foundRack.code;
    if (foundUser) return m.actor === foundUser.name;
    if (q) return hit(q, m.name, m.barcode, m.rack, m.actor, m.day);
    return true;
  });
  const emptyState = !!q && !found && !foundRack && !foundUser;
  const emptyText = 'Never seen. Not in catalog, racks or people.';

  return (
    <Screen title="Find Stock" sub="Read only" live onBack={() => navigation.goBack()}>
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Barcode, SKU, name, rack or person"
        right={
          <Pressable
            onPress={() => navigation.navigate('FindScan', {})}
            style={styles.scan}>
            <Text style={styles.scanTxt}>SCAN</Text>
          </Pressable>
        }
      />
      <View style={styles.chips}>
        <Chip label="Any" on={findType === 'any'} onPress={() => setFindType('any')} />
        <Chip label="In" on={findType === 'in'} onPress={() => setFindType('in')} />
        <Chip label="Out" on={findType === 'out'} onPress={() => setFindType('out')} />
        <Chip label="Today" on={today} onPress={() => setToday(v => !v)} />
      </View>

      {found || foundRack ? (
        <View>
          <Kicker pad>Where it is now</Kicker>
          <Text style={styles.skuName}>
            {found
              ? `${found.name} · ${found.barcode}`
              : `Rack ${foundRack?.code}`}
          </Text>
          {loc.map(l => (
            <Pressable
              key={l.rack}
              onPress={() => navigation.navigate('RackDetail', {code: l.rack})}
              style={({pressed}) => [
                styles.loc,
                pressed && {backgroundColor: color.n200},
              ]}>
              <Text style={styles.rack}>{l.rack}</Text>
              <Text style={styles.zone}>{l.zone}</Text>
              <Text style={styles.qty}>{l.qty}</Text>
            </Pressable>
          ))}
          <View style={styles.total}>
            <Text style={styles.totalK}>Total</Text>
            <Text style={styles.totalV}>{total}</Text>
          </View>
        </View>
      ) : null}

      {found && total === 0 ? <EmptyWarn text="Not on any rack." /> : null}
      {emptyState ? <EmptyWarn text={emptyText} /> : null}

      <Kicker pad>When it moved</Kicker>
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
          <View style={{flex: 1, minWidth: 0}}>
            <Text style={styles.name}>{m.name}</Text>
            <Text style={styles.sub}>
              {m.rack} · {m.actor} · {m.barcode}
            </Text>
          </View>
          <View style={{alignItems: 'flex-end'}}>
            <Text style={styles.qtySm}>{moveQtyLabel(m)}</Text>
            <Text style={styles.time}>{m.time}</Text>
          </View>
        </Pressable>
      ))}
      {moves.length === 0 ? (
        <Text style={styles.none}>
          {today ? 'No movements on that date.' : 'No movements match these filters.'}
        </Text>
      ) : null}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  scan: {
    width: 48,
    height: 48,
    backgroundColor: color.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanTxt: {fontFamily: font.extraBold, fontSize: 11, color: color.onInk},
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  skuName: {
    fontFamily: font.extraBold,
    fontSize: 20,
    letterSpacing: -0.3,
    color: color.ink,
    paddingHorizontal: 18,
    paddingBottom: 6,
  },
  loc: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rack: {
    fontFamily: font.extraBold,
    fontSize: 18,
    width: 70,
    color: color.ink,
  },
  zone: {flex: 1, fontFamily: font.regular, fontSize: 12, color: color.n700},
  qty: {
    fontFamily: font.extraBold,
    fontSize: 18,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  total: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 18,
    backgroundColor: color.n200,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  totalK: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.99,
    textTransform: 'uppercase',
    color: color.n700,
  },
  totalV: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  move: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  kind: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.88,
    width: 34,
    paddingTop: 2,
  },
  name: {fontFamily: font.semibold, fontSize: 13, color: color.ink},
  sub: {fontFamily: font.regular, fontSize: 11, color: color.n700},
  qtySm: {
    fontFamily: font.extraBold,
    fontSize: 14,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  time: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums'],
  },
  none: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
