import React, {useMemo, useState} from 'react';
import {SectionList, View} from 'react-native';

import {useGo} from '../navigation/go';
import type {Rack} from '../store/types';
import {useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import {useThemedStyles} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  EmptyState,
  OfflineState,
  Screen,
  SearchField,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {CardFlow} from '../ui/rail';
import {useLayout} from '../ui/responsive';
import {scrollDefaults} from '../platform';
import {hit} from '../utils/search';
import {RackListCard, RackSkeletonCard} from './racks/RackCards';

type Section = {title: string; data: Rack[]};

/**
 * RACKS — the Stock tab's first sub-tab. Matched to `8 — List` and its three
 * states in `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/8-*.png`): the search field, then one bordered card
 * per rack grouped under a zone header carrying the group count.
 *
 * The root header and the sub-tab row belong to `StockScreen` — the frame
 * draws them above this list — so this screen contributes the list only.
 *
 * Step 10: in the 800 × 360 landscape arrangement (`8 — Racks, landscape`)
 * the export flows the cards two-up beside the nav rail. `SectionList` cannot
 * wrap a section's rows into columns, so that one arrangement renders the
 * same cards through a scrolling column with `CardFlow` instead of the virtualised
 * list. Every other width — phone, 412, the tablet column and the 1280
 * two-pane — keeps the `SectionList` and its windowing.
 */
/**
 * RACKS — the rack board, the Stock tab's default sub-screen.
 *
 * `embedded` is Round 13: `StockScreen` renders this screen inside its own
 * shell, so here it contributes only its body — no second root, background,
 * bottom clearance or system-bar declaration. Standalone (pushed on the stack)
 * it is a full screen with no header of its own, exactly as before.
 */
export const RacksScreen = ({embedded}: {embedded?: boolean} = {}) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter, isWideLandscape} = useLayout();
  const live = useLiveReload(true, 'sheets');
  /** Round 12: the shell draws the `RefreshControl`; the list hands it over. */
  const liveState = {
    onReload: live.onReload,
    busy: live.busy,
    failed: live.failed,
    clock: live.clock,
    syncBit: '',
  };
  const [q, setQ] = useState('');

  const rows = useMemo(
    () => app.racks.filter(r => hit(q, r.code, r.zone, r.note)),
    [app.racks, q],
  );

  const sections = useMemo<Section[]>(() => {
    const byZone = new Map<string, Rack[]>();
    rows.forEach(r => {
      const zone = r.zone || '';
      const bucket = byZone.get(zone);
      if (bucket) bucket.push(r);
      else byZone.set(zone, [r]);
    });
    return Array.from(byZone.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([zone, data]) => ({
         title: zone ? (/^zone\b/i.test(zone.trim()) ? zone.trim() : t('racksZoneFmt', {name: zone.trim()})) : t('racksNoZone'),
        data: data.slice().sort((a, b) => a.code.localeCompare(b.code)),
      }));
   }, [rows, t]);

  const rackCountLabel = (count: number) => count === 1
    ? `1 ${t('racksZoneOne')}`
    : t('racksZoneCountFmt', {n: count});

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
        value={q}
        onChange={setQ}
         placeholder={t('racksSearch')}
        onScan={() => go('FindScan', {})}
      />
    </View>
  );

  /** One rack card. Shared by the list and the landscape column. */
  const card = (item: Rack) => {
    const cells = Object.values(app.stock[item.code] || {});
    return (
      <RackListCard
        code={item.code}
        items={cells.filter(c => (c?.onHand || 0) > 0).length}
        units={app.rackUnits(item.code)}
        level={item.fillLevel}
        reserved={cells.reduce((n, c) => n + (c?.reserved || 0), 0)}
        incoming={cells.reduce((n, c) => n + (c?.incoming || 0), 0)}
        onPress={() => go('RackDetail', {code: item.code})}
      />
    );
  };

  // `8 — Empty` draws no search field: with nothing to filter, the field is
  // not worth a row. `8 — Loading` and `8 — No internet` both keep it.
  const noRows = rows.length === 0;
  if (noRows && live.failed) {
    return (
      <Screen embedded={embedded}>
        <View style={styles.search}>{search}</View>
        <OfflineState
           synced={live.syncedAt ? t('invSyncedFmt', {clock: live.clock}) : t('notSynced')}
          onRetry={live.onReload}
           title={t('noInternet')}
        />
      </Screen>
    );
  }

  if (noRows && live.busy) {
    return (
      <Screen embedded={embedded} bodyBottom={space.x6}>
        <View style={styles.search}>{search}</View>
        <Stack gap="x3">
          {[0, 1, 2].map(i => (
            <RackSkeletonCard key={i} />
          ))}
        </Stack>
      </Screen>
    );
  }

  if (noRows) {
    return (
      <Screen embedded={embedded}>
        <EmptyState
          icon="boxes"
           title={t(q ? 'racksNoMatchTitle' : 'racksEmptyTitle')}
           body={q ? t('racksNoMatchBody') : undefined}
          action={
            !q && app.can('create_rack')
               ? {label: t('racksEmptyAction'), onPress: () => go('CreateRack')}
              : undefined
          }
        />
      </Screen>
    );
  }

  if (isWideLandscape) {
    return (
      <Screen
        live
        liveState={liveState}
        bodyBottom={space.x6}>
        <View style={styles.search}>{search}</View>
        {sections.map(sec => (
          <View key={sec.title} style={styles.zone}>
              <SectionHeader title={sec.title} meta={rackCountLabel(sec.data.length)} />
            <CardFlow>
              {sec.data.map(item => (
                <View key={item.id}>{card(item)}</View>
              ))}
            </CardFlow>
          </View>
        ))}
      </Screen>
    );
  }

  // Round 12: the shell owns the padding and hands it to the list's content
  // container — a virtualised list cannot take it on a wrapper, because that
  // would pad the viewport rather than the content.
  return (
    <Screen
      list
      embedded={embedded}
      live
      liveState={liveState}
      contentPadding={{horizontal: gutter, bottom: space.x6}}>
      <SectionList<Rack>
      style={styles.listFlex}
      sections={sections}
      keyExtractor={item => item.id}
      initialNumToRender={12}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={<View style={styles.search}>{search}</View>}
      renderSectionHeader={({section}) => (
        <SectionHeader
          row
          title={section.title}
            meta={rackCountLabel(section.data.length)}
        />
      )}
      renderItem={({item}) => card(item)}
    />
    </Screen>
  );
};

const makeStyles = () => ({
  /** The field’s own 16 above it; see the note at its call site. */
    searchTop: {paddingTop: space.x4},
  /** The list fills the space under the shell, in normal flow. */
  listFlex: {flex: 1},
  /** The search field sits on the body column's own 10 gap. */
  search: {marginBottom: layout.cardGap},
  /** One zone group in the landscape column. */
  zone: {marginBottom: space.x3},
});
