import {useGo} from '../../navigation/go';
import React, {useCallback, useState} from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import {useLiveReload} from '../../store/useCloudRefresh';
import {sheetActions} from '../../store/selectors';
import type {Sheet, SheetEvent} from '../../store/types';
import {bottomClearance, refreshControlProps, scrollDefaults, useEdges} from '../../platform';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  AppHeader,
  Banner,
  Card,
  EmptyState,
  Pill,
  SectionHeader,
  Stack,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {SheetActions, SheetBlockedBanner} from './SheetActions';
import {SheetLineRow} from './SheetLines';
import {SheetTimeline} from './SheetTimeline';
import {AssignSheetSheet, CancelSheetSheet} from './SheetSheets';
import {useSheetActions} from './useSheetActions';
import {atTime, statusLabel, statusTone, type Props} from './shared';

/**
 * Staff shell — Sheet detail. Matched to the `23 — *` frames in
 * `design/pages/05-staff-sheets-stock.html` (renders:
 * `design/renders/step7/23-*.png`).
 *
 * The inverted header carries everything identity: the number, the direction
 * pill and status tag, who holds it, and the unit count. The body is the
 * lines, then the timeline; the actions live in the bottom bar. There is no
 * identity card and no Lines/Done/Units stat row — the frames draw neither.
 *
 * Behaviour is unchanged: the same store actions, the same selector table
 * for which action is primary, and the same sheets for assign and cancel.
 */
/** Looks the sheet up and hands the body a real one — the hook below never
 *  runs for a sheet that is not visible to this user. */
export const SheetDetailScreen = (props: Props) => {
  const app = useAppData();
  const sheet = app.sheetById(props.route.params.id);
  if (!sheet) return <SheetNotFound onBack={props.navigation.goBack} />;
  return <SheetDetailPane sheet={sheet} onBack={props.navigation.goBack} />;
};

const SheetNotFound = ({onBack}: {onBack: () => void}) => {
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
  <View style={styles.root}>
    {/* Round 3 #6: via AppHeader, which owns the top inset once — a bare
        InvertedHeader defaults the inset to 0 and submerges under the bar. */}
     <AppHeader variant="inverted" title={t('sheetNotFoundTitle')} onBack={onBack} />
    <EmptyState
      icon="circle-alert"
       title={t('sheetNotFoundTitle')}
       body={t('sheetNotFoundBody')}
    />
  </View>
  );
};

/**
 * The whole detail screen as one component, so `22 — Sheets two-pane` can put
 * it in the right column beside the list. The back target is a prop rather than
 * `navigation.goBack` because in the two-pane arrangement there is nothing to
 * pop: the chevron clears the selection and the list comes back. Nothing else
 * about the screen differs between the two hosts — same header, same body,
 * same actions, same sheets.
 */
export const SheetDetailPane = ({
  sheet,
  onBack,
}: {
  sheet: Sheet;
  onBack: () => void;
}) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const edges = useEdges();
  const [events, setEvents] = useState<SheetEvent[] | null>(null);
  const sheetId = sheet.id;
  const live = useLiveReload(true, 'sheets');

  const loadEvents = useCallback(async () => {
    const res = await app.fetchSheetEvents(sheetId);
    if (typeof res === 'string') {
      app.say(res);
      return;
    }
    setEvents(res);
  }, [app, sheetId]);

  useFocusEffect(
    useCallback(() => {
      void loadEvents();
    }, [loadEvents]),
  );

  const d = app.derived(sheet);
  const actions = sheetActions(sheet, app.me, app.can);
  const openIssues = app.issues.filter(i => i.sheetId === sheet.id && i.status === 'open');
  const backlogById = new Map(app.backlog.map(b => [b.id, b]));
  const backlogBySourceLine = new Map(app.backlog.map(b => [b.sourceLineId, b]));
  const deskNoteFor = (line: Sheet['lines'][number]): string | null => {
    if (line.status === 'backlogged') {
      const item = backlogBySourceLine.get(line.id);
      return t('sheetToDeskFmt', {n: item?.qtyUnits ?? line.qtyUnits});
    }
    if (line.backlogItemId) {
      const item = backlogById.get(line.backlogItemId);
      return t('sheetFromDeskFmt', {number: item?.sourceSheetNumber ?? ''});
    }
    return null;
  };
  const hasBacklog =
    sheet.status === 'completed' &&
    sheet.lines.some(l => l.status === 'backlogged');
  const pickers = app.pickers.filter(p => p.userId !== sheet.assignedTo);
  const blocked = actions.find(a => a.key === 'cancel' && a.disabled && a.caption);

  const afterAction = async () => {
    const err = await app.refreshSheets();
    if (err) app.say(err);
    await loadEvents();
  };

  const {
    busy,
    cancelOpen,
    assignOpen,
    notice,
    setCancelOpen,
    setAssignOpen,
    doAssign,
    doCancel,
    runAction,
  } = useSheetActions(sheet, sheet.number, go, afterAction);

  const holder = sheet.assignedToName ?? sheet.createdByName;
  const meta = sheet.pickedAt
     ? `${holder}, ${t('sheetPicked')} ${atTime(sheet.pickedAt)}`
    : sheet.startedAt
       ? `${holder}, ${t('sheetSince')} ${atTime(sheet.startedAt)}`
      : `${holder}, ${atTime(sheet.createdAt)}`;

  return (
    <View style={styles.root}>
      {/* Round 3 #6: via AppHeader, which owns the top inset once — a bare
          InvertedHeader defaults the inset to 0 and submerges under the bar. */}
      <AppHeader
        variant="inverted"
        title={sheet.number}
        tags={[
           t(sheet.type === 'out' ? 'stockOutTag' : 'stockInTag'),
          statusLabel(sheet.status).toUpperCase(),
          ...(hasBacklog ? [t('sheetsBackloggedTag')] : []),
        ]}
        tagTones={[
          sheet.type === 'out' ? 'out' : 'in',
          statusTone(sheet.status),
          ...(hasBacklog ? (['warn' as const]) : []),
        ]}
        sub={meta}
        metaIcon="clock"
         trailing={`${d.totalUnits.toLocaleString('en-IN')} ${t('units')}`}
        onBack={onBack}
         actions={[{icon: 'info', label: t('stockMore'), onPress: () => go('SheetDetail', {id: sheet.id})}]}
      />
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        {...scrollDefaults}
        refreshControl={
          <RefreshControl
            {...refreshControlProps(color, live.busy)}
            onRefresh={live.onReload}
          />
        }
        contentContainerStyle={[
          styles.body,
          {paddingHorizontal: gutter, paddingBottom: bottomClearance(edges.bottomInset, 24)},
        ]}>
        {notice ? <Banner tone="bad" text={notice} /> : null}
        {blocked ? <SheetBlockedBanner caption={blocked.caption ?? ''} /> : null}

         <SectionHeader title={t('sheetLines')} meta={`${sheet.lines.length}`} />
        {sheet.lines.length === 0 ? (
          <Card>
            <T v="body" color="secondary">
               {t('sheetNoLines')}
            </T>
          </Card>
        ) : (
          <Stack gap="x3">
            {sheet.lines.map(line => (
              <SheetLineRow
                key={line.id}
                line={line}
                sheet={sheet}
                skuByCode={app.skuByCode}
                deskNote={deskNoteFor(line)}
              />
            ))}
          </Stack>
        )}

        {openIssues.length > 0 ? (
          <>
             <SectionHeader title={t('sheetProblems')} meta={`${openIssues.length}`} />
            <Stack gap="x3">
              {openIssues.map(i => (
                <Card
                  key={i.id}
                  gapless
                  onPress={() => go('Inbox', {issueId: i.id})}>
                  <View style={styles.issueRow}>
                    <View style={styles.issueText}>
                       <T v="h3" numberOfLines={2}>
                         {t(ISSUE_KEY[i.kind])}
                      </T>
                       <T v="caption" color="secondary" numberOfLines={2}>
                        {`${i.raisedByName}, ${atTime(i.createdAt)}`}
                      </T>
                    </View>
                     <Pill text={t('sheetProblemTag')} tone="bad" />
                  </View>
                </Card>
              ))}
            </Stack>
          </>
        ) : null}

         <SectionHeader title={t('sheetTimeline')} />
          <SheetTimeline events={events} users={app.users} skus={app.skus} />
      </ScrollView>

      <SheetActions
        actions={actions}
        busy={busy}
        units={d.totalUnits}
        onAction={runAction}
      />

      {assignOpen ? (
        <AssignSheetSheet
          visible
          sheetNumber={sheet.number}
          pickers={pickers}
          selected={sheet.assignedTo}
          notice={notice}
          onClose={() => setAssignOpen(null)}
          onPick={doAssign}
        />
      ) : null}

      {cancelOpen ? (
        <CancelSheetSheet
          visible
          sheetNumber={sheet.number}
          releases={d.totalUnits}
          busy={busy}
          onClose={() => setCancelOpen(false)}
          onConfirm={doCancel}
        />
      ) : null}
    </View>
  );
};

const ISSUE_KEY: Record<string, string> = {
  rack_full: 'inboxKindRackFull',
  short_stock: 'inboxKindShortStock',
  wrong_item: 'inboxKindWrongItem',
  damaged: 'inboxKindDamaged',
  other: 'inboxKindOther',
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** The body ScrollView fills the scene between header and tab bar. Round 3 #4. */
  scroll: {flex: 1},
  body: {gap: space.x3, paddingTop: space.x2},
  issueRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingVertical: space.x3,
  },
  issueText: {flex: 1, minWidth: 0},
});
