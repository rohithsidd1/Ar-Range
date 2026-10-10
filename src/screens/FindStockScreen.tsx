import {useGo} from '../navigation/go';
import React, {useEffect, useMemo, useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Sku} from '../store/types';
import {useThemedStyles} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  EmptyState,
  OfflineState,
  Screen,
  SearchField,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {SkuPhoto} from '../ui/SkuPhoto';
import {hit} from '../utils/search';
import {ArrivingCard, CountCard, RackLocationCard, SkuListCard} from './inventory/ItemCards';
import {useStrings} from '../i18n/useStrings';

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
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  /** Round 12: the shell draws the `RefreshControl`, so the state is handed to it. */
  const liveState = {
    onReload: live.onReload,
    busy: live.busy,
    failed: live.failed,
    clock: live.clock,
    syncBit: '',
  };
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
      title={t('invFind')}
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

  /*
   * THE 16 ABOVE THE FIELD, and it is the field's own.
   *
   * An embedded child stands its `BodyTop` down — there is no header hairline of
   * its own above it, and the host's toolbar already carries 12 below the
   * sub-tab chips, so the two cannot stack into 28. That stand-down took the
   * gap away from the search field too, which is the first thing under the
   * toolbar on all four sub-tabs, and left it touching. Putting the 16 on the
   * field gives the gap back where it belongs: the band above a search bar is
   * the search bar's spacing, not a margin hanging off the top of a list.
   *
   * Only when embedded. Standalone, the shell's own `BodyTop` still supplies it,
   * and a second 16 would make 32.
   */
  const search = (
    <View style={embedded ? styles.searchTop : null}>
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={t('invFindSearch')}
        onScan={() => go('FindScan', {})}
      />
    </View>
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
    <Screen embedded={embedded} header={header}>
      <View style={styles.head}>{search}</View>
      <EmptyState
        icon={state.icon}
        iconTone={state.iconTone}
        title={state.title}
        body={state.body}
        action={state.action}
      />
    </Screen>
  );

  if (!app.can('find_stock')) {
    return emptyBody({
      icon: 'alert-triangle',
      title: t('invNotAllowedTitle'),
      body: t('invNotAllowedBody'),
    });
  }

  if (live.failed && !q) {
    return (
      <Screen embedded={embedded} header={header}>
        <View style={styles.head}>{search}</View>
        <OfflineState
          synced={live.syncedAt ? t('invSyncedFmt', {clock: live.clock}) : t('notSynced')}
          onRetry={live.onReload}
          title={t('noInternet')}
        />
      </Screen>
    );
  }

  // `16 — Start`: nothing typed. The catalog lists every item (round 3
  // #8); the Start prompt — with its `Scan box` pill — shows only when the
  // catalog itself is empty.
  const startBody =
    catalog.length === 0 ? (
      <EmptyState
        icon="search"
        title={t('invFindStartTitle')}
        action={{label: t('stockScanBox'), onPress: () => go('FindScan', {})}}
      />
    ) : (
      <View style={styles.group}>
        <SectionHeader row title={t('invCatalog')} meta={String(catalog.length)} />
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
      title={t('invNotInCatalogTitle')}
      action={
        app.can('request_catalog') || app.can('create_sku')
          ? {
              label: t('invRequestItem'),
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
  // Round 12: the shell is `Screen`, which owns the 16 under the header
  // hairline and draws the `RefreshControl`; this file's own scroll is gone.
  return (
    <Screen live embedded={embedded} liveState={liveState} bodyBottom={space.x6} header={header}>
      <Stack gap="x3">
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
                  {label: t('invOnHandLabel'), value: onHand, tone: onHand > 0 ? 'ok' : 'bad'},
                  {label: t('invAvailableLabel'), value: totals?.available ?? 0, tone: 'ok'},
                  {label: t('invIncomingLabel'), value: incoming},
                ]}
              />
            )}

            {onNoRack && found ? (
              <View style={styles.bare}>
                <EmptyState
                  icon="warehouse"
                  title={t('invOnNoRackTitle')}
                  body={`${onHand.toLocaleString('en-IN')} ${t('units')}`}
                />
              </View>
            ) : null}

            {locs.length > 0 ? (
              <View style={styles.group}>
                <SectionHeader row title={t('invOnRacks')} meta={String(locs.length)} />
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
                <SectionHeader row title={t('invArriving')} meta={String(arriving.length)} />
                <View style={styles.stack}>
                  {arriving.map(a => (
                    <ArrivingCard
                      key={a.id}
                      number={a.number}
                      caption={`${a.actor}, ${a.units.toLocaleString('en-IN')} ${t('units')}`}
                      rack={a.rack}
                      onPress={() => go('SheetDetail', {id: a.id})}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </>
        )}
      </Stack>
    </Screen>
  );
};

const makeStyles = () => ({
  /** The field’s own 16 above it; see the note at its call site. */
    searchTop: {paddingTop: space.x4},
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
