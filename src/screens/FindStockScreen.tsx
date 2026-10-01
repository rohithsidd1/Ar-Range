import React, {useEffect, useState} from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, todayLabel, useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Chip, EmptyWarn, Kicker, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Find'>;

export const FindStockScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const preset = route.params?.q || '';
  const [query, setQuery] = useState(preset);
  useEffect(() => {
    if (route.params?.q) setQuery(route.params.q);
  }, [route.params?.q]);
  const [findType, setFindType] = useState<'any' | 'in' | 'out'>('any');
  const [today, setToday] = useState(false);
  const live = useLiveReload(true, 'sheets');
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
    ? app.racks
        .filter(r => {
          const cell = app.qty(r.code, found.code);
          return cell.onHand > 0 || cell.incoming > 0;
        })
        .sort((a, b) => {
          const ca = app.qty(a.code, found.code);
          const cb = app.qty(b.code, found.code);
          return cb.onHand - ca.onHand || cb.incoming - ca.incoming;
        })
        .map(r => {
          const cell = app.qty(r.code, found.code);
          return {
            rack: r.code,
            zone: r.zone,
            qty: cell.onHand,
            avail: cell.available,
            res: cell.reserved,
            inc: cell.incoming,
          };
        })
    : foundRack
      ? [
          {
            rack: foundRack.code,
            zone: foundRack.zone,
            qty: app.rackUnits(foundRack.code),
            avail: Object.values(app.stock[foundRack.code] || {}).reduce(
              (n, cell) => n + (cell?.available || 0),
              0,
            ),
            res: Object.values(app.stock[foundRack.code] || {}).reduce(
              (n, cell) => n + (cell?.reserved || 0),
              0,
            ),
            inc: Object.values(app.stock[foundRack.code] || {}).reduce(
              (n, cell) => n + (cell?.incoming || 0),
              0,
            ),
          },
        ]
      : [];
  const total = found
    ? app.totalOf(found.code)
    : foundRack
      ? app.rackUnits(foundRack.code)
      : 0;
  const availTotal = found
    ? app.racks.reduce(
        (n, r) => n + (app.stock[r.code]?.[found.code]?.available || 0),
        0,
      )
    : foundRack
      ? Object.values(app.stock[foundRack.code] || {}).reduce(
          (n, cell) => n + (cell?.available || 0),
          0,
        )
      : 0;
  const incomingTotal = found
    ? app.racks.reduce(
        (n, r) => n + (app.stock[r.code]?.[found.code]?.incoming || 0),
        0,
      )
    : 0;
  const incomingSheet = found
    ? (
        app.sheets.filter(
          s =>
            s.type === 'in' &&
            (s.status === 'open' ||
              s.status === 'assigned' ||
              s.status === 'in_progress') &&
            s.lines.some(
              l => l.skuCode === found.code && l.status === 'pending',
            ),
        )[0]?.number || null
      )
    : null;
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

  const header = (
    <>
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
          {loc.map(l => {
            const parts: string[] = [];
            if (l.avail > 0 || l.qty > 0) {
              parts.push(`avail ${l.avail}`);
            }
            if (l.res > 0) {
              parts.push(`res ${l.res}`);
            }
            if (l.inc > 0) {
              parts.push(`in ${l.inc}`);
            }
            return (
              <View key={l.rack} style={styles.loc}>
                <Pressable
                  onPress={() => navigation.navigate('RackDetail', {code: l.rack})}
                  style={({pressed}) => [
                    styles.locMain,
                    pressed && {backgroundColor: color.n200},
                  ]}>
                  <View style={{flex: 1, minWidth: 0}}>
                    <Text style={styles.rack}>{l.rack}</Text>
                    <Text style={styles.zone}>{l.zone}</Text>
                    {parts.length > 0 ? (
                      <Text style={styles.locSub}>{parts.join(' · ')}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.qty}>{l.qty}</Text>
                </Pressable>
                {found && app.can('create_sheet') ? (
                  <Pressable
                    onPress={() => {
                      navigation.navigate('StockOut', {
                        sku: found.code,
                        rack: l.rack,
                      });
                    }}
                    style={styles.out}>
                    <Text style={styles.outTxt}>OUT</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
          <View style={styles.total}>
            <Text style={styles.totalK}>Total</Text>
            <Text style={styles.totalV}>
              on hand {total} · available {availTotal}
            </Text>
          </View>
        </View>
      ) : null}

      {found && total === 0 && incomingTotal === 0 ? (
        <EmptyWarn text="Not on any rack." />
      ) : null}
      {found && total === 0 && incomingTotal > 0 ? (
        <EmptyWarn
          text={`Not on any rack yet. ${incomingTotal} units arriving${
            incomingSheet ? ` on ${incomingSheet}` : ''
          }.`}
        />
      ) : null}
      {emptyState ? <EmptyWarn text={emptyText} /> : null}

      <Kicker pad>When it moved</Kicker>
    </>
  );

  const renderMove = ({item}: {item: (typeof moves)[number]}) => (
    <Pressable
      onPress={() => navigation.navigate('MoveDetail', {id: item.id})}
      style={({pressed}) => [
        styles.move,
        pressed && {backgroundColor: color.n200},
      ]}>
      <Text
        style={[
          styles.kind,
          {color: item.type === 'out' ? color.accent : color.ink},
        ]}>
        {moveTypeLabel(item.type)}
      </Text>
      <View style={{flex: 1, minWidth: 0}}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.sub}>
          {item.rack} · {item.actor} · {item.barcode}
        </Text>
      </View>
      <View style={{alignItems: 'flex-end'}}>
        <Text style={styles.qtySm}>{moveQtyLabel(item)}</Text>
        <Text style={styles.time}>{item.time}</Text>
      </View>
    </Pressable>
  );

  return (
    <Screen
      title="Find Stock"
      sub="Read only"
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}>
      <FlatList
        data={moves}
        renderItem={renderMove}
        keyExtractor={m => String(m.id)}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Text style={styles.none}>
            {today
              ? 'No movements on that date.'
              : 'No movements match these filters.'}
          </Text>
        }
        refreshControl={
          <RefreshControl
            refreshing={live.busy}
            onRefresh={live.onReload}
            tintColor={color.accent}
            colors={[color.accent]}
            progressBackgroundColor={color.ground}
            title="Release for live stock"
            titleColor={color.n700}
          />
        }
      />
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
  locMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  rack: {
    fontFamily: font.extraBold,
    fontSize: 18,
    color: color.ink,
  },
  zone: {fontFamily: font.regular, fontSize: 12, color: color.n700},
  locSub: {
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
