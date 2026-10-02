import {useGo} from '../navigation/go';
import React, {useState} from 'react';
import {
  RefreshControl,
  SectionList,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveTypeLabel, todayLabel, useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Movement} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Card,
  ChipRow,
  EmptyState,
  Pill,
  Row,
  SearchField,
  Skeleton,
  Toolbar,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {hit} from '../utils/search';
import {scrollDefaults} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'History'>;

type Filter = 'all' | 'in' | 'out' | 'adjust';

type DayGroup = {title: string; data: Movement[]};

const pillTone = (type: Movement['type']) =>
  type === 'out' ? ('out' as const) : type === 'adjust' ? ('neutral' as const) : ('in' as const);

/** Inventory — History. List screen: filters in Toolbars, no BottomBar. */
export const HistoryScreen = ({navigation, embedded}: Props & {embedded?: boolean}) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [mine, setMine] = useState(false);
  const filtering = q.trim() !== '' || filter !== 'all' || mine;

  if (!app.can('view_history')) {
    return (
      <View style={styles.root}>
        {embedded ? null : (
          <AppHeader title="History" onBack={() => navigation.goBack()} />
        )}
        <EmptyState
          icon="alert-triangle"
          title="Not allowed"
          body="You do not have view_history."
        />
      </View>
    );
  }

  const rows = app.movements.filter(m => {
    if (filter !== 'all' && m.type !== filter) return false;
    if (mine && m.actor !== app.me?.name) return false;
    return hit(q, m.name, m.barcode, m.rack, m.actor, m.day, m.time);
  });

  const sections: DayGroup[] = rows.reduce((acc: DayGroup[], m) => {
    const last = acc[acc.length - 1];
    if (last && last.title === m.day) last.data.push(m);
    else acc.push({title: m.day, data: [m]});
    return acc;
  }, []);

  const today = todayLabel();
  const todayIn = rows.filter(m => m.day === today && m.type === 'in').length;
  const todayOut = rows.filter(m => m.day === today && m.type === 'out').length;

  return (
    <View style={styles.root}>
      {embedded ? null : (
        <AppHeader
          title="History"
          sub={`Today ${todayIn} in · ${todayOut} out`}
          onBack={() => navigation.goBack()}
          syncState={
            live.busy
              ? {kind: 'syncing'}
              : live.failed
                ? {kind: 'offline', onRetry: live.onReload}
                : {kind: 'live', clock: live.clock}
          }
        />
      )}
      <Toolbar>
        <View style={styles.toolbarCol}>
          <SearchField
            value={q}
            onChange={setQ}
            placeholder="Search name, barcode, rack or person"
          />
          <ChipRow
            items={[
              {label: 'All', value: 'all'},
              {label: 'In', value: 'in'},
              {label: 'Out', value: 'out'},
              {label: 'Adjust', value: 'adjust'},
              ...(mine ? [{label: 'Mine', value: 'mine'}] : []),
            ]}
            selected={mine ? 'mine' : filter}
            onSelect={v => {
              if (v === 'mine') {
                setMine(m => !m);
                return;
              }
              setFilter(v as Filter);
            }}
          />
        </View>
      </Toolbar>
      {app.loadingMore ? (
        <View style={styles.loading}>
          <Skeleton h={24} />
          <Skeleton h={24} />
        </View>
      ) : null}
      <SectionList<Movement>
        sections={sections}
        keyExtractor={m => String(m.id)}
        initialNumToRender={8}
        windowSize={7}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[
          styles.listContent,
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
          filtering ? (
            <T v="caption" color="secondary">
              Searching loaded rows only · scroll for more
            </T>
          ) : null
        }
        ListFooterComponent={
          app.loadingMore ? (
            <T v="caption" color="secondary">
              Loading more…
            </T>
          ) : null
        }
        ListEmptyComponent={
          <EmptyState
            icon="history"
            title="No movements match"
            body="Try another filter, or clear the search."
          />
        }
        renderSectionHeader={({section}) => (
          <T v="label" color="secondary" style={styles.sectionLabel}>
            {section.title}
          </T>
        )}
        renderItem={({item: m}) => (
          <Card
            gapless
            onPress={() => go('MoveDetail', {id: m.id})}>
            <Row
              leading={<Pill text={moveTypeLabel(m.type)} tone={pillTone(m.type)} />}
              title={`${m.before} → ${m.after} · ${m.name}`}
              sub={`${m.rack} · ${m.actor} · ${m.time}`}
            />
          </Card>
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
  toolbarCol: {flex: 1, minWidth: 0, gap: space.x2},
  loading: {paddingHorizontal: 16, paddingTop: 8, gap: 8},
  listContent: {paddingTop: space.x2},
  sectionLabel: {paddingTop: space.x4, paddingBottom: space.x2},
  group: {gap: space.x3},
});