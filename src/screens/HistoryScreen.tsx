import {useGo} from '../navigation/go';
import React, {useState} from 'react';
import {RefreshControl, SectionList, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, todayLabel, useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {yesterdayLabel} from '../store/persist';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Movement} from '../store/types';
import {useTheme, useThemedStyles} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  ChipRow,
  EmptyState,
  OfflineState,
  Screen,
  SearchField,
  SectionHeader,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {refreshControlProps, scrollDefaults} from '../platform';
import {hit} from '../utils/search';
import {MoveRowCard} from './inventory/ItemCards';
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
  const t = useStrings();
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
      title={t('invHistoryTitle')}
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
        value={q}
        onChange={setQ}
        placeholder={t('invHistorySearch')}
      />
    </View>
  );

  const chips = (
    <ChipRow
      items={[
        {label: t('invFilterAll'), value: 'all'},
        {label: t('invFilterIn'), value: 'in'},
        {label: t('invFilterOut'), value: 'out'},
        {label: t('invFilterAdjust'), value: 'adjust'},
      ]}
      selected={filter}
      onSelect={v => setFilter(v as Filter)}
    />
  );

  if (!app.can('view_history')) {
    return (
      <Screen list embedded={embedded} header={header}>
        <EmptyState
          icon="alert-triangle"
          title={t('invNotAllowedTitle')}
          body={t('invNotAllowedBody')}
        />
      </Screen>
    );
  }

  // `18 — No internet` keeps the field and the filter, then the offline card.
  if (rows.length === 0 && live.failed) {
    return (
      <Screen list embedded={embedded} header={header}>
        <View style={styles.head}>
          {search}
          {chips}
        </View>
        <OfflineState
          synced={live.syncedAt ? t('invSyncedFmt', {clock: live.clock}) : t('notSynced')}
          onRetry={live.onReload}
          title={t('noInternet')}
        />
      </Screen>
    );
  }

  if (rows.length === 0 && live.busy) {
    return (
      <Screen
        list
        embedded={embedded}
        header={header}
        contentPadding={{horizontal: gutter, bottom: space.x6}}>
        <SectionList
          sections={[{day: '', data: []}]}
          keyExtractor={() => 'loading'}
          {...scrollDefaults}
          stickySectionHeadersEnabled={false}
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
      </Screen>
    );
  }

  if (rows.length === 0) {
    return (
      <Screen list embedded={embedded} header={header}>
        <View style={styles.head}>
          {search}
          {chips}
        </View>
        <EmptyState
          icon="history"
          title={filtering ? t('invNoMatchTitle') : t('invNoMovesTitle')}
        />
      </Screen>
    );
  }

  // Round 12: `Screen` is the shell and hands its padding (16 under the header
  // hairline, the gutter, the bottom) to the list's content container — a
  // virtualised list cannot take it on a wrapper.
  return (
    <Screen
      list
      embedded={embedded}
      header={header}
      contentPadding={{horizontal: gutter, bottom: space.x6}}>
      <SectionList<Movement>
        style={styles.listFlex}
        sections={sections}
        keyExtractor={m => String(m.id)}
        initialNumToRender={8}
        windowSize={7}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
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
              {t('invSearchingLoaded')}
            </T>
          ) : null}
        </View>
      }
      ListFooterComponent={
        app.loadingMore ? (
          <T v="caption" color="secondary" style={styles.footer}>
            {t('invLoadingMore')}
          </T>
        ) : null
      }
      renderSectionHeader={({section}) => {
        const title = dayTitle(section.day, t);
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
          caption={t('invActorTimeFmt', {actor: m.actor, time: m.time})}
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
    </Screen>
  );
};

/**
 * `18 — List` titles a group `Today` or `Yesterday` and puts the DATE on the
 * right of the same row, so the reader never has to work it out from the day
 * stamp alone. Anything older keeps its own stamp as the title. Day words
 * come from the keys; the stamp itself is Intl-formatted (see persist).
 */
const dayTitle = (day: string, t: (key: string) => string) => {
  if (day === todayLabel()) return t('today');
  return day === yesterdayLabel() ? t('yesterday') : day;
};

const makeStyles = () => ({
  /** The field’s own 16 above it; see the note at its call site. */
    searchTop: {paddingTop: space.x4},
  /** The list fills the space under the header, in normal flow. */
  listFlex: {flex: 1},
  /** The field and the filter are one 10-gapped column, flush under the row. */
  head: {gap: layout.cardGap},
  /** As a list header it also carries the 10 that separates it from the rows. */
  listHead: {paddingBottom: layout.cardGap},
  footer: {paddingTop: space.x3},
});