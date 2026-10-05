import React, {useMemo, useState} from 'react';
import {RefreshControl, ScrollView, SectionList, View} from 'react-native';

import {useGo} from '../navigation/go';
import type {Rack} from '../store/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  EmptyState,
  OfflineState,
  SearchField,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {CardFlow} from '../ui/rail';
import {contentColumnStyle, useLayout} from '../ui/responsive';
import {refreshControlProps, scrollDefaults} from '../platform';
import {hit} from '../utils/search';
import {RackListCard, RackSkeletonCard} from './racks/RackCards';
import {racksStrings as s} from './racks/strings';

type Section = {title: string; data: Rack[]};

const zoneTitle = (zone: string) => (zone ? s.zoneGroup(zone) : s.noZone);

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
export const RacksScreen = () => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter, contentMax, isWideLandscape} = useLayout();
  const live = useLiveReload(true, 'sheets');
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
        title: zoneTitle(zone),
        data: data.slice().sort((a, b) => a.code.localeCompare(b.code)),
      }));
  }, [rows]);

  const search = (
    <SearchField
      value={q}
      onChange={setQ}
      placeholder={s.search}
      onScan={() => go('FindScan', {})}
    />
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
      <View style={styles.root}>
        <View style={[styles.search, {paddingHorizontal: gutter}]}>{search}</View>
        <OfflineState
          synced={live.syncedAt ? s.synced(live.clock) : s.notSynced}
          onRetry={live.onReload}
          title={s.offlineTitle}
        />
      </View>
    );
  }

  if (noRows && live.busy) {
    return (
      <View style={styles.root}>
        <ScrollView
          {...scrollDefaults}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.list,
            contentColumnStyle(contentMax),
            {paddingHorizontal: gutter, paddingBottom: space.x6},
          ]}>
          <View style={styles.search}>{search}</View>
          <Stack gap="x3">
            {[0, 1, 2].map(i => (
              <RackSkeletonCard key={i} />
            ))}
          </Stack>
        </ScrollView>
      </View>
    );
  }

  if (noRows) {
    return (
      <View style={styles.root}>
        <EmptyState
          icon="boxes"
          title={q ? s.noMatchTitle : s.emptyTitle}
          body={q ? s.noMatchBody : undefined}
          action={
            !q && app.can('create_rack')
              ? {label: s.emptyAction, onPress: () => go('CreateRack')}
              : undefined
          }
        />
      </View>
    );
  }

  if (isWideLandscape) {
    return (
      <ScrollView
        style={styles.root}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            {...refreshControlProps(color)}
            refreshing={live.busy}
            onRefresh={live.onReload}
          />
        }
        contentContainerStyle={[
          styles.list,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}>
        <View style={styles.search}>{search}</View>
        {sections.map(sec => (
          <View key={sec.title} style={styles.zone}>
            <SectionHeader title={sec.title} meta={s.zoneCount(sec.data.length)} />
            <CardFlow>
              {sec.data.map(item => (
                <View key={item.id}>{card(item)}</View>
              ))}
            </CardFlow>
          </View>
        ))}
      </ScrollView>
    );
  }

  return (
    <SectionList<Rack>
      style={styles.root}
      sections={sections}
      keyExtractor={item => item.id}
      initialNumToRender={12}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      stickySectionHeadersEnabled={false}
      contentContainerStyle={[
        styles.list,
        contentColumnStyle(contentMax),
        {paddingHorizontal: gutter, paddingBottom: space.x6},
      ]}
      ListHeaderComponent={<View style={styles.search}>{search}</View>}
      renderSectionHeader={({section}) => (
        <SectionHeader
          row
          title={section.title}
          meta={s.zoneCount(section.data.length)}
        />
      )}
      renderItem={({item}) => card(item)}
      refreshControl={
        <RefreshControl
          {...refreshControlProps(color)}
          refreshing={live.busy}
          onRefresh={live.onReload}
        />
      }
    />
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** 16 between the header hairline and the first row (the Screen token). */
  list: {paddingTop: space.x4},
  /** The search field sits on the body column's own 10 gap. */
  search: {marginBottom: layout.cardGap},
  /** One zone group in the landscape column. */
  zone: {marginBottom: space.x3},
});
