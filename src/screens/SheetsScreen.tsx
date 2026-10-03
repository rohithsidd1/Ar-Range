import {useGo} from '../navigation/go';
import React, {useCallback, useEffect, useState} from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {stamp} from '../store/persist';
import {ageLabel, draftAgeMinutes, isStaleDraft} from '../store/selectors';
import type {Sheet} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  BottomSheet,
  BottomSheetAction,
  ChipRow,
  EmptyState,
  OfflineState,
  SearchField,
  SectionHeader,
  Skeleton,
  Stack,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {refreshControlProps} from '../platform';
import {hit} from '../utils/search';
import {FreePickersCard, SheetListCard} from './sheets/SheetCard';
import {sheetsStrings as s} from './sheets/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'Sheets'>;

type BoardChip = 'all' | 'in' | 'out' | 'mine' | 'needs' | 'desk';

const chipForParam = (
  filter: 'in' | 'out' | 'mine' | undefined,
): BoardChip => {
  if (filter === 'in' || filter === 'out' || filter === 'mine') return filter;
  return 'all';
};

/**
 * Staff shell — Sheets board. Matched to the `22 — *` frames in
 * `design/pages/05-staff-sheets-stock.html` (renders:
 * `design/renders/step7/22-*.png`): header + filled round plus, the search
 * field, the chip filter, the free-pickers strip, then one bordered card per
 * sheet grouped under a SectionHeader carrying the group count.
 *
 * The `filter` route param still selects the opening chip, so the Home rows
 * keep working.
 */
export const SheetsScreen = ({route}: Props) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [chip, setChip] = useState<BoardChip>(chipForParam(route.params?.filter));
  const [q, setQ] = useState('');
  const [newOpen, setNewOpen] = useState(false);

  useEffect(() => {
    setChip(chipForParam(route.params?.filter));
  }, [route.params?.filter]);

  const live = useLiveReload(true, 'sheets');
  const me = app.me;
  const derived = app.derived;

  const captionFor = useCallback(
    (sh: Sheet): string => {
      const d = derived(sh);
      const lines = `${d.totalLines} ${s.lines(d.totalLines)}`;
      // Drafts and unassigned sheets are read by age; everything else by who
      // holds them. The frames do both.
      if (sh.status === 'draft' || sh.status === 'open') {
        return `${lines}, ${ageLabel(draftAgeMinutes(sh))}`;
      }
      return `${sh.assignedToName || sh.createdByName}, ${lines}`;
    },
    [derived],
  );

  if (!me) return null;

  const matchChip = (sh: Sheet): boolean => {
    if (chip === 'in') return sh.type === 'in';
    if (chip === 'out') return sh.type === 'out';
    if (chip === 'mine') return sh.createdBy === me.id;
    if (chip === 'needs') return sh.status === 'open';
    if (chip === 'desk') return sh.type === 'out' && sh.status === 'picked';
    return true;
  };
  const matchQuery = (sh: Sheet): boolean => {
    if (!q.trim()) return true;
    return hit(
      q,
      sh.number,
      sh.createdByName,
      sh.assignedToName || '',
      ...sh.lines.map(l => l.rackCode),
      ...sh.lines.map(l => l.skuName),
    );
  };

  const visible = app.sheets.filter(sh => matchChip(sh) && matchQuery(sh));
  const inVisible = (pred: (sh: Sheet) => boolean) => visible.filter(pred);
  const canSeeAllDrafts = app.can('manage_users') || app.can('approve_catalog');
  const today = stamp().day;

  const drafts = inVisible(sh => sh.status === 'draft').filter(sh =>
    canSeeAllDrafts ? true : sh.createdBy === me.id,
  );
  const needsPicker = inVisible(sh => sh.status === 'open');
  const inProgress = inVisible(
    sh => sh.status === 'in_progress' || sh.status === 'assigned',
  );
  const atDesk = inVisible(sh => sh.type === 'out' && sh.status === 'picked');
  const doneToday = inVisible(
    sh => sh.status === 'completed' && stamp(new Date(sh.completedAt ?? sh.updatedAt)).day === today,
  );

  const sections = [
    {title: s.drafts, rows: drafts},
    {title: s.needsPicker, rows: needsPicker},
    {title: s.inProgress, rows: inProgress},
    {title: s.desk, rows: atDesk},
    {title: s.doneToday, rows: doneToday},
  ].filter(sec => sec.rows.length > 0);

  const pickerNames = app.pickers.map(p => ({
    key: p.userId,
    initial: (p.name.trim()[0] ?? '?').toUpperCase(),
    free: p.activeSheetId == null,
    sheet: p.activeSheetNumber || '',
  }));

  const card = (sh: Sheet) => (
    <SheetListCard
      sheet={sh.type}
      status={sh.status}
      number={sh.number}
      caption={captionFor(sh)}
      units={derived(sh).totalUnits}
      problem={app.issues.some(i => i.sheetId === sh.id && i.status === 'open')}
      stale={isStaleDraft(sh)}
      go={() => go('SheetDetail', {id: sh.id})}
    />
  );

  const syncState = live.busy
    ? {kind: 'syncing' as const, label: s.syncing}
    : live.failed
      ? {kind: 'offline' as const, onRetry: live.onReload, label: s.offline}
      : {kind: 'live' as const, clock: live.clock, label: s.live};

  return (
    <View style={styles.root}>
      <AppHeader
        title={s.title}
        actions={
          app.can('create_sheet')
            ? [{icon: 'plus', label: s.newSheet, onPress: () => setNewOpen(true), filled: true}]
            : undefined
        }
        syncState={syncState}
      />
      <View style={[styles.filters, {paddingHorizontal: gutter}]}>
        <SearchField value={q} onChange={setQ} placeholder={s.search} />
        <ChipRow
          items={[
            {label: s.all, value: 'all'},
            {label: s.in, value: 'in'},
            {label: s.out, value: 'out'},
            {label: s.mine, value: 'mine'},
            {label: `${s.needPicker} ${needsPicker.length}`, value: 'needs'},
            {label: `${s.atDesk} ${atDesk.length}`, value: 'desk'},
          ]}
          selected={chip}
          onSelect={v => setChip(v as BoardChip)}
        />
      </View>

      {live.failed && visible.length === 0 ? (
        <OfflineState
          synced={live.syncedAt ? `${s.synced} ${live.clock}` : s.notSynced}
          onRetry={live.onReload}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="clipboard-list"
          title={q || chip !== 'all' ? s.noMatchTitle : s.emptyTitle}
          body={q || chip !== 'all' ? s.noMatchBody : s.emptyBody}
        />
      ) : live.busy ? (
        <View style={[styles.skeleton, {paddingHorizontal: gutter}]}>
          {[0, 1, 2].map(i => (
            <Skeleton key={i} h={106} />
          ))}
        </View>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              {...refreshControlProps(color)}
              refreshing={live.busy}
              onRefresh={live.onReload}
            />
          }
          contentContainerStyle={styles.body}>
          {pickerNames.length > 0 ? (
            <View style={{paddingHorizontal: gutter}}>
              <FreePickersCard names={pickerNames} tone="ok" />
            </View>
          ) : null}
          {sections.map(sec => (
            <View key={sec.title} style={{paddingHorizontal: gutter}}>
              <SectionHeader title={sec.title} meta={`${sec.rows.length}`} />
              <Stack gap="x3">
                {sec.rows.map(row => (
                  <View key={row.id}>{card(row)}</View>
                ))}
              </Stack>
            </View>
          ))}
        </ScrollView>
      )}

      <BottomSheet
        visible={newOpen}
        onClose={() => setNewOpen(false)}
        title={s.newSheet}>
        <BottomSheetAction
          label={s.stockIn}
          onPress={() => {
            setNewOpen(false);
            go('StockIn', {});
          }}
        />
        <BottomSheetAction
          label={s.stockOut}
          onPress={() => {
            setNewOpen(false);
            go('StockOut', {});
          }}
        />
      </BottomSheet>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  filters: {gap: space.x3, paddingBottom: space.x3},
  body: {paddingBottom: space.x6},
  skeleton: {gap: space.x3, paddingTop: space.x2},
});