import {useGo} from '../navigation/go';
import React, {useEffect, useMemo, useState} from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Sku} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  EmptyState,
  OfflineState,
  SearchField,
  SectionHeader,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {SkuPhoto} from '../ui/SkuPhoto';
import {refreshControlProps, scrollDefaults} from '../platform';
import {hit} from '../utils/search';
import {ArrivingCard, CountCard, RackLocationCard, SkuListCard} from './inventory/ItemCards';
import {invStrings as s} from './inventory/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'Find'>;

type Loc = {
  code: string;
  onHand: number;
  available: number;
  reserved: number;
  incoming: number;
  level: 0 | 1 | 2 | 3 | 4;
};

type Arriving = {
  id: string;
  number: string;
  actor: string;
  units: number;
  rack: string;
};

/**
 * FIND — the Stock tab's third sub-tab: "where is it", for one item at a
 * time.
 *
 * Matched to the five `16 — *` frames in
 * `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/16-*.png`). The five are one screen in five states
 * and they read as a decision tree on the query:
 *
 *   no query          `16 — Start`          empty prompt, `Scan box`
 *   query, no match   `16 — Not in catalog` red disc, `Request item`
 *   match, 0 on rack  `16 — On no rack`     the item card, then the reason
 *   match, on racks   `16 — Found`          the count card, then On racks
 *   match, in flight  `16 — Arriving`       the item card, then Arriving
 *
 * Every frame's header is `Find` with an EMPTY button group, so the screen
 * draws no action of its own; the scan affordance is the glyph in the search
 * field and the `Scan box` pill.
 */
export const FindStockScreen = ({navigation, route, embedded}: Props & {embedded?: boolean}) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const [query, setQuery] = useState(route.params?.q || '');

  useEffect(() => {
    if (route.params?.q) setQuery(route.params.q);
  }, [route.params?.q]);

  const q = query.trim().toLowerCase();
  const found: Sku | undefined = q
    ? app.skus.find(sk => hit(q, sk.barcode, sk.code, sk.name))
    : undefined;

  const totals = useMemo(() => {
    if (!found) return null;
    let onHand = 0;
    let available = 0;
    let reserved = 0;
    let incoming = 0;
    app.racks.forEach(r => {
      const c = app.stock[r.code]?.[found.code];
      onHand += c?.onHand || 0;
      available += c?.available || 0;
      reserved += c?.reserved || 0;
      incoming += c?.incoming || 0;
    });
    return {onHand, available, reserved, incoming};
  }, [app.racks, app.stock, found]);

  /** `16 — Found` / `16 — On no rack`: the racks that hold any of it. */
  const locs: Loc[] = useMemo(() => {
    if (!found) return [];
    return app.racks
      .filter(r => {
        const c = app.stock[r.code]?.[found.code];
        return (c?.onHand || 0) > 0 || (c?.incoming || 0) > 0;
      })
      .map(r => {
        const c = app.stock[r.code]?.[found.code];
        return {
          code: r.code,
          onHand: c?.onHand || 0,
          available: c?.available || 0,
          reserved: c?.reserved || 0,
          incoming: c?.incoming || 0,
          level: r.fillLevel,
        };
      })
      .sort((a, b) => b.onHand - a.onHand || b.incoming - a.incoming);
  }, [app.racks, app.stock, found]);

  /** `16 — Arriving`: the open inward sheets still carrying a pending line. */
  const arriving: Arriving[] = useMemo(() => {
    if (!found) return [];
    const out: Arriving[] = [];
    app.sheets
      .filter(
        sh =>
          sh.type === 'in' &&
          (sh.status === 'open' || sh.status === 'assigned' || sh.status === 'in_progress'),
      )
      .forEach(sh => {
        const pending = sh.lines.filter(l => l.skuCode === found.code && l.status === 'pending');
        if (pending.length === 0) return;
        out.push({
          id: sh.id,
          number: sh.number,
          actor: sh.assignedToName || sh.createdByName,
          units: pending.reduce((n, l) => n + l.qtyUnits, 0),
          rack: pending[0].rackCode || app.lastUsedRack,
        });
      });
    return out;
  }, [app.sheets, app.lastUsedRack, found]);

  const header = embedded ? null : (
    <AppHeader
      title={s.find}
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

  const search = useMemo(
    () => (
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={s.findSearch}
        onScan={() => go('FindScan', {})}
      />
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query],
  );

  const head = <View style={styles.head}>{search}</View>;

  /**
   * Round 3 #8: an empty query shows the catalog (the same SkuListCard rows
   * Stock In draws), not an empty prompt — the Start empty state appears
   * only when the catalog itself is empty.
   */
  const catalog = useMemo(() => {
    const rows = [...app.skus].sort((a, b) => a.name.localeCompare(b.name));
    return rows.map(sk => {
      let onHand = 0;
      let incoming = 0;
      app.racks.forEach(r => {
        const c = app.stock[r.code]?.[sk.code];
        onHand += c?.onHand || 0;
        incoming += c?.incoming || 0;
      });
      return {sku: sk, onHand, incoming};
    });
  }, [app.skus, app.racks, app.stock]);

  const emptyBody = (state: {
    icon: 'alert-triangle' | 'search' | 'circle-x';
    iconTone?: 'bad';
    title: string;
    body?: string;
    action?: {label: string; onPress: () => void; outline?: boolean};
  }) => (
    <View style={styles.root}>
      {header}
      <View style={[styles.head, {paddingHorizontal: gutter}]}>{search}</View>
      <EmptyState
        icon={state.icon}
        iconTone={state.iconTone}
        title={state.title}
        body={state.body}
        action={state.action}
      />
    </View>
  );

  if (!app.can('find_stock')) {
    return emptyBody({
      icon: 'alert-triangle',
      title: s.notAllowedTitle,
      body: s.notAllowedBody,
    });
  }

  if (live.failed && !q) {
    return (
      <View style={styles.root}>
        {header}
        <View style={[styles.head, {paddingHorizontal: gutter}]}>{search}</View>
        <OfflineState
          synced={live.syncedAt ? s.synced(live.clock) : s.notSynced}
          onRetry={live.onReload}
          title={s.offlineTitle}
        />
      </View>
    );
  }

  // `16 — Start`: nothing typed. The catalog lists every item (round 3
  // #8); the Start prompt — with its `Scan box` pill — shows only when the
  // catalog itself is empty.
  const startBody =
    catalog.length === 0 ? (
      <EmptyState
        icon="search"
        title={s.findStartTitle}
        action={{label: s.searchScan, onPress: () => go('FindScan', {})}}
      />
    ) : (
      <View style={styles.group}>
        <SectionHeader row title={s.catalog} meta={String(catalog.length)} />
        <View style={styles.stack}>
          {catalog.map(({sku, onHand, incoming}) => (
            <SkuListCard
              key={sku.code}
              name={sku.name}
              barcode={sku.barcode}
              onHand={onHand}
              incoming={incoming}
              leading={sku.imagePath ? <SkuPhoto sku={sku} size={48} /> : undefined}
              onPress={() => setQuery(sku.barcode)}
            />
          ))}
        </View>
      </View>
    );

  // `16 — Not in catalog`: a barcode or a name nothing in the store answers to.
  const notFoundBody = (
    <EmptyState
      icon="circle-x"
      iconTone="bad"
      title={s.notInCatalogTitle}
      action={
        app.can('request_catalog') || app.can('create_sku')
          ? {
              label: s.requestItem,
              onPress: () =>
                go('CreateSku', {mode: 'request', barcode: query.trim()}),
              outline: true,
            }
          : undefined
      }
    />
  );

  const onHand = totals?.onHand ?? 0;
  const incoming = totals?.incoming ?? 0;
  const onNoRack = onHand === 0 && incoming === 0;

  /*
   * ONE layout for every query state (round 3 #7): the header and the search
   * field stay mounted at the same position whether the query is empty, has
   * no match, or matches. The old code returned a different tree per state
   * (`emptyBody` vs the result ScrollView), so the first keystroke unmounted
   * the TextInput and dismissed the keyboard after one character.
   */
  return (
    <View style={styles.root}>
      {header}
      <ScrollView
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.body,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}
        refreshControl={
          <RefreshControl
            {...refreshControlProps(color)}
            refreshing={live.busy}
            onRefresh={live.onReload}
          />
        }>
        {head}
        {!q ? (
          startBody
        ) : !found ? (
          notFoundBody
        ) : (
          <>
            {/*
              `16 — On no rack` and `16 — Arriving` open with the item card;
              `16 — Found` opens with the count card, because the On racks section
              below it already answers "how much".
            */}
            {locs.length === 0 ? (
              <SkuListCard
                name={found.name}
                barcode={found.barcode}
                onHand={onHand}
                incoming={incoming}
                leading={found.imagePath ? <SkuPhoto sku={found} size={48} /> : undefined}
                onPress={() => go('Sku', {code: found.code})}
              />
            ) : (
              <CountCard
                columns={[
                  {label: s.onHandLabel, value: onHand, tone: onHand > 0 ? 'ok' : 'bad'},
                  {label: s.availableLabel, value: totals?.available ?? 0, tone: 'ok'},
                  {label: s.incomingLabel, value: incoming},
                ]}
              />
            )}

            {onNoRack && found ? (
              <View style={styles.bare}>
                <EmptyState
                  icon="warehouse"
                  title={s.onNoRackTitle}
                  body={`${onHand.toLocaleString('en-IN')} ${s.units}`}
                />
              </View>
            ) : null}

            {locs.length > 0 ? (
              <View style={styles.group}>
                <SectionHeader row title={s.onRacks} meta={String(locs.length)} />
                <View style={styles.stack}>
                  {locs.map(l => (
                    <RackLocationCard
                      key={l.code}
                      line={l}
                      onPress={() => go('RackDetail', {code: l.code})}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {arriving.length > 0 ? (
              <View style={styles.group}>
                <SectionHeader row title={s.arriving} meta={String(arriving.length)} />
                <View style={styles.stack}>
                  {arriving.map(a => (
                    <ArrivingCard
                      key={a.id}
                      number={a.number}
                      caption={`${a.actor}, ${a.units.toLocaleString('en-IN')} ${s.units}`}
                      rack={a.rack}
                      onPress={() => go('SheetDetail', {id: a.id})}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /**
   * The body is one 10-gapped column, as every `16` frame draws: the search
   * field, then the card or count card, then the group title 14 under it and
   * the group's cards 10 apart.
   */
  body: {paddingTop: space.x4, gap: layout.cardGap},
  head: {},
  /** A group: the 15/20 title with its count, then the cards. */
  group: {gap: layout.cardGap},
  stack: {gap: layout.cardGap},
  /**
   * The empty reason inside a scroll view cannot take `flex: 1`, so it keeps
   * the frame's own 40/20 padding and centres in what it is given.
   */
  bare: {minHeight: 240},
});
