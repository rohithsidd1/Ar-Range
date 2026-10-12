import {useGo} from '../navigation/go';
import React, {useCallback, useEffect, useState} from 'react';
import {View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';

import type {TabParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {stamp} from '../store/persist';
import {draftAgeMinutes, isStaleDraft} from '../store/selectors';
import type {Sheet} from '../store/types';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {confirm} from '../platform';
import {AppHeader, ChipRow, Screen, SearchField, TertiaryButton} from '../ui/primitives';
import {RailShell, RailSplit, useRailNav} from '../ui/rail';
import {useLayout} from '../ui/responsive';
import {hit} from '../utils/search';
import {SheetListCard} from './sheets/SheetCard';
import {
  chipForParam,
  NewSheetSheet,
  SheetsListBody,
  type BoardChip,
  type SheetsBodyState,
} from './sheets/SheetsListBody';
import {SheetDetailPane} from './sheet/SheetDetailScreen';
import {useStrings} from '../i18n/useStrings';

type Props = BottomTabScreenProps<TabParamList, 'SheetsTab'>;

/**
 * Staff shell — Sheets board. Matched to the `22 — *` frames in
 * `design/pages/05-staff-sheets-stock.html` (renders:
 * `design/renders/step7/22-*.png`): header + filled round plus, the search
 * field, the chip filter, the free-pickers strip, then one bordered card per
 * sheet grouped under a SectionHeader carrying the group count.
 *
 * The `filter` route param still selects the opening chip, so the Home rows
 * keep working.
 *
 * Step 10 adds the two wide arrangements, both of which the export draws and
 * both of which change only where the same cards sit:
 *
 * `22 — Sheets two-pane` (1280 × 800) — nav rail, a 420-wide list pane with
 *   its own header, search and chips, then Sheet detail filling the rest. The
 *   detail pane is the same `SheetDetailScreen` body, given a sheet instead of
 *   a route; a row tap selects it rather than pushing, so no route changes and
 *   nothing is popped off the phone's stack.
 * `22 — Sheets, landscape` (800 × 360) — nav rail, then the cards two-up.
 *
 * Neither is mounted below `isTwoPane` / `isWideLandscape`, so the phone
 * arrangement is the same code it always was.
 */
export const SheetsScreen = ({route}: Props) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {isTwoPane, showRail} = useLayout();
  const rail = useRailNav('sheets');
  const [chip, setChip] = useState<BoardChip>(chipForParam(route.params?.filter));
  const [q, setQ] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  /**
   * The sheet the two-pane detail column shows. `null` means "whatever the
   * board would have open": the first in-progress sheet, else the first card
   * the filters leave — which is the sheet `22 — Sheets two-pane` draws there.
   */
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    setChip(chipForParam(route.params?.filter));
  }, [route.params?.filter]);

  const live = useLiveReload(true, 'sheets');
  const me = app.me;
  const derived = app.derived;

  const captionFor = useCallback(
    (sh: Sheet): string => {
      const d = derived(sh);
      const lines = d.totalLines === 1
        ? `${d.totalLines} ${t('sheetsLineOne')}`
        : t('sheetsLinesFmt', {n: d.totalLines});
      // Drafts and unassigned sheets are read by age; everything else by who
      // holds them. The frames do both.
      if (sh.status === 'draft' || sh.status === 'open') {
        const minutes = draftAgeMinutes(sh);
        const age = minutes < 1 ? t('sheetsJustNow')
          : minutes < 60 ? t('sheetsMinutesAgoFmt', {n: minutes})
            : minutes < 1440 ? t('sheetsHoursAgoFmt', {n: Math.floor(minutes / 60)})
              : t('sheetsDaysAgoFmt', {n: Math.floor(minutes / 1440)});
        return `${lines}, ${age}`;
      }
      return `${sh.assignedToName || sh.createdByName}, ${lines}`;
    },
    [derived, t],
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
  // Round 3 #9: terminal sheets are categorised, not dropped. Completed
  // older than today lands in Done; every cancelled sheet lands in
  // Cancelled. With all five statuses claimed, `sections` is empty only
  // when nothing at all is loaded — the EmptyState can no longer disagree
  // with Home's Recent over a cancelled sheet.
  const done = inVisible(
    sh => sh.status === 'completed' && stamp(new Date(sh.completedAt ?? sh.updatedAt)).day !== today,
  );
  const cancelled = inVisible(sh => sh.status === 'cancelled');

  const sections = [
    {title: t('sheetsDrafts'), rows: drafts},
    {title: t('sheetsNeedsPicker'), rows: needsPicker},
    {title: t('sheetsInProgress'), rows: inProgress},
    {title: t('sheetsDesk'), rows: atDesk},
    {title: t('sheetsDoneToday'), rows: doneToday},
    {title: t('sheetsDone'), rows: done},
    {title: t('sheetsCancelled'), rows: cancelled},
  ].filter(sec => sec.rows.length > 0);

  const pickerNames = app.pickers.map(p => ({
    key: p.userId,
    initial: (p.name.trim()[0] ?? '?').toUpperCase(),
    free: p.activeSheetId == null,
    sheet: p.activeSheetNumber || '',
    name: p.name,
  }));

  const openSheet = (sh: Sheet) => () => {
    // Two panes: the right column is already on screen, so a tap selects.
    // One pane: the row pushes the detail route, exactly as before.
    if (isTwoPane) {
      setPicked(sh.id);
      return;
    }
    go('SheetDetail', {id: sh.id});
  };

  const [deleting, setDeleting] = useState<string | null>(null);
  const canDelete = (sh: Sheet) => sh.status === 'draft' && sh.createdBy === me.id;
  const askDelete = (sh: Sheet) => {
    void (async () => {
      const ok = await confirm({
        title: t('sheetsDeleteDraftTitleFmt', {number: sh.number}),
        body: t('sheetsDeleteDraftBody'),
        ok: t('sheetsDeleteDraft'),
        cancel: t('cancel'),
        destructive: true,
      });
      if (!ok || deleting) return;
      setDeleting(sh.id);
      const err = await app.deleteDraft({sheet: sh.id});
      setDeleting(null);
      if (err) {
        app.say(err);
        return;
      }
      app.say(t('sheetsDeleteDraftDoneFmt', {number: sh.number}));
    })();
  };

  const renderCard = (sh: Sheet) => (
    <>
      <SheetListCard
        sheet={sh.type}
        status={sh.status}
        number={sh.number}
        caption={captionFor(sh)}
        units={derived(sh).totalUnits}
        problem={app.issues.some(i => i.sheetId === sh.id && i.status === 'open')}
        stale={isStaleDraft(sh)}
        backlogged={
          sh.status === 'completed' && sh.lines.some(l => l.status === 'backlogged')
        }
        go={openSheet(sh)}
      />
      {canDelete(sh) ? (
        <View style={styles.draftDelete}>
          <TertiaryButton
            label={t('sheetsDeleteDraft')}
            icon="trash-2"
            destructive
            disabled={deleting != null}
            onPress={() => askDelete(sh)}
          />
        </View>
      ) : null}
    </>
  );

  const syncState = live.busy
    ? {kind: 'syncing' as const, label: t('syncing')}
    : live.failed
      ? {kind: 'offline' as const, onRetry: live.onReload, label: t('sheetsOffline')}
      : {kind: 'live' as const, clock: live.clock, label: t('live')};

  const filtered = !!q.trim() || chip !== 'all';
  const state: SheetsBodyState =
    live.failed && visible.length === 0
      ? 'offline'
      : visible.length === 0
        ? 'empty'
        : live.busy
          ? 'busy'
          : 'ready';

  const header = (
    <AppHeader
      title={t('sheetsTitle')}
      actions={
        app.can('create_sheet')
          ? [{icon: 'plus', label: t('sheetsNewSheet'), onPress: () => setNewOpen(true), filled: true}]
          : undefined
      }
      syncState={syncState}
    />
  );

  // Round 12: the search field and its chips are the shell's **toolbar**, so the
  // 16 above them and the 12 below are `Screen`'s, not this file's padding.
  const filters = (
    <View style={styles.filters}>
      <SearchField value={q} onChange={setQ} placeholder={t('sheetsSearch')} />
      <ChipRow
        items={[
          {label: t('sheetsAll'), value: 'all'},
          {label: t('sheetsIn'), value: 'in'},
          {label: t('sheetsOut'), value: 'out'},
          {label: t('sheetsMine'), value: 'mine'},
          {label: `${t('sheetsNeedPicker')} ${needsPicker.length}`, value: 'needs'},
          {label: `${t('sheetsAtDesk')} ${atDesk.length}`, value: 'desk'},
        ]}
        selected={chip}
        onSelect={v => setChip(v as BoardChip)}
      />
    </View>
  );

  const list = (
    <SheetsListBody
      state={state}
      sections={sections}
      pickerNames={pickerNames}
      empty={
        filtered
          ? {title: t('sheetsNoMatchTitle'), body: t('sheetsNoMatchBody')}
          : {title: t('sheetsEmptyTitle'), body: t('sheetsEmptyBody')}
      }
      offlineSynced={live.syncedAt ? `${t('synced')} ${live.clock}` : t('notSynced')}
      busy={live.busy}
      onRetry={live.onReload}
      onRefresh={live.onReload}
      renderCard={renderCard}
    />
  );

  const newSheetSheet = (
    <NewSheetSheet
      visible={newOpen}
      title={t('sheetsNewSheet')}
      stockIn={t('sheetsStockIn')}
      stockOut={t('sheetsStockOut')}
      onClose={() => setNewOpen(false)}
      onStockIn={() => {
        setNewOpen(false);
        go('StockIn', {});
      }}
      onStockOut={() => {
        setNewOpen(false);
        go('StockOut', {});
      }}
    />
  );

  // The shell is `Screen`: the header arrives in its `header` slot and the
  // board's body is the shell's own flex column, so the header hairline and the
  // toolbar are spaced by the primitive rather than by this file.
  const board = (
    <Screen header={header} toolbar={filters} scroll={false}>
      {list}
    </Screen>
  );

  const selected = app.sheetById(picked ?? (inProgress[0] ?? visible[0])?.id ?? '');

  if (isTwoPane) {
    return (
      <View style={styles.root}>
        <RailSplit
          {...rail}
          list={board}
          // The chevron on the detail header returns to the board root, which
          // is the one thing in the arrangement that is still a route.
          children={
            selected ? (
              <SheetDetailPane sheet={selected} onBack={() => go('Sheets')} />
            ) : null
          }
        />
        {newSheetSheet}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {showRail ? <RailShell {...rail}>{board}</RailShell> : board}
      {newSheetSheet}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** The wide arrangements put the list in a pane of its own. */
  paneRoot: {flex: 1, minWidth: 0},
  /**
   * The search field and the chip row, and NOTHING else — the 16 above them and
   * the 12 below are the shell toolbar's, which is the whole point of handing
   * them to it. This row used to add `paddingBottom: space.x3` as well, so the
   * free-pickers strip below sat 24 down where `22 — All` measures 10 (the chip
   * pills end at 188, the strip's border is at 198).
   */
  filters: {gap: space.x3},
  draftDelete: {paddingTop: space.x2},
});
