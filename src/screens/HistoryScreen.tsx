import {useGo} from '../navigation/go';
import React, {useState} from 'react';
import {RefreshControl, SectionList, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, todayLabel, useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Movement} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  ChipRow,
  EmptyState,
  OfflineState,
  SearchField,
  SectionHeader,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {refreshControlProps, scrollDefaults} from '../platform';
import {hit} from '../utils/search';
import {MoveRowCard} from './inventory/ItemCards';
import {invStrings as s} from './inventory/strings';
import {RackSkeletonCard} from './racks/RackCards';

type Props = NativeStackScreenProps<RootStackParamList, 'History'>;

type Filter = 'all' | 'in' | 'out' | 'adjust';

type DayGroup = {day: string; data: Movement[]};

/**
 * HISTORY — the Stock tab's fourth sub-tab: every movement, newest first.
 *
 * Matched to `18 — List` and its three states in
 * `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/18-*.png`): the search field with NO scan glyph, the
 * All / In / Out / Adjust filter, then the movements grouped by day under a
 * title that reads `Today` or `Yesterday` with the date on the right.
 *
 * `18 — List` puts the filter chips in the list body, not in a toolbar: the
 * field is flush under the sub-tab row and the filter 10 below it, both on
 * the same 20-gutter column as the cards.
 */
export const HistoryScreen = ({navigation, embedded}: Props & {embedded?: boolean}) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const filtering = q.trim() !== '' || filter !== 'all';

  const rows = app.movements.filter(m => {
    if (filter !== 'all' && m.type !== filter) return false;
    return hit(q, m.name, m.barcode, m.rack, m.actor, m.day, m.time);
  });

  const sections: DayGroup[] = rows.reduce((acc: DayGroup[], m) => {
    const last = acc[acc.length - 1];
    if (last && last.day === m.day) last.data.push(m);
    else acc.push({day: m.day, data: [m]});
    return acc;
  }, []);

  const header = embedded ? null : (
    <AppHeader
      title={s.historyTitle}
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

  const search = (
    <SearchField
      value={q}
      onChange={setQ}
      placeholder={s.historySearch}
    />
  );

  const chips = (
    <ChipRow
      items={[
        {label: s.filterAll, value: 'all'},
        {label: s.filterIn, value: 'in'},
        {label: s.filterOut, value: 'out'},
        {label: s.filterAdjust, value: 'adjust'},
      ]}
      selected={filter}
      onSelect={v => setFilter(v as Filter)}
    />
  );

  if (!app.can('view_history')) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon="alert-triangle"
          title={s.notAllowedTitle}
          body={s.notAllowedBody}
        />
      </View>
    );
  }

  // `18 — No internet` keeps the field and the filter, then the offline card.
  if (rows.length === 0 && live.failed) {
    return (
      <View style={styles.root}>
        {header}
        <View style={[styles.head, {paddingHorizontal: gutter}]}>
          {search}
          {chips}
        </View>
        <OfflineState
          synced={live.syncedAt ? s.synced(live.clock) : s.notSynced}
          onRetry={live.onReload}
          title={s.offlineTitle}
        />
      </View>
    );
  }

  if (rows.length === 0 && live.busy) {
    return (
      <View style={styles.root}>
        {header}
        <SectionList
          sections={[{day: '', data: []}]}
          keyExtractor={() => 'loading'}
          {...scrollDefaults}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={[
            styles.list,
            {paddingHorizontal: gutter, paddingBottom: space.x6},
          ]}
          ListHeaderComponent={
            <View style={[styles.head, styles.listHead]}>
              {search}
              {chips}
            </View>
          }
          renderItem={() => <RackSkeletonCard />}
          refreshControl={
            <RefreshControl
              {...refreshControlProps(color)}
              refreshing={live.busy}
              onRefresh={live.onReload}
            />
          }
        />
      </View>
    );
  }

  if (rows.length === 0) {
    return (
      <View style={styles.root}>
        {header}
        <View style={[styles.head, {paddingHorizontal: gutter}]}>
          {search}
          {chips}
        </View>
        <EmptyState
          icon="history"
          title={filtering ? s.noMatchTitle : s.noMovesTitle}
        />
      </View>
    );
  }

  return (
    <SectionList<Movement>
      style={styles.root}
      sections={sections}
      keyExtractor={m => String(m.id)}
      initialNumToRender={8}
      windowSize={7}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      stickySectionHeadersEnabled={false}
      contentContainerStyle={[
        styles.list,
        {paddingHorizontal: gutter, paddingBottom: space.x6},
      ]}
      onEndReached={() => {
        if (app.hasMoreHistory && !app.loadingMore) {
          void app.loadMoreMovements().then(err => {
            if (err) app.say(err);
          });
        }
      }}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        <View style={[styles.head, styles.listHead]}>
          {search}
          {chips}
          {/*
            The frame's `18 — List` says nothing about a partial search, but the
            store only ever holds the loaded page: when the user is filtering,
            the caption is what tells them the list is not the whole history.
          */}
          {filtering ? (
            <T v="caption" color="secondary">
              {s.searchingLoaded}
            </T>
          ) : null}
        </View>
      }
      ListFooterComponent={
        app.loadingMore ? (
          <T v="caption" color="secondary" style={styles.footer}>
            {s.loadingMore}
          </T>
        ) : null
      }
      renderSectionHeader={({section}) => {
        const title = dayTitle(section.day);
        return (
          <SectionHeader
            row
            title={title}
            meta={title === section.day ? undefined : section.day}
          />
        );
      }}
      renderItem={({item: m}) => (
        <MoveRowCard
          title={m.name}
          caption={s.actorTime(m.actor, m.time)}
          direction={moveTypeLabel(m.type)}
          tone={m.type === 'out' ? 'out' : m.type === 'adjust' ? 'warn' : 'in'}
          rack={m.rack}
          qty={moveQtyLabel(m)}
          onPress={() => go('MoveDetail', {id: m.id})}
        />
      )}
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

/**
 * `18 — List` titles a group `Today` or `Yesterday` and puts the DATE on the
 * right of the same row, so the reader never has to work it out from the day
 * stamp alone. Anything older keeps its own stamp as the title.
 */
const dayTitle = (day: string) => {
  const today = todayLabel();
  if (day === today) return s.today;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return day === stampOf(y) ? s.yesterday : day;
};

const stampOf = (d: Date) =>
  `${d.getDate()} ${
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][
      d.getMonth()
    ]
  }`;

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** 16 between the header hairline and the first row (the Screen token). */
  list: {paddingTop: space.x4},
  /** The field and the filter are one 10-gapped column, flush under the row. */
  head: {gap: layout.cardGap},
  /** As a list header it also carries the 10 that separates it from the rows. */
  listHead: {paddingBottom: layout.cardGap},
  footer: {paddingTop: space.x3},
});