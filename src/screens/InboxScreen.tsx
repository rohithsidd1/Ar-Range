import React, {useRef, useState} from 'react';
import {Alert, FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {useSkuPhoto} from '../media/useSkuPhoto';
import type {RootStackParamList} from '../navigation/types';
import {isAlreadyDone} from '../lib/idempotent';
import {clockLabel, useAppData, useAppUi} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {
  lineById,
  openIssues,
  pendingRequests,
  pickedOutSheets,
  recentReceived,
  recentResolved,
  recentReviewed,
} from '../store/selectors';
import type {
  CatalogRequest,
  IssueKind,
  IssueResolution,
  Rack,
  Sheet,
  SheetIssue,
} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {
  Chip,
  EmptyWarn,
  Field,
  Kicker,
  PrimaryButton,
  Screen,
} from '../ui/primitives';
import {ReasonSheet} from '../ui/ReasonSheet';
import {VoiceNotePlayer} from '../ui/VoiceNotePlayer';
import {vibrateSuccess} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Inbox'>;

type Tab = 'problems' | 'requests' | 'desk';

const KIND_LABEL: Record<IssueKind, string> = {
  rack_full: 'Rack full',
  short_stock: 'Short stock',
  wrong_item: 'Wrong item',
  damaged: 'Damaged',
  other: 'Other',
};

const RES_LABEL: Record<IssueResolution, string> = {
  accepted_count: 'Accepted count',
  rack_changed: 'Rack changed',
  sent_back: 'Sent back',
  dismissed: 'Dismissed',
};

const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'];

const atTime = (iso: string | null): string => {
  if (iso == null) {
    return '';
  }
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) {
    return '';
  }
  return clockLabel(ms);
};

const userNameOf = (app: ReturnType<typeof useAppData>, id: string | null) =>
  (id != null && app.users.find(u => u.id === id)?.name) || 'Someone';

export const InboxScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);

  const problems = openIssues(app.issues);
  const requests = pendingRequests(app.requests);
  const desk = pickedOutSheets(app.sheets);

  const permitted: Tab[] = [
    ...(app.can('resolve_issue') ? (['problems'] as Tab[]) : []),
    ...(app.can('approve_catalog') ? (['requests'] as Tab[]) : []),
    ...(app.can('confirm_receipt') ? (['desk'] as Tab[]) : []),
  ];
  const counts: Record<Tab, number> = {
    problems: problems.length,
    requests: requests.length,
    desk: desk.length,
  };
  const defaultTab = (): Tab => {
    const p = route.params;
    if (p?.issueId) {
      return 'problems';
    }
    if (p?.requestId) {
      return 'requests';
    }
    if (p?.tab && permitted.includes(p.tab)) {
      return p.tab;
    }
    return permitted.find(t => counts[t] > 0) ?? permitted[0];
  };

  const [tab, setTab] = useState<Tab>(defaultTab);
  const [panelIssueId, setPanelIssueId] = useState<string | null>(
    route.params?.issueId ?? null,
  );
  const [panelRequestId, setPanelRequestId] = useState<string | null>(
    route.params?.requestId ?? null,
  );
  const [showRecent, setShowRecent] = useState(false);
  const [receivingId, setReceivingId] = useState<string | null>(null);
  const live = useLiveReload(true, 'sheets');

  if (permitted.length === 0) {
    return (
      <Screen title="Inbox" live onBack={() => navigation.goBack()}>
        <EmptyWarn text="Nothing here needs you." />
      </Screen>
    );
  }
  const activeTab = permitted.includes(tab) ? tab : permitted[0];
  const waiting =
    (permitted.includes('problems') ? problems.length : 0) +
    (permitted.includes('requests') ? requests.length : 0) +
    (permitted.includes('desk') ? desk.length : 0);

  const panelIssue =
    panelIssueId != null
      ? (app.issues.find(i => i.id === panelIssueId) ?? null)
      : null;
  const panelRequest =
    panelRequestId != null
      ? (app.requests.find(r => r.id === panelRequestId) ?? null)
      : null;

  const receiveSheet = async (sheet: Sheet) => {
    if (receivingId) return;
    Alert.alert('Trolley received?', `This closes ${sheet.number}.`, [
      {text: 'NOT YET', style: 'cancel'},
      {
        text: 'RECEIVED',
        onPress: async () => {
          setReceivingId(sheet.id);
          const err = await app.confirmReceipt({sheet: sheet.id});
          setReceivingId(null);
          if (err) {
            if (isAlreadyDone(err)) {
              vibrateSuccess();
              app.say('Already recorded');
              return;
            }
            app.setBanner({title: 'Not received', text: err});
            return;
          }
          app.say(`${sheet.number} received.`);
        },
      },
    ]);
  };

  const renderProblemRow = (issue: SheetIssue) => {
    const sheet = app.sheets.find(s => s.id === issue.sheetId);
    const line = lineById(app.sheets, issue.lineId);
    return (
      <View key={issue.id} style={styles.row}>
        <Pressable
          onPress={() => setPanelIssueId(issue.id)}
          style={styles.rowNav}>
          <Text style={styles.kicker}>
            {sheet?.number ?? '…'} · line {line?.position ?? '—'}
          </Text>
          <Text style={styles.name} numberOfLines={1}>
            {line?.skuName ?? 'Item'}
          </Text>
          <Text style={styles.meta}>
            {line ? `${line.qtyUnits} → ${line.rackCode}` : ''}
            {issue.countedQty != null ? ` · counted ${issue.countedQty}` : ''}
          </Text>
          <Text style={styles.meta}>
            by {issue.raisedByName} · {atTime(issue.createdAt)}
            {issue.voicePath ? ' · voice note' : ''}
          </Text>
        </Pressable>
        <View style={styles.rowSide}>
          <View style={styles.kindPill}>
            <Text style={styles.kindTxt}>
              {KIND_LABEL[issue.kind] ?? issue.kind}
            </Text>
          </View>
          {issue.voicePath ? (
            <VoiceNotePlayer path={issue.voicePath} />
          ) : null}
        </View>
      </View>
    );
  };

  const renderRequestRow = (request: CatalogRequest) => (
    <Pressable
      key={request.id}
      onPress={() => setPanelRequestId(request.id)}
      style={({pressed}) => [
        styles.row,
        pressed && {backgroundColor: color.n200},
      ]}>
      <View style={styles.rowMain}>
        <Text style={styles.barcode}>{request.barcode}</Text>
        <Text style={styles.name} numberOfLines={1}>
          {request.name}
        </Text>
        <Text style={styles.meta}>
          SKU {request.skuCode} · pack {request.packQty}
        </Text>
        <Text style={styles.meta}>
          by {request.requestedByName} · {atTime(request.createdAt)}
        </Text>
      </View>
      <Text style={styles.chev}>›</Text>
    </Pressable>
  );

  const renderDeskRow = (sheet: Sheet) => {
    const d = app.derived(sheet);
    return (
      <View key={sheet.id} style={styles.row}>
        <Pressable
          onPress={() => navigation.navigate('SheetDetail', {id: sheet.id})}
          style={styles.rowMain}>
          <Text style={styles.sheetNo}>{sheet.number}</Text>
          <Text style={styles.meta}>
            {d.totalLines} {d.totalLines === 1 ? 'line' : 'lines'} ·{' '}
            {d.totalUnits} units
          </Text>
          <Text style={styles.meta}>
            picked by {sheet.assignedToName ?? 'picker'} ·{' '}
            {atTime(sheet.pickedAt)}
          </Text>
        </Pressable>
        <Pressable
          onPress={receivingId ? undefined : () => void receiveSheet(sheet)}
          disabled={!!receivingId}
          style={styles.receivedBtn}>
          <Text style={styles.receivedTxt}>
            {receivingId === sheet.id ? '…' : 'RECEIVED'}
          </Text>
        </Pressable>
      </View>
    );
  };

  return (
    <Screen
      title="Inbox"
      live
      list
      liveState={live}
      sub={`${waiting} waiting`}
      onBack={() => navigation.goBack()}>
      {ui.banner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{ui.banner.title}</Text>
          <Text style={styles.bannerText}>{ui.banner.text}</Text>
        </View>
      ) : null}
      {panelIssue != null ? (
        <ResolvePanel
          issue={panelIssue}
          onClose={() => setPanelIssueId(null)}
        />
      ) : panelRequest != null ? (
        <ReviewPanel
          request={panelRequest}
          onClose={() => setPanelRequestId(null)}
        />
      ) : (
        <InboxList
          live={live}
          activeTab={activeTab}
          problems={problems}
          requests={requests}
          desk={desk}
          showRecent={showRecent}
          permitted={permitted}
          onTab={setTab}
          onToggleRecent={() => setShowRecent(v => !v)}
          renderProblemRow={renderProblemRow}
          renderRequestRow={renderRequestRow}
          renderDeskRow={renderDeskRow}
        />
      )}
    </Screen>
  );
};

type InboxRow = SheetIssue | CatalogRequest | Sheet;

const InboxList: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  activeTab: Tab;
  problems: SheetIssue[];
  requests: CatalogRequest[];
  desk: Sheet[];
  showRecent: boolean;
  permitted: Tab[];
  onTab: (t: Tab) => void;
  onToggleRecent: () => void;
  renderProblemRow: (issue: SheetIssue) => React.ReactElement;
  renderRequestRow: (request: CatalogRequest) => React.ReactElement;
  renderDeskRow: (sheet: Sheet) => React.ReactElement;
}> = ({
  live,
  activeTab,
  problems,
  requests,
  desk,
  showRecent,
  permitted,
  onTab,
  onToggleRecent,
  renderProblemRow,
  renderRequestRow,
  renderDeskRow,
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);

  const data: InboxRow[] =
    activeTab === 'problems'
      ? problems
      : activeTab === 'requests'
        ? requests
        : desk;

  const kicker =
    activeTab === 'problems'
      ? `Problems · ${problems.length}`
      : activeTab === 'requests'
        ? `Item requests · ${requests.length}`
        : `At the desk · ${desk.length}`;

  const emptyText =
    activeTab === 'problems'
      ? 'No open problems.'
      : activeTab === 'requests'
        ? 'No pending requests.'
        : 'No trolleys waiting.';

  const renderItem = ({item}: {item: InboxRow}): React.ReactElement | null => {
    if (activeTab === 'problems') {
      return renderProblemRow(item as SheetIssue);
    }
    if (activeTab === 'requests') {
      return renderRequestRow(item as CatalogRequest);
    }
    return renderDeskRow(item as Sheet);
  };

  const header = (
    <View style={styles.chips}>
      {permitted.includes('problems') ? (
        <Chip
          label={`Problems · ${problems.length}`}
          on={activeTab === 'problems'}
          onPress={() => onTab('problems')}
        />
      ) : null}
      {permitted.includes('requests') ? (
        <Chip
          label={`Item requests · ${requests.length}`}
          on={activeTab === 'requests'}
          onPress={() => onTab('requests')}
        />
      ) : null}
      {permitted.includes('desk') ? (
        <Chip
          label={`At the desk · ${desk.length}`}
          on={activeTab === 'desk'}
          onPress={() => onTab('desk')}
        />
      ) : null}
      <Chip label="Recent" on={showRecent} onPress={onToggleRecent} />
    </View>
  );

  return (
    <FlatList
      data={data}
      renderItem={renderItem}
      keyExtractor={(item, index) => `${activeTab}-${index}`}
      initialNumToRender={12}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <>
          {header}
          <Kicker pad>{kicker}</Kicker>
        </>
      }
      ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
      ListFooterComponent={showRecent ? <RecentSection /> : null}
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
  );
};

const RecentSection = () => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const resolved = recentResolved(app.issues);
  const reviewed = recentReviewed(app.requests);
  const received = recentReceived(app.sheets);
  if (
    resolved.length === 0 &&
    reviewed.length === 0 &&
    received.length === 0
  ) {
    return <Text style={styles.empty}>Nothing in the last 7 days.</Text>;
  }
  return (
    <>
      <Kicker pad>Recent · 7 days</Kicker>
      {resolved.map(i => {
        const sheet = app.sheets.find(s => s.id === i.sheetId);
        return (
          <View key={`res-${i.id}`} style={styles.recentRow}>
            <Text style={styles.recentTxt}>
              {i.resolution ? RES_LABEL[i.resolution] : 'Resolved'}
              {sheet ? ` · ${sheet.number}` : ''} by{' '}
              {userNameOf(app, i.resolvedBy)} · {atTime(i.resolvedAt)}
            </Text>
          </View>
        );
      })}
      {reviewed.map(r => (
        <View key={`rev-${r.id}`} style={styles.recentRow}>
          <Text style={styles.recentTxt}>
            {r.status === 'approved'
              ? `Approved · ${r.name}`
              : `Rejected: ${r.rejectReason ?? ''}`}{' '}
            · {atTime(r.reviewedAt)}
          </Text>
        </View>
      ))}
      {received.map(s => {
        const d = app.derived(s);
        return (
          <View key={`rec-${s.id}`} style={styles.recentRow}>
            <Text style={styles.recentTxt}>
              {s.number} · {d.totalUnits} units · {atTime(s.completedAt)}
            </Text>
          </View>
        );
      })}
    </>
  );
};

const ResolvePanel = ({
  issue,
  onClose,
}: {
  issue: SheetIssue;
  onClose: () => void;
}) => {
  const app = useAppData();
  const ui = useAppUi();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [newRackId, setNewRackId] = useState<string | null>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const sheet = app.sheets.find(s => s.id === issue.sheetId);
  const line = lineById(app.sheets, issue.lineId);
  const rack = line
    ? (app.racks.find(r => r.id === line.rackId) ?? null)
    : null;
  const [fillLevel, setFillLevel] = useState<number>(rack?.fillLevel ?? 0);

  if (sheet == null || line == null) {
    return (
      <>
        <BackRow onBack={onClose} />
        <EmptyWarn text="That line is no longer on this sheet." />
      </>
    );
  }

  const isOut = sheet.type === 'out';
  const counted = issue.countedQty;
  const shortfall = counted != null ? line.qtyUnits - counted : 0;

  const acceptVisible =
    counted != null && !(isOut && counted > line.qtyUnits);

  const acceptConsequence =
    counted == null
      ? ''
      : counted === 0
        ? 'Cancels this line. Nothing moves.'
        : isOut
          ? `Takes ${counted} from ${line.rackCode} and releases the rest of the reservation.`
          : `Writes ${counted} onto ${line.rackCode}. Shortfall ${shortfall} is recorded.`;

  const rackOptions: Rack[] = (
    isOut
      ? app.racks.filter(
          r =>
            r.id !== line.rackId &&
            app.availableOn(r.code, line.skuCode) >= line.qtyUnits,
        )
      : app.racks.filter(r => r.id !== line.rackId)
  ).sort((a, b) => a.code.localeCompare(b.code));
  const newRack = newRackId
    ? (app.racks.find(r => r.id === newRackId) ?? null)
    : null;

  const run = async (
    resolution: IssueResolution,
    consequence: string,
    opts?: {rackId?: string | null; fill?: number | null},
  ) => {
    Alert.alert(
      {accepted_count: 'Accept count?', rack_changed: 'Change rack?', sent_back: 'Send back?', dismissed: 'Dismiss line?'}[
        resolution
      ],
      consequence,
      [
        {text: 'CANCEL', style: 'cancel'},
        {
          text: 'CONFIRM',
          onPress: async () => {
            if (busyRef.current) return;
            setBusy(true);
            const err = await app.resolveIssue({
              issue: issue.id,
              resolution,
              newRack: opts?.rackId ?? null,
              note,
              fillLevel: opts?.fill ?? null,
            });
            setBusy(false);
            if (err) {
              if (isAlreadyDone(err)) {
                vibrateSuccess();
                app.say('Already recorded');
                onClose();
                return;
              }
              app.setBanner({title: 'Not resolved', text: err});
              return;
            }
            app.say(`${RES_LABEL[resolution]}.`);
            onClose();
          },
        },
      ],
    );
  };

  const card = (
    title: string,
    consequence: string,
    onPress: () => void,
    disabled?: boolean,
  ) => (
    <Pressable
      key={title}
      onPress={busy || disabled ? undefined : onPress}
      disabled={busy || disabled}
      style={[styles.card, (busy || disabled) && styles.cardOff]}>
      <Text style={[styles.cardTitle, (busy || disabled) && styles.cardOffTxt]}>
        {busy ? 'WORKING…' : title}
      </Text>
      <Text style={styles.cardSub}>{consequence}</Text>
    </Pressable>
  );

  return (
    <>
      <BackRow onBack={onClose} />
      {ui.banner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{ui.banner.title}</Text>
          <Text style={styles.bannerText}>{ui.banner.text}</Text>
        </View>
      ) : null}
      <View style={styles.panelHead}>
        <Text style={styles.kicker}>
          {sheet.number} · line {line.position}
        </Text>
        <Text style={styles.name}>{line.skuName}</Text>
        <Text style={styles.meta}>
          {line.qtyUnits} → {line.rackCode} ·{' '}
          {KIND_LABEL[issue.kind] ?? issue.kind}
        </Text>
        <Text style={[styles.meta, counted != null && counted !== line.qtyUnits && styles.diff]}>
          Sheet says {line.qtyUnits}
          {counted != null ? ` · picker counted ${counted}` : ' · no count given'}
        </Text>
        {issue.note ? <Text style={styles.note}>{issue.note}</Text> : null}
        <Text style={styles.meta}>
          by {issue.raisedByName} · {atTime(issue.createdAt)}
          {issue.voicePath ? ' · voice note' : ''}
        </Text>
        {issue.voicePath ? (
          <VoiceNotePlayer path={issue.voicePath} />
        ) : null}
      </View>
      {acceptVisible && counted != null ? (
        <>
          {card(`ACCEPT COUNT ${counted}`, acceptConsequence, () =>
            void run('accepted_count', acceptConsequence, {fill: fillLevel}),
          )}
          {counted > 0 ? (
            <>
              <Text style={styles.fillLabel}>
                Fill of {line.rackCode} after this
              </Text>
              <View style={styles.fills}>
                {FILL_LABELS.map((label, level) => (
                  <Pressable
                    key={label}
                    onPress={() => setFillLevel(level)}
                    style={[
                      styles.fill,
                      fillLevel === level && styles.fillOn,
                    ]}>
                    <Text
                      style={[
                        styles.fillTxt,
                        fillLevel === level && styles.fillOnTxt,
                      ]}>
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </>
      ) : null}
      {card(
        'CHANGE RACK',
        newRack
          ? `Cancels this line and creates a new one on ${newRack.code} for the same picker.`
          : 'Pick a rack below first.',
        () => {
          if (newRack == null) {
            return;
          }
          void run(
            'rack_changed',
            `Cancels this line and creates a new one on ${newRack.code} for the same picker.`,
            {rackId: newRack.id},
          );
        },
        newRack == null,
      )}
      <View style={styles.rackList}>
        {rackOptions.map(r => {
          const selected = r.id === newRackId;
          const stat = isOut
            ? `available ${app.availableOn(r.code, line.skuCode)}`
            : `on hand ${app.rackUnits(r.code)}`;
          return (
            <Pressable
              key={r.id}
              onPress={() => setNewRackId(selected ? null : r.id)}
              style={[styles.rackRow, selected && styles.rackRowOn]}>
              <View
                style={[
                  styles.dot,
                  {backgroundColor: color.fill[app.rackFillColor(r.fillLevel)]},
                ]}
              />
              <Text style={styles.rackCode}>{r.code}</Text>
              <Text style={styles.meta}>{stat}</Text>
            </Pressable>
          );
        })}
        {rackOptions.length === 0 ? (
          <Text style={styles.empty}>
            {isOut
              ? 'No other rack holds enough available stock.'
              : 'No other rack to move to.'}
          </Text>
        ) : null}
      </View>
      {card('SEND BACK', 'Picker retries the same line.', () =>
        void run('sent_back', 'Picker retries the same line.'),
      )}
      {card(
        'DISMISS LINE',
        isOut
          ? 'Cancels the line. Nothing moves. Reservation released.'
          : 'Cancels the line. Nothing moves.',
        () =>
          void run(
            'dismissed',
            isOut
              ? 'Cancels the line. Nothing moves. Reservation released.'
              : 'Cancels the line. Nothing moves.',
          ),
      )}
      <View style={styles.noteWrap}>
        <Field
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          placeholder="Told the picker…"
        />
      </View>
    </>
  );
};

const ReviewPanel = ({
  request,
  onClose,
}: {
  request: CatalogRequest;
  onClose: () => void;
}) => {
  const app = useAppData();
  const ui = useAppUi();
  const styles = useThemedStyles(makeStyles);
  const photo = useSkuPhoto();
  const [name, setName] = useState(request.name);
  const [skuCode, setSkuCode] = useState(request.skuCode);
  const [pack, setPack] = useState(String(request.packQty));
  const [skuError, setSkuError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const approve = () => {
    const packQty = parseInt(pack, 10) || 0;
    Alert.alert('Approve?', `Create ${name.trim() || request.name} in the catalog?`, [
      {text: 'CANCEL', style: 'cancel'},
      {
        text: 'APPROVE',
        onPress: async () => {
          setBusy(true);
          setSkuError('');
          const res = await app.approveCatalogRequest({
            request: request.id,
            name: name.trim() || null,
            skuCode: skuCode.trim() || null,
            packQty: packQty || null,
          });
          setBusy(false);
          if (res.error) {
            if (isAlreadyDone(res.error)) {
              vibrateSuccess();
              app.say('Already recorded');
              onClose();
              return;
            }
            if (/sku code/i.test(res.error)) {
              setSkuError(res.error);
            } else {
              app.setBanner({title: 'Not approved', text: res.error});
            }
            return;
          }
          if (res.sku && photoUri) {
            const up = await photo.upload(res.sku.id, photoUri);
            if (!up.ok) {
              app.say(`Added, but the photo failed: ${up.error}`);
              onClose();
              return;
            }
            const photoErr = await app.setSkuPhoto({
              sku: res.sku.id,
              path: up.path,
            });
            if (photoErr) {
              app.say(`Added, but the photo failed: ${photoErr}`);
              onClose();
              return;
            }
          }
          app.say(
            `${name.trim() || request.name} added. ${request.requestedByName} has been told.`,
          );
          onClose();
        },
      },
    ]);
  };

  const reject = (reason: string) => {
    void (async () => {
      setBusy(true);
      const err = await app.rejectCatalogRequest({
        request: request.id,
        reason,
      });
      setBusy(false);
      if (err) {
        if (isAlreadyDone(err)) {
          vibrateSuccess();
          app.say('Already recorded');
          onClose();
          return;
        }
        app.setBanner({title: 'Not rejected', text: err});
        return;
      }
      app.say('Request rejected.');
      onClose();
    })();
  };

  return (
    <>
      <BackRow onBack={onClose} />
      {ui.banner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{ui.banner.title}</Text>
          <Text style={styles.bannerText}>{ui.banner.text}</Text>
        </View>
      ) : null}
      <View style={styles.panelHead}>
        <Text style={styles.barcode}>{request.barcode}</Text>
        <Text style={styles.meta}>
          by {request.requestedByName} · {atTime(request.createdAt)}
        </Text>
        {request.note ? <Text style={styles.note}>{request.note}</Text> : null}
      </View>
      <View style={styles.form}>
        <Field label="Name" value={name} onChangeText={setName} />
        <View style={{height: 14}} />
        <Field
          label="SKU code"
          value={skuCode}
          onChangeText={t => {
            setSkuCode(t.toUpperCase());
            setSkuError('');
          }}
          autoCapitalize="characters"
        />
        {skuError ? <Text style={styles.skuError}>{skuError}</Text> : null}
        <View style={{height: 14}} />
        <Field
          label="Units in each box"
          value={pack}
          onChangeText={t => setPack(t.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
        />
        <View style={{height: 14}} />
        <Pressable
          onPress={async () => {
            const uri = await photo.pick();
            if (uri) setPhotoUri(uri);
          }}
          style={styles.photoBtn}>
          <Text style={styles.photoTxt}>
            {photoUri ? 'CHANGE PHOTO' : 'ADD PHOTO'}
          </Text>
        </Pressable>
        <View style={{height: 14}} />
        <PrimaryButton
          label={busy ? 'WORKING…' : 'APPROVE'}
          onPress={approve}
          disabled={busy}
        />
        <View style={{height: 8}} />
        <Pressable
          onPress={busy ? undefined : () => setRejecting(true)}
          disabled={busy}
          style={styles.rejectBtn}>
          <Text style={styles.rejectTxt}>REJECT</Text>
        </Pressable>
      </View>
      {rejecting ? (
        <ReasonSheet
          title="Reject request?"
          body={`${request.name} stays out of the catalog. The requester is told why.`}
          confirmLabel="REJECT REQUEST"
          busy={busy}
          onConfirm={reject}
          onKeep={() => setRejecting(false)}
        />
      ) : null}
    </>
  );
};

const BackRow = ({onBack}: {onBack: () => void}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable onPress={onBack} style={styles.back}>
      <Text style={styles.backTxt}>‹ Back</Text>
    </Pressable>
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
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  back: {
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  backTxt: {
    fontFamily: font.extraBold,
    fontSize: 14,
    letterSpacing: 0.6,
    color: color.ink,
  },
  row: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  rowMain: {flex: 1, minWidth: 0},
  rowNav: {flex: 1, minWidth: 0},
  rowSide: {alignItems: 'flex-end' as const, gap: 6},
  kicker: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  name: {fontFamily: font.semibold, fontSize: 15, color: color.ink},
  meta: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  diff: {color: color.accent700},
  barcode: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  note: {fontFamily: font.regular, fontSize: 13, color: color.ink, marginTop: 4},
  kindPill: {
    backgroundColor: color.accent,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  kindTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: color.white,
  },
  chev: {fontFamily: font.regular, fontSize: 16, color: color.n600},
  sheetNo: {
    fontFamily: font.extraBold,
    fontSize: 20,
    letterSpacing: -0.4,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  receivedBtn: {
    backgroundColor: color.accent,
    minHeight: 48,
    minWidth: 96,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 12,
  },
  receivedTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: color.white,
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  panelHead: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
    gap: 4,
  },
  card: {
    minHeight: 64,
    marginHorizontal: 18,
    marginTop: 12,
    borderWidth: 1,
    borderColor: color.ink,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 4,
  },
  cardOff: {borderColor: color.n400, opacity: 0.55},
  cardTitle: {
    fontFamily: font.extraBold,
    fontSize: 16,
    letterSpacing: -0.1,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  cardOffTxt: {color: color.n600},
  cardSub: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  fillLabel: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    marginTop: 12,
    marginBottom: 6,
    paddingHorizontal: 18,
  },
  fills: {
    flexDirection: 'row' as const,
    gap: 6,
    paddingHorizontal: 18,
  },
  fill: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 2,
  },
  fillOn: {borderColor: color.ink, backgroundColor: color.ink},
  fillTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    color: color.ink,
    textAlign: 'center' as const,
  },
  fillOnTxt: {color: color.onInk},
  rackList: {paddingHorizontal: 18, paddingTop: 8, gap: 6},
  rackRow: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingHorizontal: 12,
  },
  rackRowOn: {borderColor: color.ink, backgroundColor: color.n200},
  dot: {width: 8, height: 8},
  rackCode: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  noteWrap: {paddingHorizontal: 18, paddingTop: 14},
  form: {paddingHorizontal: 18, paddingTop: 16},
  skuError: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.accent700,
    marginTop: 6,
  },
  photoBtn: {
    borderWidth: 2,
    borderColor: color.ink,
    minHeight: 56,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    opacity: 0.55,
  },
  photoTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: color.ink,
  },
  rejectBtn: {
    minHeight: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  rejectTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: color.accent700,
  },
  recentRow: {
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  recentTxt: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
});
