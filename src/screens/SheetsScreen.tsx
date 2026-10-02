import {useGo} from '../navigation/go';
import React, {useCallback, useEffect, useState} from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {clockLabel, useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {stamp} from '../store/persist';
import {ageLabel, draftAgeMinutes, isStaleDraft} from '../store/selectors';
import type {Sheet} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {
  AppHeader,
  Card,
  ChipRow,
  EmptyState,
  Pill,
  SearchField,
  SectionHeader,
  Stack,
  TextButton,
  Toolbar,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Sheets'>;

type BoardChip = 'all' | 'in' | 'out' | 'mine' | 'needs' | 'desk';

const chipForParam = (
  filter: 'in' | 'out' | 'mine' | undefined,
): BoardChip => {
  if (filter === 'in' || filter === 'out' || filter === 'mine') return filter;
  return 'all';
};

const atTime = (iso: string | null): string => {
  if (!iso) return '';
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return '';
  return clockLabel(ms);
};

const atDay = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return stamp(d).day;
};

/** Sheets board — a list screen: no BottomBar, no header CTA. */
export const SheetsScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [chip, setChip] = useState<BoardChip>(
    chipForParam(route.params?.filter),
  );
  const [q, setQ] = useState('');
  const [showEarlier, setShowEarlier] = useState(false);

  useEffect(() => {
    setChip(chipForParam(route.params?.filter));
  }, [route.params?.filter]);

  const live = useLiveReload(true, 'sheets');
  const me = app.me;
  const derived = app.derived;

  const sheetCard = useCallback(
    (s: Sheet) => {
      const d = derived(s);
      const pendingRacks = [
        ...new Set(
          s.lines.filter(l => l.status === 'pending').map(l => l.rackCode),
        ),
      ];
      const rackBit =
        pendingRacks.slice(0, 3).join(', ') +
        (pendingRacks.length > 3 ? ` +${pendingRacks.length - 3}` : '');
      const hasIssue = app.issues.some(
        i => i.sheetId === s.id && i.status === 'open',
      );
      return (
        <Card
          emphasis={s.type === 'out' ? 'out' : 'in'}
          gapless
          onPress={() => go('SheetDetail', {id: s.id})}>
          <View style={styles.cardRow}>
            <View style={styles.cardMain}>
              <T v="h2" numberOfLines={1}>
                {s.number}
              </T>
              <T v="caption" color="secondary">
                {`${d.totalLines} ${
                  d.totalLines === 1 ? 'line' : 'lines'
                } · ${d.totalUnits} units${rackBit ? ` · ${rackBit}` : ''}`}
              </T>
              <T v="caption" color="secondary">
                {`by ${s.createdByName} · ${atTime(s.createdAt)} · started ${ageLabel(
                  draftAgeMinutes(s),
                )}`}
              </T>
            </View>
            <Stack gap="x2" style={styles.cardSide}>
              <Stack gap="x2" direction="row">
                <Pill
                  text={
                    s.status === 'in_progress'
                      ? 'In progress'
                      : s.status === 'picked'
                        ? 'Picked'
                        : s.status === 'completed'
                          ? 'Completed'
                          : s.status === 'cancelled'
                            ? 'Cancelled'
                            : s.status === 'assigned'
                              ? 'Assigned'
                              : s.status === 'open'
                                ? 'Open'
                                : 'Draft'
                  }
                  tone={
                    s.status === 'picked'
                      ? 'out'
                      : s.status === 'in_progress' || s.status === 'completed'
                        ? 'in'
                        : s.status === 'cancelled'
                          ? 'bad'
                          : 'neutral'
                  }
                />
                {isStaleDraft(s) ? <Pill text="Stale" tone="warn" /> : null}
                {hasIssue ? <Icon name="alert-triangle" size={20} color={color.accent} /> : null}
              </Stack>
              <T v="caption" color="secondary" numberOfLines={1}>
                {s.assignedToName || '—'}
              </T>
            </Stack>
          </View>
        </Card>
      );
    },
    [derived, app.issues, color, go, styles],
  );

  if (!me) return null;

  const today = stamp().day;
  const canSeeAllDrafts = app.can('manage_users') || app.can('approve_catalog');

  const matchChip = (s: Sheet): boolean => {
    if (chip === 'in') return s.type === 'in';
    if (chip === 'out') return s.type === 'out';
    if (chip === 'mine') return s.createdBy === me.id;
    if (chip === 'needs') return s.status === 'open';
    if (chip === 'desk') return s.type === 'out' && s.status === 'picked';
    return true;
  };

  const matchQuery = (s: Sheet): boolean => {
    if (!q.trim()) return true;
    return hit(
      q,
      s.number,
      s.createdByName,
      s.assignedToName || '',
      ...s.lines.map(l => l.rackCode),
      ...s.lines.map(l => l.skuName),
    );
  };

  const visible = app.sheets.filter(s => matchChip(s) && matchQuery(s));
  const inVisible = (pred: (s: Sheet) => boolean) => visible.filter(pred);

  const drafts = inVisible(s => s.status === 'draft').filter(s =>
    canSeeAllDrafts ? true : s.createdBy === me.id,
  );
  const open = inVisible(s => s.status === 'open');
  const assigned = inVisible(s => s.status === 'assigned');
  const inProgress = inVisible(s => s.status === 'in_progress');
  const atDesk = inVisible(s => s.type === 'out' && s.status === 'picked');
  const doneToday = inVisible(
    s => s.status === 'completed' && atDay(s.completedAt) === today,
  );
  const cancelledToday = inVisible(
    s => s.status === 'cancelled' && atDay(s.cancelledAt) === today,
  );
  const earlier = inVisible(
    s =>
      (s.status === 'completed' || s.status === 'cancelled') &&
      atDay(s.status === 'completed' ? s.completedAt : s.cancelledAt) !== today,
  );

  const sections = [
    {title: 'Drafts', rows: drafts},
    {title: 'Needs a picker', rows: open},
    {title: 'Assigned', rows: assigned},
    {title: 'In progress', rows: inProgress},
    {title: 'At the desk', rows: atDesk},
    {title: 'Done today', rows: doneToday},
    {title: 'Cancelled today', rows: cancelledToday},
  ].filter(s => s.rows.length > 0);

  const header = (
    <View style={{paddingHorizontal: gutter}}>
      {app.can('assign_sheet') ? (
        <View>
          <SectionHeader title="Pickers" />
          {app.pickers.length === 0 ? (
            <T v="body" color="secondary">
              No pickers yet. Ask your manager to create one.
            </T>
          ) : (
            <Stack gap="x2" direction="row" style={styles.pickerStrip}>
              {app.pickers.map(p => {
                const free = p.activeSheetId == null;
                return (
                  <Pill
                    key={p.userId}
                    text={
                      free
                        ? `${p.name} · free`
                        : `${p.name} · ${p.activeSheetNumber || 'busy'}`
                    }
                    tone={free ? 'ok' : 'neutral'}
                  />
                );
              })}
            </Stack>
          )}
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <AppHeader
        title="Sheets"
        sub={`${app.activeSheets().length} active`}
        onBack={() => navigation.goBack()}
        syncState={
          live.busy
            ? {kind: 'syncing'}
            : live.failed
              ? {kind: 'offline', onRetry: live.onReload}
              : {kind: 'live', clock: live.clock}
        }
      />
      <Toolbar>
        <Stack gap="x2" style={styles.toolbarInner}>
          <SearchField
            value={q}
            onChange={setQ}
            placeholder="Number, creator, picker, rack or item"
          />
          <ChipRow
            items={[
              {label: 'All', value: 'all'},
              {label: 'IN', value: 'in'},
              {label: 'OUT', value: 'out'},
              {label: 'Mine', value: 'mine'},
              {label: 'Needs picker', value: 'needs'},
              {label: 'At desk', value: 'desk'},
            ]}
            selected={chip}
            onSelect={v => setChip(v as BoardChip)}
          />
        </Stack>
      </Toolbar>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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
        contentContainerStyle={{paddingBottom: space.x6}}>
        {header}
        {sections.length === 0 && earlier.length === 0 ? (
          <EmptyState
            icon="clipboard-list"
            title={q || chip !== 'all' ? 'No sheets match' : 'No sheets yet'}
            body={
              q || chip !== 'all'
                ? 'Try another filter, or clear the search.'
                : 'Create one from Stock In or Stock Out.'
            }
          />
        ) : null}
        {sections.map(s => (
          <View key={s.title} style={{paddingHorizontal: gutter}}>
            <SectionHeader title={s.title} meta={`${s.rows.length}`} />
            <Stack gap="x3">
              {s.rows.map(row => sheetCard(row))}
            </Stack>
          </View>
        ))}
        {earlier.length > 0 ? (
          <View style={{paddingHorizontal: gutter}}>
            <SectionHeader title="Earlier" meta={`${earlier.length}`} />
            {showEarlier ? (
              <Stack gap="x3">
                {earlier.map(row => sheetCard(row))}
              </Stack>
            ) : (
              <Card>
                <TextButton
                  label={`Show ${earlier.length} earlier`}
                  onPress={() => setShowEarlier(true)}
                />
              </Card>
            )}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  toolbarInner: {flex: 1, minWidth: 0},
  pickerStrip: {flexWrap: 'wrap' as const},
  cardRow: {flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space.x3},
  cardMain: {flex: 1, minWidth: 0, gap: space.x1},
  cardSide: {alignItems: 'flex-end' as const, maxWidth: '40%' as const},
});
