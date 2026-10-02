import {useGo} from '../../navigation/go';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData, useAppUi} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {sheetActions, type SheetActionDef} from '../../store/selectors';
import type {SheetEvent} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  AppHeader,
  BottomSheet,
  BottomSheetAction,
  Card,
  EmptyState,
  Field,
  PrimaryButton,
  SectionHeader,
  Skeleton,
  Stack,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {success as hapticSuccess} from '../../platform';
import {SheetActions} from './SheetActions';
import {SheetHeader} from './SheetHeader';
import {SheetIssues} from './SheetIssues';
import {SheetLineRow} from './SheetLines';
import {SheetTimeline} from './SheetTimeline';
import {statusLabel, type Props} from './shared';

export {eventSentence} from './shared';

export const SheetDetailScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const app = useAppData();
  const ui = useAppUi();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [events, setEvents] = useState<SheetEvent[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [assignMode, setAssignMode] = useState<'assign' | 'reassign' | null>(null);
  const [confirm, setConfirm] = useState<
    {title: string; body: string; key: SheetActionDef['key']} | null
  >(null);

  const appRef = useRef(app);
  appRef.current = app;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const sheetId = route.params.id;
  const sheet = app.sheetById(sheetId);

  const loadEvents = useCallback(async () => {
    const res = await appRef.current.fetchSheetEvents(sheetId);
    if (typeof res === 'string') {
      appRef.current.say(res);
      return;
    }
    setEvents(res);
  }, [sheetId]);

  useFocusEffect(
    useCallback(() => {
      void loadEvents();
    }, [loadEvents]),
  );

  useEffect(() => {
    setCancelOpen(false);
  }, [sheet?.status]);

  const live = useLiveReload(true, 'sheets');

  if (!sheet) {
    return (
      <View style={styles.root}>
        <AppHeader title="Sheet" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title="Sheet not found"
          body="It is not visible to you, or it was never created."
        />
      </View>
    );
  }

  const d = app.derived(sheet);
  const actions = sheetActions(sheet, app.me, app.can);
  const openIssues = app.issues.filter(
    i => i.sheetId === sheet.id && i.status === 'open',
  );
  const pickers = app.pickers.filter(p => p.userId !== sheet.assignedTo);

  const afterAction = async () => {
    const err = await appRef.current.refreshSheets();
    if (err) appRef.current.say(err);
    await loadEvents();
  };

  const doAssign = async (mode: 'assign' | 'reassign', pickerId: string) => {
    const a = appRef.current;
    setAssignMode(null);
    setBusy(true);
    const err =
      mode === 'assign'
        ? await a.assignSheet({sheet: sheet.id, picker: pickerId})
        : await a.reassignSheet({sheet: sheet.id, picker: pickerId});
    setBusy(false);
    const name = a.users.find(u => u.id === pickerId)?.name || 'picker';
    if (err) {
      if (isAlreadyDone(err, name)) {
        hapticSuccess();
        a.say('Already recorded');
        await afterAction();
        return;
      }
      a.setBanner({title: 'Not assigned', text: err});
      return;
    }
    a.say(`${sheet.number} → ${name}`);
    await afterAction();
  };

  const confirmCancel = async (why: string) => {
    const a = appRef.current;
    if (busyRef.current) return;
    setBusy(true);
    const err = await a.cancelSheet({sheet: sheet.id, reason: why});
    setBusy(false);
    if (err) {
      if (isAlreadyDone(err)) {
        hapticSuccess();
        setCancelOpen(false);
        a.say('Already recorded');
        await afterAction();
        return;
      }
      setReasonError(err);
      return;
    }
    setCancelOpen(false);
    setReason('');
    a.say(`${sheet.number} cancelled.`);
    await afterAction();
  };

  const runAction = (key: SheetActionDef['key']) => {
    if (key === 'continue' || key === 'addLines') {
      navigation.navigate(sheet.type === 'in' ? 'StockIn' : 'StockOut', {
        sheetId: sheet.id,
      });
      return;
    }
    if (key === 'assign' || key === 'reassign') {
      setAssignMode(key);
      return;
    }
    if (key === 'cancel') {
      setReasonError('');
      setCancelOpen(true);
      return;
    }
    if (key === 'takeBack') {
      setConfirm({
        key,
        title: 'Take back?',
        body: `${sheet.assignedToName || 'The picker'} loses ${
          sheet.number
        }. It goes back to open.`,
      });
      return;
    }
    if (key === 'received') {
      setConfirm({
        key,
        title: 'Trolley received?',
        body: `This closes ${sheet.number}.`,
      });
    }
  };

  const runConfirm = async () => {
    const a = appRef.current;
    const key = confirm?.key;
    setConfirm(null);
    if (!key || busyRef.current) return;
    if (key === 'takeBack') {
      setBusy(true);
      const err = await a.unassignSheet({sheet: sheet.id});
      setBusy(false);
      if (err) {
        a.setBanner({title: 'Not taken back', text: err});
        return;
      }
      a.say(`${sheet.number} taken back.`);
      await afterAction();
      return;
    }
    setBusy(true);
    const err = await a.confirmReceipt({sheet: sheet.id});
    setBusy(false);
    if (err) {
      if (isAlreadyDone(err)) {
        hapticSuccess();
        a.say('Already recorded');
        await afterAction();
        return;
      }
      a.setBanner({title: 'Not received', text: err});
      return;
    }
    a.say(`${sheet.number} completed.`);
    await afterAction();
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title={sheet.number}
        sub={statusLabel(sheet.status)}
        onBack={() => navigation.goBack()}
        syncState={
          live.busy
            ? {kind: 'syncing'}
            : live.failed
              ? {kind: 'offline', onRetry: live.onReload}
              : {kind: 'live', clock: live.clock}
        }
      />
      <ScrollView
        style={styles.body}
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
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: space.x6,
        }}>
        <Stack gap="x3">
          {/* 1 — Identity card */}
          <SheetHeader sheet={sheet} derived={d} banner={ui.banner} />

          {/* 3 — Actions (the decision) */}
          <SheetActions
            actions={actions}
            busy={busy}
            onAction={runAction}
          />

          {/* 4 — Lines */}
          <SectionHeader title="Lines" meta={`${sheet.lines.length}`} />
          {sheet.lines.length === 0 ? (
            <Card>
              <T v="body" color="secondary">
                No lines yet.
              </T>
            </Card>
          ) : (
            sheet.lines.map(line => (
              <SheetLineRow
                key={line.id}
                line={line}
                sheet={sheet}
                skuByCode={app.skuByCode}
              />
            ))
          )}

          {/* 5 — Problems */}
          {openIssues.length > 0 ? (
            <>
              <SectionHeader title="Problems" meta={`${openIssues.length}`} />
              <SheetIssues
                issues={openIssues}
                onOpenIssue={id => go('Inbox', {issueId: id})}
              />
            </>
          ) : null}

          {/* 6 — History */}
          <SectionHeader title="History" />
          {events == null ? (
            <>
              <Skeleton h={56} />
              <Skeleton h={56} />
            </>
          ) : (
            <SheetTimeline events={events} users={app.users} skus={app.skus} />
          )}
        </Stack>
      </ScrollView>

      {/* Assign / reassign picker */}
      {assignMode ? (
        <BottomSheet
          title={`Who takes ${sheet.number}?`}
          onClose={() => setAssignMode(null)}>
          <T v="body" color="secondary">
            {pickers.length === 0
              ? 'No pickers yet. Ask your manager to create one.'
              : assignMode === 'assign'
                ? 'Free pickers are ready now.'
                : 'Done lines stay done; pending lines move over.'}
          </T>
          {pickers.map(p => {
            const free = p.activeSheetId == null;
            return (
              <BottomSheetAction
                key={p.userId}
                label={`${p.name} · ${
                  free ? 'free' : `on ${p.activeSheetNumber || 'a sheet'}`
                }`}
                kind={free ? 'accent' : 'plain'}
                onPress={() => {
                  if (!free) {
                    setAssignMode(null);
                    app.say(
                      `${p.name} is on ${p.activeSheetNumber || 'another sheet'}`,
                    );
                    return;
                  }
                  void doAssign(assignMode, p.userId);
                }}
              />
            );
          })}
        </BottomSheet>
      ) : null}

      {/* Cancel with a reason */}
      {cancelOpen ? (
        <BottomSheet
          title={`Cancel ${sheet.number}?`}
          onClose={() => setCancelOpen(false)}>
          <Stack gap="x4">
            <T v="body" color="secondary">
              Reserved stock is released. The number stays consumed.
            </T>
            <Field
              label="Reason"
              value={reason}
              onChange={t => {
                setReason(t);
                setReasonError('');
              }}
              placeholder="What went wrong?"
              error={reasonError || undefined}
            />
            <PrimaryButton
              label="CANCEL SHEET"
              onPress={() => void confirmCancel(reason.trim())}
              busy={busy}
            />
          </Stack>
        </BottomSheet>
      ) : null}

      {/* Confirm sheet for take-back / received */}
      {confirm ? (
        <BottomSheet title={confirm.title} onClose={() => setConfirm(null)}>
          <T v="body" color="secondary">
            {confirm.body}
          </T>
          <PrimaryButton
            label="CONFIRM"
            onPress={() => void runConfirm()}
            busy={busy}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
});
