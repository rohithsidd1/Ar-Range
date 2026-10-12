import {useGo} from '../navigation/go';
import React, {useState} from 'react';
import {Pressable, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import type {BacklogItem} from '../store/types';
import {useThemedStyles, useTheme, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Card,
  EmptyState,
  Field,
  Pill,
  PrimaryButton,
  Screen,
  SectionHeader,
  Stack,
  TertiaryButton,
} from '../ui/primitives';
import {T} from '../ui/T';
import {Icon} from '../ui/Icon';
import {confirm} from '../platform';
import {tapLight} from '../platform/haptics';
import {atTime} from './inbox/shared';

type Props = NativeStackScreenProps<RootStackParamList, 'Backlog'> & {
  embedded?: boolean;
};

const daysHeld = (item: BacklogItem): number => {
  const ms = new Date(item.receivedAt ?? item.createdAt).getTime();
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 86400000));
};

const pickerOf = (app: ReturnType<typeof useAppData>, item: BacklogItem): string => {
  const raised = item.issueId
    ? app.issues.find(i => i.id === item.issueId)?.raisedByName
    : undefined;
  return (
    raised ??
    app.sheetById(item.sourceSheetId)?.assignedToName ??
    ''
  );
};

/** The select square a held row toggles. */
const SelectBox = ({on}: {on: boolean}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.box, on && styles.boxOn]}>
      {on ? <Icon name="check" size={16} color={color.onInk} /> : null}
    </View>
  );
};

const WriteOffForm = ({
  item,
  onDone,
}: {
  item: BacklogItem;
  onDone: () => void;
}) => {
  const t = useStrings();
  const app = useAppData();
  const [reason, setReason] = useState('');
  const [qty, setQty] = useState(Math.max(1, item.remaining));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const capped = Math.max(1, Math.min(item.remaining, qty));

  const send = async () => {
    const ok = await confirm({
      title: t('backlogWriteOffTitleFmt', {qty: capped, item: item.skuName}),
      body: t('backlogWriteOffBody'),
      ok: t('backlogWriteOff'),
      cancel: t('cancel'),
      destructive: true,
    });
    if (!ok || busy) return;
    setBusy(true);
    setError('');
    const err = await app.writeOffBacklog({
      item: item.id,
      qty: capped,
      reason: reason.trim(),
    });
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    onDone();
  };

  return (
    <Stack gap="x2">
      <Field
        label={t('sheetReason')}
        value={reason}
        onChange={v => {
          setReason(v);
          setError('');
        }}
        error={error || undefined}
      />
      <View style={rowStyle}>
        <Pressable
          onPress={() => {
            setQty(q => Math.max(1, q - 1));
            tapLight();
          }}
          accessibilityRole="button"
          accessibilityLabel="−"
          style={stepStyle}>
          <T v="h2" align="center" numberOfLines={1}>
            −
          </T>
        </Pressable>
        <T v="h2" numeric numberOfLines={1}>
          {`${capped} ${t('units')}`}
        </T>
        <Pressable
          onPress={() => {
            setQty(q => Math.min(Math.max(1, item.remaining), q + 1));
            tapLight();
          }}
          accessibilityRole="button"
          accessibilityLabel="+"
          style={stepStyle}>
          <T v="h2" align="center" numberOfLines={1}>
            +
          </T>
        </Pressable>
      </View>
      <PrimaryButton
        label={t('backlogWriteOff')}
        onPress={() => {
          void send();
        }}
        busy={busy}
        disabled={busy || reason.trim().length < 3}
      />
    </Stack>
  );
};

const rowStyle = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: space.x3,
};

const stepStyle = {
  minWidth: 48,
  minHeight: 48,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};

/**
 * BACKLOG — the desk queue.
 *
 * A root-stack screen (`Backlog`) and the Stock tab's fifth sub-tab: the
 * screen contributes only its body, the shells own the chrome. `Coming to
 * desk` lists `awaiting_desk` items with the picker and the source sheet;
 * RECEIVED flips one to `held` through a confirm. `At desk` lists `held`
 * items with desk remaining, the source number and days held (STALE past 48
 * h); ticked rows cut one new inward sheet, and `undo_any` holders write off
 * with a reason.
 */
export const BacklogScreen = ({navigation, embedded}: Props) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  const liveState = {
    onReload: live.onReload,
    busy: live.busy,
    failed: live.failed,
    clock: live.clock,
    syncBit: '',
  };

  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [receiving, setReceiving] = useState<string | null>(null);
  const [writingOff, setWritingOff] = useState<string | null>(null);

  if (!app.can('create_sheet') && !app.can('resolve_issue')) {
    return (
      <Screen embedded={embedded} live liveState={liveState}>
        <EmptyState icon="alert-triangle" title={t('backlogNotAllowed')} />
      </Screen>
    );
  }

  const awaiting = app.awaitingDesk();
  const held = app.heldItems();
  const canWriteOff = app.can('undo_any');

  const receive = async (item: BacklogItem) => {
    const ok = await confirm({
      title: t('backlogReceiveTitle'),
      body: t('backlogReceiveBodyFmt', {qty: item.qtyUnits, item: item.skuName}),
      ok: t('backlogReceivedBtn'),
      cancel: t('cancel'),
    });
    if (!ok) return;
    setReceiving(item.id);
    const err = await app.receiveBacklog({item: item.id});
    setReceiving(null);
    if (err) app.say(err);
  };

  const startSheet = async () => {
    if (selected.length === 0 || pending) return;
    const ids = selected;
    setPending(true);
    const created = await app.createSheet({type: 'in'});
    setPending(false);
    if ('error' in created) {
      app.say(created.error);
      return;
    }
    setSelected([]);
    go('StockIn', {sheetId: created.id, backlogIds: ids});
  };

  const toggle = (id: string) => {
    tapLight();
    setSelected(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    );
  };

  const body = (
    <View style={styles.body}>
      <SectionHeader title={t('backlogComing')} meta={`${awaiting.length}`} />
      {awaiting.length === 0 ? (
        <T v="body" color="secondary" numberOfLines={2}>
          {t('backlogEmptyComing')}
        </T>
      ) : (
        <Stack gap="x3">
          {awaiting.map(item => {
            const picker = pickerOf(app, item);
            // The picker's "kept at the desk" claim, if any: who and when, so
            // RECEIVED is tapped against a name — but the claim never gates
            // it. No claim yet reads as still on the way.
            const kept = item.keptByName
              ? `${t('backlogKeptByFmt', {name: item.keptByName})}${
                  item.keptAt ? ` · ${atTime(item.keptAt)}` : ''
                }`
              : t('backlogOnWay');
            return (
              <Card key={item.id} gapless>
                <Stack gap="x2">
                  <T v="h3" numberOfLines={2}>
                    {item.skuName}
                  </T>
                  <T v="caption" color="secondary" numberOfLines={2}>
                    {`${item.qtyUnits} ${t('units')}${
                      picker ? ` · ${picker}` : ''
                    } · ${item.sourceSheetNumber}`}
                  </T>
                  <T
                    v="caption"
                    color={item.keptByName ? 'ok' : 'secondary'}
                    numberOfLines={2}>
                    {kept}
                  </T>
                  <PrimaryButton
                    label={t('backlogReceivedBtn')}
                    onPress={() => {
                      void receive(item);
                    }}
                    busy={receiving === item.id}
                    disabled={receiving != null}
                  />
                </Stack>
              </Card>
            );
          })}
        </Stack>
      )}

      <SectionHeader title={t('backlogAtDesk')} meta={`${held.length}`} />
      {held.length === 0 ? (
        <T v="body" color="secondary" numberOfLines={2}>
          {t('backlogEmptyHeld')}
        </T>
      ) : (
        <Stack gap="x3">
          {held.map(item => {
            const on = selected.includes(item.id);
            const stale = daysHeld(item) >= 2;
            return (
              <Card key={item.id} gapless>
                <Stack gap="x2">
                  <Pressable
                    onPress={() => toggle(item.id)}
                    accessibilityRole="button"
                    accessibilityLabel={item.skuName}
                    accessibilityState={{selected: on}}>
                    <View style={styles.pickRow}>
                      <SelectBox on={on} />
                      <View style={styles.pickMid}>
                        <T v="h3" numberOfLines={2}>
                          {item.skuName}
                        </T>
                        <T v="caption" color="secondary" numberOfLines={2}>
                          {`${t('backlogRemainingFmt', {n: item.remaining})} · ${
                            item.sourceSheetNumber
                          } · ${t('backlogHeldDaysFmt', {n: daysHeld(item)})}`}
                        </T>
                      </View>
                      {stale ? (
                        <Pill text={t('sheetsStaleTag')} tone="warn" />
                      ) : null}
                    </View>
                  </Pressable>
                  {canWriteOff ? (
                    <TertiaryButton
                      label={t('backlogWriteOff')}
                      icon="archive"
                      destructive
                      onPress={() => {
                        tapLight();
                        setWritingOff(v => (v === item.id ? null : item.id));
                      }}
                    />
                  ) : null}
                  {writingOff === item.id ? (
                    <WriteOffForm
                      item={item}
                      onDone={() => setWritingOff(null)}
                    />
                  ) : null}
                </Stack>
              </Card>
            );
          })}
          <T v="caption" color="secondary" numberOfLines={2}>
            {t('backlogSelectHint')}
          </T>
          <PrimaryButton
            label={t('backlogNewSheet')}
            onPress={() => {
              void startSheet();
            }}
            busy={!!pending}
            disabled={selected.length === 0 || !!pending}
          />
        </Stack>
      )}
    </View>
  );

  if (embedded) {
    return (
      <Screen embedded live liveState={liveState}>
        {body}
      </Screen>
    );
  }
  return (
    <Screen
      live
      liveState={liveState}
      header={
        <AppHeader
          variant="child"
          title={t('stockSubBacklog')}
          onBack={() => navigation.goBack()}
          closeIcon="chevron-left"
        />
      }>
      {body}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  body: {gap: space.x3, paddingBottom: space.x6},
  pickRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  pickMid: {flex: 1, minWidth: 0, gap: 2},
  box: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: color.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  boxOn: {backgroundColor: color.ink, borderColor: color.ink},
});
