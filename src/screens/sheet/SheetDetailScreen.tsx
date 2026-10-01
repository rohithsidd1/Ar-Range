import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Alert, FlatList, Platform, RefreshControl} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData, useAppUi} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {sheetActions, type SheetActionDef} from '../../store/selectors';
import type {SheetEvent} from '../../store/types';
import {useTheme} from '../../theme';
import {EmptyWarn, Kicker, Screen} from '../../ui/primitives';
import {vibrateSuccess} from '../../utils/haptics';
import {SheetActions} from './SheetActions';
import {SheetHeader} from './SheetHeader';
import {SheetIssues} from './SheetIssues';
import {SheetLineRow, SheetLinesEmpty} from './SheetLines';
import {SheetTimeline} from './SheetTimeline';
import {statusLabel, type Props} from './shared';

export {eventSentence} from './shared';

export const SheetDetailScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const {color} = useTheme();
  const [events, setEvents] = useState<SheetEvent[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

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
      <Screen
        title="Sheet"
        live
        onBack={() => navigation.goBack()}>
        <EmptyWarn text="Sheet not found or not visible to you." />
      </Screen>
    );
  }

  const d = app.derived(sheet);
  const actions = sheetActions(sheet, app.me, app.can);
  const openIssues = app.issues.filter(
    i => i.sheetId === sheet.id && i.status === 'open',
  );

  const afterAction = async () => {
    const err = await appRef.current.refreshSheets();
    if (err) appRef.current.say(err);
    await loadEvents();
  };

  const doAssign = async (mode: 'assign' | 'reassign', pickerId: string) => {
    const a = appRef.current;
    setBusy(true);
    const err =
      mode === 'assign'
        ? await a.assignSheet({sheet: sheet.id, picker: pickerId})
        : await a.reassignSheet({sheet: sheet.id, picker: pickerId});
    setBusy(false);
    const name = a.users.find(u => u.id === pickerId)?.name || 'picker';
    if (err) {
      if (isAlreadyDone(err, name)) {
        vibrateSuccess();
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

  const openPickerSheet = (mode: 'assign' | 'reassign') => {
    const a = appRef.current;
    a.setActionSheet({
      title: `Who takes ${sheet.number}?`,
      body:
        a.pickers.filter(p => p.userId !== sheet.assignedTo).length === 0
          ? 'No pickers yet. Ask your manager to create one.'
          : mode === 'assign'
            ? 'Free pickers are ready now.'
            : 'Done lines stay done; pending lines move over.',
      actions: a.pickers
        .filter(p => p.userId !== sheet.assignedTo)
        .map(p => {
          const free = p.activeSheetId == null;
          return {
            label: free
              ? `${p.name} · free`
              : `${p.name} · on ${p.activeSheetNumber || 'a sheet'}`,
            kind: (free ? 'accent' : 'plain') as 'accent' | 'plain',
            onPress: () => {
              a.setActionSheet(null);
              if (!free) {
                a.say(
                  `${p.name} is on ${p.activeSheetNumber || 'another sheet'}`,
                );
                return;
              }
              void doAssign(mode, p.userId);
            },
          };
        }),
    });
  };

  const runAction = (key: SheetActionDef['key']) => {
    const a = appRef.current;
    if (key === 'continue' || key === 'addLines') {
      navigation.navigate(sheet.type === 'in' ? 'StockIn' : 'StockOut', {
        sheetId: sheet.id,
      });
      return;
    }
    if (key === 'assign' || key === 'reassign') {
      openPickerSheet(key);
      return;
    }
    if (key === 'takeBack') {
      Alert.alert(
        'Take back?',
        `${sheet.assignedToName || 'The picker'} loses ${sheet.number}. It goes back to open.`,
        [
          {text: 'KEEP', style: 'cancel'},
          {
            text: 'TAKE BACK',
            style: 'destructive',
            onPress: () => {
              if (busyRef.current) return;
              void (async () => {
                setBusy(true);
                const err = await a.unassignSheet({sheet: sheet.id});
                setBusy(false);
                if (err) {
                  a.setBanner({title: 'Not taken back', text: err});
                  return;
                }
                a.say(`${sheet.number} taken back.`);
                await afterAction();
              })();
            },
          },
        ],
      );
      return;
    }
    if (key === 'cancel') {
      setCancelOpen(true);
      return;
    }
    if (key === 'received') {
      Alert.alert(
        'Trolley received?',
        `This closes ${sheet.number}.`,
        [
          {text: 'NOT YET', style: 'cancel'},
          {
            text: 'RECEIVED',
            onPress: () => {
              if (busyRef.current) return;
              void (async () => {
                setBusy(true);
                const err = await a.confirmReceipt({sheet: sheet.id});
                setBusy(false);
                if (err) {
                  if (isAlreadyDone(err)) {
                    vibrateSuccess();
                    a.say('Already recorded');
                    await afterAction();
                    return;
                  }
                  a.setBanner({title: 'Not received', text: err});
                  return;
                }
                a.say(`${sheet.number} completed.`);
                await afterAction();
              })();
            },
          },
        ],
      );
    }
  };

  const confirmCancel = (reason: string) => {
    const a = appRef.current;
    if (busyRef.current) return;
    void (async () => {
      setBusy(true);
      const err = await a.cancelSheet({sheet: sheet.id, reason});
      setBusy(false);
      if (err) {
        if (isAlreadyDone(err)) {
          vibrateSuccess();
          setCancelOpen(false);
          a.say('Already recorded');
          await afterAction();
          return;
        }
        a.setBanner({title: 'Not cancelled', text: err});
        return;
      }
      setCancelOpen(false);
      a.say(`${sheet.number} cancelled.`);
      await afterAction();
    })();
  };

  const header = (
    <>
      <SheetHeader sheet={sheet} derived={d} banner={ui.banner} />
      <Kicker pad>Lines</Kicker>
      <SheetLinesEmpty count={sheet.lines.length} />
      <SheetIssues
        issues={openIssues}
        onOpenIssue={id => navigation.navigate('Inbox', {issueId: id})}
      />
      <SheetActions
        actions={actions}
        busy={busy}
        cancelOpen={cancelOpen}
        sheetNumber={sheet.number}
        onAction={runAction}
        onConfirmCancel={confirmCancel}
        onKeepCancel={() => setCancelOpen(false)}
      />
    </>
  );

  const footer = (
    <SheetTimeline events={events} users={app.users} skus={app.skus} />
  );

  return (
    <Screen
      title={sheet.number}
      sub={statusLabel(sheet.status)}
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}>
      <FlatList
        data={sheet.lines}
        renderItem={({item}) => (
          <SheetLineRow line={item} sheet={sheet} skuByCode={app.skuByCode} />
        )}
        keyExtractor={l => l.id}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={null}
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
    </Screen>
  );
};
