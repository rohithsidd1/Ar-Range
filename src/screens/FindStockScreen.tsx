import {useGo} from '../navigation/go';
import React, {useEffect, useState} from 'react';
import {
  FlatList,
  RefreshControl,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {
  moveQtyLabel,
  moveTypeLabel,
  todayLabel,
  useAppData,
} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Card,
  ChipRow,
  EmptyState,
  Numeral,
  Pill,
  Row,
  SearchField,
  SectionHeader,
  Stack,
  TextButton,
  Toolbar,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {SkuPhoto} from '../ui/SkuPhoto';
import {T} from '../ui/T';
import {hit} from '../utils/search';
import {scrollDefaults} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'Find'>;

type Filter = 'any' | 'in' | 'out';

type Loc = {
  rack: string;
  zone: string;
  qty: number;
  avail: number;
  res: number;
  inc: number;
};

/** Inventory — FindStock. Toolbar carries search + SCAN; no BottomBar. */
export const FindStockScreen = ({navigation, route, embedded}: Props & {embedded?: boolean}) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const [query, setQuery] = useState(route.params?.q || '');
  const [findType, setFindType] = useState<Filter>('any');
  const [today, setToday] = useState(false);

  useEffect(() => {
    if (route.params?.q) setQuery(route.params.q);
  }, [route.params?.q]);

  if (!app.can('find_stock')) {
    return (
      <View style={styles.root}>
        {embedded ? null : (
          <AppHeader title="Find stock" onBack={() => navigation.goBack()} />
        )}
        <EmptyState
          icon="alert-triangle"
          title="Not allowed"
          body="You do not have find_stock."
        />
      </View>
    );
  }

  const q = query.trim().toLowerCase();
  const found = q ? app.skus.find(s => hit(q, s.barcode, s.code, s.name)) : undefined;
  const foundRack = q
    ? app.racks.find(r => hit(q, r.code, r.zone, r.note))
    : undefined;
  const foundUser = q ? app.users.find(u => hit(q, u.name, u.email)) : undefined;

  const loc: Loc[] = found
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
            s.lines.some(l => l.skuCode === found.code && l.status === 'pending'),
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

  const neverSeen = !!q && !found && !foundRack && !foundUser;

  // When embedded in StockScreen the root header and the sub-tab row come
  // from the parent, so this screen contributes its list only.
  const header = embedded ? null : (
    <AppHeader
      title="Find stock"
      sub="Where is it?"
      onBack={() => navigation.goBack()}
      syncState={
        live.busy
          ? {kind: 'syncing'}
          : live.failed
            ? {kind: 'offline', onRetry: live.onReload}
            : {kind: 'live', clock: live.clock}
      }
    />
  );

  const toolbar = (
    <Toolbar>
      <View style={styles.toolbarRow}>
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Barcode, SKU, name, rack or person"
        />
        <TextButton
          label="SCAN"
          onPress={() => go('FindScan', {})}
        />
      </View>
    </Toolbar>
  );

  const listHeader = (
    <View style={{paddingHorizontal: gutter}}>
      <ChipRow
        items={[
          {label: 'Any', value: 'any'},
          {label: 'In', value: 'in'},
          {label: 'Out', value: 'out'},
          {label: 'Today', value: 'today'},
        ]}
        selected={today ? 'today' : findType}
        onSelect={v => {
          if (v === 'today') {
            setToday(t => !t);
            return;
          }
          setFindType(v as Filter);
        }}
      />

      {found || foundRack ? (
        <>
          <SectionHeader title="Found" />
          <Card>
            <View style={styles.itemHead}>
              {found ? <SkuPhoto sku={found} size={64} /> : null}
              <View style={styles.itemHeadText}>
                <T v="h2" numberOfLines={2}>
                  {found ? found.name : `Rack ${foundRack?.code}`}
                </T>
                {found ? (
                  <T v="mono" color="secondary">
                    {found.barcode}
                  </T>
                ) : (
                  <T v="caption" color="secondary">
                    {foundRack?.zone || 'No zone'}
                  </T>
                )}
                <Stack gap="x2" direction="row" style={styles.pillRow}>
                  <Pill text={`avail ${availTotal.toLocaleString('en-IN')}`} tone="ok" />
                  {found
                    ? app.racks.reduce(
                        (n, r) => n + app.qty(r.code, found.code).reserved,
                        0,
                      ) > 0
                      ? (
                        <Pill
                          text={`res ${app.racks
                            .reduce((n, r) => n + app.qty(r.code, found.code).reserved, 0)
                            .toLocaleString('en-IN')}`}
                          tone="out"
                        />
                      )
                      : null
                    : null}
                  {incomingTotal > 0 ? (
                    <Pill
                      text={`in ${incomingTotal.toLocaleString('en-IN')}`}
                      tone="in"
                    />
                  ) : null}
                </Stack>
              </View>
            </View>
          </Card>

          <SectionHeader title="Locations" meta={`${loc.length} racks`} />
          {loc.length === 0 ? (
            <EmptyState
              icon="map-pin"
              title="Not on any rack yet"
              body={
                incomingSheet
                  ? `${incomingTotal.toLocaleString('en-IN')} units arriving on ${incomingSheet}.`
                  : 'It is in the catalog but nowhere shelved.'
              }
            />
          ) : (
            <Card>
              <Stack gap="x3">
                {loc.map(l => (
                  <Row
                    key={l.rack}
                    title={l.rack}
                    sub={[
                      l.zone || 'No zone',
                      `avail ${l.avail}`,
                      `res ${l.res}`,
                      `in ${l.inc}`,
                    ].join(' · ')}
                    trailing={
                      <View style={styles.locTrailing}>
                        <Numeral value={l.qty} unit="units" />
                        {found && app.can('create_sheet') ? (
                          <TextButton
                            label="OUT"
                            onPress={() =>
                              go('StockOut', {
                                sku: found.code,
                                rack: l.rack,
                              })
                            }
                          />
                        ) : null}
                      </View>
                    }
                    onPress={() => go('RackDetail', {code: l.rack})}
                  />
                ))}
              </Stack>
            </Card>
          )}
          <Card>
            <T v="caption" color="secondary">
              {`Total on hand ${total.toLocaleString('en-IN')} units · available ${availTotal.toLocaleString('en-IN')}`}
            </T>
          </Card>
        </>
      ) : null}

      {found && total === 0 && incomingTotal === 0 ? (
        <EmptyState
          icon="package"
          title="Not on any rack"
          body="In the catalog, but nowhere shelved."
        />
      ) : null}

      {neverSeen ? (
        <EmptyState
          icon="search"
          title="Never seen"
          body="Not in catalog, racks or people."
        />
      ) : null}

      <SectionHeader title="Recent moves" meta={`${moves.length} rows`} />
    </View>
  );

  return (
    <View style={styles.root}>
      {header}
      {toolbar}
      <FlatList
        data={moves}
        keyExtractor={m => String(m.id)}
        initialNumToRender={12}
        windowSize={7}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={styles.emptyMoves}>
            <T v="body" color="secondary" align="center">
              {today
                ? 'No movements on that date.'
                : 'No movements match these filters.'}
            </T>
          </View>
        }
        renderItem={({item}) => (
          <View style={{paddingHorizontal: gutter, paddingBottom: space.x2}}>
            <Card
              gapless
              onPress={() => go('MoveDetail', {id: item.id})}>
              <Row
                leading={
                  <Pill
                    text={moveTypeLabel(item.type)}
                    tone={item.type === 'out' ? 'out' : 'in'}
                  />
                }
                title={item.name}
                sub={`${item.rack} · ${item.actor} · ${moveQtyLabel(item)} · ${item.time}`}
              />
            </Card>
          </View>
        )}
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
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  toolbarRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
  itemHead: {flexDirection: 'row' as const, gap: space.x4},
  itemHeadText: {flex: 1, minWidth: 0, gap: space.x1},
  pillRow: {flexWrap: 'wrap' as const, paddingTop: space.x1},
  locTrailing: {alignItems: 'flex-end' as const, gap: space.x1},
  emptyMoves: {paddingVertical: space.x5, paddingHorizontal: space.x4},
  listContent: {paddingBottom: space.x6},
});