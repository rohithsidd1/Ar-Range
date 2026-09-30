import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Alert, FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {isAlreadyDone} from '../lib/idempotent';
import {clockLabel, useAppData, useAppUi} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {
  ageLabel,
  draftAgeMinutes,
  isStaleDraft,
  sheetActions,
  type SheetActionDef,
} from '../store/selectors';
import type {
  IssueKind,
  IssueResolution,
  Sheet,
  SheetEvent,
  Sku,
  User,
} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, Kicker, PrimaryButton, Screen} from '../ui/primitives';
import {ReasonSheet} from '../ui/ReasonSheet';
import {vibrateSuccess} from '../utils/haptics';
import {SkuThumb} from '../ui/scan/CatalogPicker';
import {SkuPhoto} from '../ui/SkuPhoto';
import {VoiceNotePlayer} from '../ui/VoiceNotePlayer';

type Props = NativeStackScreenProps<RootStackParamList, 'SheetDetail'>;

const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'];

const ISSUE_KIND_LABEL: Record<IssueKind, string> = {
  rack_full: 'Rack full',
  short_stock: 'Short stock',
  wrong_item: 'Wrong item',
  damaged: 'Damaged',
  other: 'Other',
};

const RESOLUTION_LABEL: Record<IssueResolution, string> = {
  accepted_count: 'Accepted count',
  rack_changed: 'Rack changed',
  sent_back: 'Sent back',
  dismissed: 'Dismissed',
};

const ACTION_LABEL: Record<SheetActionDef['key'], string> = {
  continue: 'CONTINUE',
  addLines: 'ADD LINES',
  assign: 'ASSIGN PICKER',
  reassign: 'REASSIGN',
  takeBack: 'TAKE BACK',
  cancel: 'CANCEL',
  received: 'RECEIVED',
};

const statusLabel = (status: Sheet['status']): string => {
  if (status === 'in_progress') return 'In progress';
  return status[0].toUpperCase() + status.slice(1);
};

const atTime = (iso: string | null): string => {
  if (!iso) return '';
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return '';
  return clockLabel(ms);
};

const strOf = (v: unknown): string => (typeof v === 'string' ? v : '');

const numOf = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

export const eventSentence = (
  e: SheetEvent,
  users: User[],
  skus: Sku[],
): string => {
  const p = e.payload;
  const userName = (id: string): string =>
    users.find(u => u.id === id)?.name || 'a picker';
  const skuName = (id: string): string =>
    skus.find(s => s.id === id)?.name || 'an item';
  switch (e.kind) {
    case 'created':
      return 'created the sheet';
    case 'line_added': {
      const qty = numOf(p.qty_units) ?? numOf(p.qty) ?? 0;
      const sku = strOf(p.sku_id) ? skuName(strOf(p.sku_id)) : 'an item';
      const rack = strOf(p.rack_code) || 'a rack';
      const merged = p.merged === true ? ' (merged into line)' : '';
      return `added ${qty} × ${sku} → ${rack}${merged}`;
    }
    case 'line_removed':
      return 'removed line';
    case 'opened':
      return 'opened for assignment';
    case 'assigned': {
      const name = strOf(p.picker_name) || userName(strOf(p.picker_id));
      return `assigned to ${name}`;
    }
    case 'reassigned': {
      const toName = strOf(p.to_name);
      if (!strOf(p.to) && !toName) return 'took the sheet back';
      return `moved to ${toName || userName(strOf(p.to))}`;
    }
    case 'line_confirmed': {
      const qty = numOf(p.qty) ?? 0;
      const rack = strOf(p.rack_code) || 'a rack';
      const fill = numOf(p.fill_level);
      const fillBit =
        fill != null && FILL_LABELS[fill] ? ` · fill ${FILL_LABELS[fill]}` : '';
      return `confirmed ${qty} at ${rack}${fillBit}`;
    }
    case 'line_escalated': {
      const kind = strOf(p.kind);
      const label =
        ISSUE_KIND_LABEL[kind as IssueKind] || kind || 'a problem';
      const counted = numOf(p.counted_qty);
      return `raised ${label}${counted != null ? ` (counted ${counted})` : ''}`;
    }
    case 'issue_resolved': {
      const res = strOf(p.resolution);
      return `resolved: ${RESOLUTION_LABEL[res as IssueResolution] || res || 'done'}`;
    }
    case 'line_cancelled':
      return 'cancelled a line';
    case 'picked':
      return 'all lines picked · at the desk';
    case 'completed':
      return 'completed';
    case 'cancelled': {
      const reason = strOf(p.reason);
      return reason ? `cancelled: ${reason}` : 'cancelled';
    }
  }
};

export const SheetDetailScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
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
  const primary = actions.find(a => a.primary);
  const secondary = actions.filter(a => !a.primary);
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

  const meta: Array<[string, string]> = [];
  meta.push([
    'Created by',
    `${sheet.createdByName} · ${atTime(sheet.createdAt)}`,
  ]);
  meta.push([
    'Assigned to',
    sheet.assignedToName
      ? `${sheet.assignedToName} · ${atTime(sheet.assignedAt)}`
      : 'Not assigned',
  ]);
  if (sheet.startedAt) meta.push(['Started', atTime(sheet.startedAt)]);
  if (sheet.pickedAt) meta.push(['Picked', atTime(sheet.pickedAt)]);
  if (sheet.completedAt) {
    meta.push([
      'Completed by',
      `${sheet.completedByName || 'Someone'} · ${atTime(sheet.completedAt)}`,
    ]);
  }
  if (sheet.cancelledAt) {
    meta.push([
      'Cancelled by',
      `${sheet.cancelledByName || 'Someone'} · ${atTime(sheet.cancelledAt)}${sheet.cancelReason ? ` · ${sheet.cancelReason}` : ''}`,
    ]);
  }
  if (sheet.note) meta.push(['Note', sheet.note]);

  const posOf = (lineId: string | null): number | null => {
    if (!lineId) return null;
    const found = sheet.lines.find(l => l.id === lineId);
    return found ? found.position : null;
  };

  const renderLine = (
    l: (typeof sheet.lines)[number]) => {
      const movedTo = posOf(l.replacedByLineId);
      const sku = app.skuByCode(l.skuCode);
      return (
        <View style={styles.line}>
          <Text style={styles.pos}>#{l.position}</Text>
          {sku ? (
            <SkuPhoto sku={sku} size={40} />
          ) : (
            <SkuThumb uri={null} name={l.skuName} size={40} />
          )}
          <View style={styles.lineMain}>
            <Text
              style={[
                styles.lineName,
                l.status === 'cancelled' && styles.lineCancelled,
              ]}>
              {l.skuName}
            </Text>
            <Text style={styles.lineSub}>
              {l.packMode && l.boxCount
                ? `${l.boxCount} × ${l.packQty} = ${l.qtyUnits}`
                : `${l.qtyUnits} units`}
            </Text>
            {l.status === 'done' &&
            l.pickedQty != null &&
            l.pickedQty !== l.qtyUnits ? (
              <Text style={styles.lineSub}>
                picked {l.pickedQty} of {l.qtyUnits}
              </Text>
            ) : null}
            {movedTo != null ? (
              <Text style={styles.lineSub}>→ moved to #{movedTo}</Text>
            ) : null}
          </View>
          <View style={styles.lineRight}>
            <Text style={styles.lineRack}>→ {l.rackCode}</Text>
            {l.status === 'pending' ? (
              <View style={styles.outlinePill}>
                <Text style={styles.outlinePillTxt}>PENDING</Text>
              </View>
            ) : l.status === 'done' ? (
              <Text style={styles.doneTxt}>
                ✓ {l.pickedQty ?? l.qtyUnits}
              </Text>
            ) : l.status === 'escalated' ? (
              <Text style={styles.problemTxt}>! problem</Text>
            ) : (
              <Text style={styles.cancelledTxt}>cancelled</Text>
            )}
          </View>
        </View>
      );
  };

  const header = (
    <>
      {ui.banner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{ui.banner.title}</Text>
          <Text style={styles.bannerText}>{ui.banner.text}</Text>
        </View>
      ) : null}
      <View style={styles.head}>
        <View style={styles.badges}>
          <View
            style={[
              styles.typeBadge,
              {
                backgroundColor:
                  sheet.type === 'out' ? color.accent : color.ink,
              },
            ]}>
            <Text style={styles.typeTxt}>
              {sheet.type === 'out' ? 'OUT' : 'IN'}
            </Text>
          </View>
          <View style={styles.statusPill}>
            <Text style={styles.statusTxt}>
              {statusLabel(sheet.status).toUpperCase()}
            </Text>
          </View>
        </View>
        {sheet.status === 'draft' ||
        (sheet.status === 'open' && sheet.assignedTo == null) ? (
          <Text style={styles.ageLine}>
            started {ageLabel(draftAgeMinutes(sheet))}
            {isStaleDraft(sheet) ? ' · STALE' : ''}
          </Text>
        ) : null}
        {meta.map(([k, v]) => (
          <View key={k} style={styles.metaRow}>
            <Text style={styles.metaK}>{k}</Text>
            <Text style={styles.metaV}>{v}</Text>
          </View>
        ))}
        <View style={styles.numerals}>
          <View style={styles.numeral}>
            <Text style={styles.numeralNum}>{d.totalLines}</Text>
            <Text style={styles.numeralLabel}>Lines</Text>
          </View>
          <View style={styles.numeral}>
            <Text style={styles.numeralNum}>{d.doneLines}</Text>
            <Text style={styles.numeralLabel}>Done</Text>
          </View>
          <View style={styles.numeral}>
            <Text style={styles.numeralNum}>{d.totalUnits}</Text>
            <Text style={styles.numeralLabel}>Units</Text>
          </View>
        </View>
      </View>

      <Kicker pad>Lines</Kicker>
      {sheet.lines.length === 0 ? (
        <Text style={styles.emptyLines}>No lines yet.</Text>
      ) : null}

      {openIssues.length > 0 ? (
        <>
          <Kicker pad>Problems</Kicker>
          {openIssues.map(i => (
            <View key={i.id} style={styles.issue}>
              <Pressable
                onPress={() => navigation.navigate('Inbox', {issueId: i.id})}
                style={styles.issueNav}>
                <Text style={styles.issueKind}>
                  {ISSUE_KIND_LABEL[i.kind] || i.kind}
                  {i.countedQty != null ? ` · counted ${i.countedQty}` : ''}
                </Text>
                {i.note ? (
                  <Text style={styles.issueNote}>{i.note}</Text>
                ) : null}
                <Text style={styles.issueMeta}>
                  {i.raisedByName} · {atTime(i.createdAt)}
                  {i.voicePath ? ' · voice note' : ''}
                </Text>
              </Pressable>
              {i.voicePath ? (
                <VoiceNotePlayer path={i.voicePath} />
              ) : (
                <Text style={styles.issueChev}>›</Text>
              )}
            </View>
          ))}
        </>
      ) : null}

      {actions.length > 0 ? (
        <View style={styles.actions}>
          {primary ? (
            <PrimaryButton
              label={busy ? 'WORKING…' : ACTION_LABEL[primary.key]}
              onPress={() => runAction(primary.key)}
              disabled={busy || primary.disabled}
            />
          ) : null}
          {secondary.length > 0 ? (
            <View style={styles.secondary}>
              {secondary.map(a => (
                <Pressable
                  key={a.key}
                  onPress={busy || a.disabled ? undefined : () => runAction(a.key)}
                  disabled={busy || a.disabled}
                  style={[
                    styles.secBtn,
                    (busy || a.disabled) && styles.secBtnOff,
                  ]}>
                  <Text
                    style={[
                      styles.secTxt,
                      (busy || a.disabled) && styles.secTxtOff,
                    ]}>
                    {busy ? 'WORKING…' : ACTION_LABEL[a.key]}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {secondary.map(a =>
            a.caption ? (
              <Text key={`cap-${a.key}`} style={styles.caption}>
                {a.caption}
              </Text>
            ) : null,
          )}
        </View>
      ) : null}

      {cancelOpen ? (
        <ReasonSheet
          title={`Cancel ${sheet.number}?`}
          body="Reserved stock is released. The number stays consumed."
          confirmLabel="CANCEL SHEET"
          busy={busy}
          onConfirm={confirmCancel}
          onKeep={() => setCancelOpen(false)}
        />
      ) : null}
    </>
  );

  const footer = (
    <>
      <Kicker pad>History</Kicker>
      {events == null ? (
        <Text style={styles.timelineEmpty}>Loading history…</Text>
      ) : events.length === 0 ? (
        <Text style={styles.timelineEmpty}>No events yet.</Text>
      ) : (
        events.map(e => (
          <View key={e.id} style={styles.event}>
            <Text style={styles.eventTime}>{atTime(e.createdAt)}</Text>
            <Text style={styles.eventBody}>
              {e.actorName} · {eventSentence(e, app.users, app.skus)}
            </Text>
          </View>
        ))
      )}
      <View style={{height: 24}} />
    </>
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
        renderItem={({item}) => renderLine(item)}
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

const makeStyles = (color: Colors) => ({
  banner: {
    backgroundColor: color.accent,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  bannerTitle: {
    fontFamily: font.extraBold,
    fontSize: 14,
    letterSpacing: 0.28,
    color: color.white,
  },
  bannerText: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.white,
    marginTop: 2,
  },
  head: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  badges: {flexDirection: 'row' as const, gap: 8, marginBottom: 12},
  ageLine: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginBottom: 12,
  },
  typeBadge: {paddingVertical: 5, paddingHorizontal: 10},
  typeTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 1.2,
    color: color.white,
  },
  statusPill: {
    borderWidth: 1,
    borderColor: color.divider,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  statusTxt: {
    fontFamily: font.extraBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: color.ink,
  },
  metaRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    gap: 14,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  metaK: {fontFamily: font.regular, fontSize: 13, color: color.n700},
  metaV: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.ink,
    textAlign: 'right' as const,
    flex: 1,
    fontVariant: ['tabular-nums' as const],
  },
  numerals: {flexDirection: 'row' as const, marginTop: 12},
  numeral: {flex: 1},
  numeralNum: {
    fontFamily: font.extraBold,
    fontSize: 24,
    lineHeight: 24,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  numeralLabel: {
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
  },
  line: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  emptyLines: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  pos: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    width: 28,
    fontVariant: ['tabular-nums' as const],
  },
  lineMain: {flex: 1, minWidth: 0},
  lineName: {fontFamily: font.semibold, fontSize: 15, color: color.ink},
  lineCancelled: {
    textDecorationLine: 'line-through' as const,
    color: color.n600,
  },
  lineSub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  lineRight: {alignItems: 'flex-end' as const},
  lineRack: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  outlinePill: {
    borderWidth: 1,
    borderColor: color.divider,
    paddingVertical: 3,
    paddingHorizontal: 7,
    marginTop: 4,
  },
  outlinePillTxt: {
    fontFamily: font.extraBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: color.ink,
  },
  doneTxt: {
    fontFamily: font.extraBold,
    fontSize: 14,
    color: color.fill.green,
    marginTop: 4,
    fontVariant: ['tabular-nums' as const],
  },
  problemTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.accent,
    marginTop: 4,
  },
  cancelledTxt: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.8,
    color: color.n600,
    marginTop: 4,
  },
  issue: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    borderLeftWidth: 4,
    borderLeftColor: color.accent,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  issueMain: {flex: 1, minWidth: 0},
  issueNav: {flex: 1, minWidth: 0},
  issueKind: {fontFamily: font.extraBold, fontSize: 15, color: color.ink},
  issueNote: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 2,
  },
  issueMeta: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    marginTop: 2,
    fontVariant: ['tabular-nums' as const],
  },
  issueChev: {fontFamily: font.regular, fontSize: 16, color: color.n600},
  actions: {paddingHorizontal: 18, paddingTop: 18},
  secondary: {
    flexDirection: 'row' as const,
    gap: 8,
    marginTop: 8,
  },
  secBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 6,
  },
  secBtnOff: {borderColor: color.n400, opacity: 0.55},
  secTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: color.ink,
    textAlign: 'center' as const,
  },
  secTxtOff: {color: color.n600},
  caption: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    marginTop: 6,
  },
  event: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    gap: 10,
  },
  eventTime: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    width: 44,
    fontVariant: ['tabular-nums' as const],
  },
  eventBody: {flex: 1, fontFamily: font.regular, fontSize: 13, color: color.ink},
  timelineEmpty: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
