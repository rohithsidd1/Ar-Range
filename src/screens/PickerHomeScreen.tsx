import {useGo} from '../navigation/go';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {clockLabel, useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import type {SheetLine} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  BottomBar,
  Card,
  Pill,
  PrimaryButton,
  RackTag,
  Screen,
  TertiaryButton,
  TextButton,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {Icon} from '../ui/Icon';
import {SkuThumb} from '../ui/scan/CatalogPicker';
import {SkuPhoto} from '../ui/SkuPhoto';
import {tapLight, success as hapticSuccess} from '../platform/haptics';
import {statusTone, statusWord} from './home/data';
import {WideCta, WideLineRow, WideSheetCard, type WideRow} from './picker/PickerHomeWide';
import {FinishedCard, NoSheetBody, type Finished} from './picker/PickerHomeEmpty';

type Props = NativeStackScreenProps<RootStackParamList, 'PickerHome'>;

const LinePhoto = ({line}: {line: SheetLine}) => {
  const app = useAppData();
  const sku = app.skuByCode(line.skuCode);
  if (!sku) {
    return <SkuThumb uri={null} name={line.skuName} size={64} />;
  }
  return <SkuPhoto sku={sku} size={64} />;
};

const packLineFor = (l: SheetLine, tr: (k: string) => string): string | null =>
  l.packMode && l.boxCount ? `${l.boxCount} ${tr('boxesWord')} × ${l.packQty}` : null;

export const PickerHomeScreen = ({}: Props) => {
  const go = useGo();
  const app = useAppData();
  const tr = useStrings();
  const say = app.say;
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {isWideLandscape} = useLayout();

  const appRef = useRef(app);
  appRef.current = app;
  const active = app.myActiveSheet();
  const activeId = active ? active.id : null;
  const prevId = useRef<string | null>(null);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [takenBack, setTakenBack] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);

  useEffect(() => {
    if (activeId) {
      prevId.current = activeId;
      return;
    }
    const lastId = prevId.current;
    prevId.current = null;
    if (!lastId) {
      return;
    }
    const s = appRef.current.sheetById(lastId);
    if (
      s &&
      ((s.type === 'in' && s.status === 'completed') ||
        (s.type === 'out' && s.status === 'picked'))
    ) {
      const kept = s.lines.filter(l => l.status !== 'cancelled');
      setFinished({
        number: s.number,
        type: s.type,
        lines: kept.length,
        units: kept.reduce((n, l) => n + l.qtyUnits, 0),
        desk: s.lines.filter(l => l.status === 'backlogged').length,
      });
      setTakenBack(null);
      hapticSuccess();
      if (finishTimer.current) {
        clearTimeout(finishTimer.current);
      }
      finishTimer.current = setTimeout(() => setFinished(null), 10000);
    } else {
      setTakenBack(s ? s.number : '');
      setFinished(null);
    }
  }, [activeId]);

  useEffect(() => {
    return () => {
      if (finishTimer.current) {
        clearTimeout(finishTimer.current);
      }
    };
  }, []);

  const live = useLiveReload(true, 'sheets');

  const me = app.me;
  if (!me) {
    return null;
  }

  /**
   * SETTINGS, REACHABLE.
   *
   * `PickerSettingsScreen` has been registered on the picker stack as `Settings`
   * for a while — account card, five rows, sign out — and nothing in the picker
   * linked to it. Staff get there through the More tab; the picker has no tabs,
   * and its header carried a bell and nothing else, so the picker could not sign
   * out at all.
   *
   * The disc sits beside the bell: two round controls in the header's trailing
   * group, the bell for messages and the gear for settings, which is what every
   * other shell in the app does.
   */
  const settingsAction = [
    {icon: 'settings' as const, label: tr('settingsTitle'), onPress: () => go('Settings')},
  ];

  const fillWords = [tr('fillEmpty'), tr('fillLow'), tr('fillHalf'), tr('fillHigh'), tr('fillFull')];
  const rackFill = (l: SheetLine): 0 | 1 | 2 | 3 | 4 => {
    const r = app.racks.find(x => x.id === l.rackId);
    const f = r?.fillLevel ?? 0;
    return (f < 0 ? 0 : f > 4 ? 4 : f) as 0 | 1 | 2 | 3 | 4;
  };

  if (finished && !active) {
    return (
      <FinishedCard
        finished={finished}
        tr={tr}
        onBack={() => {
          if (finishTimer.current) {
            clearTimeout(finishTimer.current);
          }
          setFinished(null);
        }}
      />
    );
  }

  if (!active) {
    // Desk queue without an active sheet: goods the picker was told to bring
    // to the desk stay actionable after their sheet completes — the backlog
    // item (awaiting_desk) outlives the sheet, so this filters the desk
    // bucket itself, not the sheet's lines.
    const myDesk = app.backlog.filter(
      b =>
        b.status === 'awaiting_desk' &&
        app.sheets.some(s => s.id === b.sourceSheetId && s.assignedTo === me.id),
    );
    const claim = async (id: string) => {
      if (claiming) return;
      setClaiming(id);
      const err = await app.claimBacklog({item: id});
      setClaiming(null);
      say(err ?? tr('keptAtDeskDone'));
    };
    return (
      <Screen
        title={tr('myWork')}
        sub={me.name}
        compact={false}
        live
        headerActions={settingsAction}
        bell={{
          count: app.unreadCount,
          onPress: () => go('Notifications'),
        }}>
        {myDesk.length > 0 ? (
          <View style={styles.deskQueue}>
            {myDesk.map(b => (
              <Card key={b.id} scale="picker" gapless gap={space.x3}>
                <View style={styles.lineRow}>
                  <SkuThumb uri={null} name={b.skuName} size={64} />
                  <View style={styles.lineMid}>
                    <T v="h3" scale="picker" numberOfLines={2}>
                      {b.skuName}
                    </T>
                    <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                      {`${b.qtyUnits} ${tr('units')} · ${b.sourceSheetNumber}`}
                    </T>
                    <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
                      {tr('bringToDesk')}
                    </T>
                  </View>
                  <View style={styles.unitsCol}>
                    <Pill text={tr('pickerTagToDesk')} tone="warn" />
                  </View>
                </View>
                {b.keptBy ? (
                  <View style={styles.keptRow}>
                    <Icon name="check" size={20} color={color.statusText.green} />
                    <T v="h3" scale="picker" color="ok" numberOfLines={2}>
                      {tr('keptAtDeskDone')}
                    </T>
                  </View>
                ) : (
                  <PrimaryButton
                    picker
                    label={tr('keptAtDeskBtn')}
                    icon="check"
                    onPress={() => {
                      void claim(b.id);
                    }}
                    busy={claiming === b.id}
                    disabled={claiming != null}
                  />
                )}
              </Card>
            ))}
          </View>
        ) : null}
        <NoSheetBody
          offline={live.failed}
          busy={live.busy}
          takenBack={takenBack}
          syncedAt={app.cloudSyncedAt ? String(app.cloudSyncedAt) : null}
          clockLabel={iso => clockLabel(Number(iso))}
          onRetry={live.onReload}
          tr={tr}
        />
      </Screen>
    );
  }

  const d = app.derived(active);
  const progress = d.totalLines > 0 ? Math.min(1, d.doneLines / d.totalLines) : 0;
  const ordered = [...active.lines].sort((a, b) => a.position - b.position);
  const pending = ordered.filter(l => l.status === 'pending');
  const rest = ordered.filter(l => l.status === 'pending' || l.status === 'escalated').slice(1);
  const deskLines = ordered.filter(l => l.status === 'backlogged');
  const restGroups: Array<{rack: string; lines: SheetLine[]}> = [];
  rest.forEach(l => {
    const g = restGroups.find(gg => gg.rack === l.rackCode);
    if (g) {
      g.lines.push(l);
    } else {
      restGroups.push({rack: l.rackCode, lines: [l]});
    }
  });
  const first = pending[0] ?? null;
  const firstVerb = first ? (active.type === 'in' ? tr('putVerb') : tr('takeVerb')) : '';
  const goLabel = first
    ? tr('goToRackFmt', {rack: first.rackCode})
    : '';

  const sheetCard = (
    /*
     * `gap` 8, because `cardBody` carries no gap of its own. This card stacks six
     * components — the number, two status pills, two count lines and the action —
     * and they were sitting on nothing but the type scale's line boxes: on the
     * picker scale, where every role is larger, that read as one block rather than
     * as rows. 8 is the grid's own step and it holds at every scale.
     */
    <Card scale="picker" gapless gap={space.x2}>
      {/*
        THE NUMBER LEADS, THEN THE STATUS.

        It was two pills first and the number third, so the thing that identifies
        the job was below two words of state on a screen the picker opens to find
        out WHICH job they are on. The number is the title; the tags are the
        state, and the state reads fine one line under it. This is also the order
        the staff sheets board uses, so a sheet has one anatomy across both roles
        rather than two.

        NO CLOCK IN THE CARD. It was `live.clock` — the same string the header
        prints beside its green dot, so the same value appeared twice within forty
        points of the same screen, and the second copy carried no fact the first
        one did not: both are the last sync, not the sheet's age. The sync state
        belongs to the header, where the dot explains what it means.
      */}
      <T v="h2" scale="picker" numberOfLines={1}>
        {active.number}
      </T>
      <View style={styles.tagRow}>
        <Pill text={active.type === 'in' ? tr('pickerTagIn') : tr('pickerTagOut')} tone={active.type === 'in' ? 'in' : 'out'} />
        <Pill text={statusWord(active.status, tr)} tone={statusTone(active.status)} />
      </View>
      <T v="body" scale="picker" color="secondary" numberOfLines={1}>
        {`${d.totalLines} ${tr('linesWord')}, ${d.totalUnits} ${tr('units')}`}
      </T>
      <T v="bodyStrong" scale="picker" numberOfLines={1}>
        {tr('ofDone', {done: String(d.doneLines), total: String(d.totalLines)})}
      </T>
      <View style={styles.track}>
        <View
          style={[styles.bar, {backgroundColor: color.statusText.green, width: `${progress * 100}%`}]}
        />
      </View>
      <TertiaryButton
        label={tr('reportProblem')}
        icon="flag"
        destructive
        onPress={() => {
          tapLight();
          go('PickerProblem', {});
        }}
      />
    </Card>
  );

  const upNext = first ? (
    <View style={styles.section}>
      <T v="label" scale="picker" color="primary" numberOfLines={1}>
        {tr('upNext')}
      </T>
      {/* 12 between its four blocks: the caption, the capsule, the divider and the
          line. The capsule is 52 tall, so it needs a real gap from the caption
          above it — not the row's own padding, which would have been spacing the
          row rather than the card. */}
      <Card
        scale="picker"
        gapless
        gap={space.x3}
        onPress={() => go('PickerLine', {lineId: first.id})}>
        <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
          {active.type === 'in' ? tr('goToRack') : tr('takeFrom')}
        </T>
        {/*
          No padding on this row. It is a child of a `scale="picker"` card, which
          already pads 20, so the capsule was sitting 28 from the card's top
          border and 28 from the divider below it — 52 tall in a channel nearly
          twice its height, which is what made the capsule look adrift in the
          middle of the card rather than aligned with the caption above it and
          the line row below.
        */}
        <View style={styles.rackRow}>
          <RackTag code={first.rackCode} picker level={rackFill(first)} word={fillWords[rackFill(first)]} />
        </View>
        <View style={styles.divider} />
        <View style={styles.lineRow}>
          <LinePhoto line={first} />
          <View style={styles.lineMid}>
            <T v="h3" scale="picker" numberOfLines={2}>
              {first.skuName}
            </T>
            {packLineFor(first, tr) ? (
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {packLineFor(first, tr)}
              </T>
            ) : null}
            <View style={styles.verbRow}>
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {firstVerb}
              </T>
              <T v="hero" scale="picker" numeric numberOfLines={1}>
                {String(first.qtyUnits)}
              </T>
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {tr('units')}
              </T>
            </View>
          </View>
        </View>
      </Card>
    </View>
  ) : null;

  const later = (
    <View style={styles.section}>
      <View style={styles.laterHead}>
        <T v="label" scale="picker" color="primary" numberOfLines={1}>
          {tr('later')}
        </T>
        <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
          {rest.length === 1 ? tr('oneLine') : `${rest.length} ${tr('linesWord')}`}
        </T>
      </View>
      {restGroups.map(g => (
        <View key={g.rack} style={styles.group}>
          <View style={styles.groupHead}>
            <RackTag
              code={g.rack}
              picker
              level={rackFill(g.lines[0])}
              word={fillWords[rackFill(g.lines[0])]}
            />
            {/*
              The group's own count, but ONLY when there is more than one group.
              With a single group it is the same number the section heading
              already printed sixty points above it — `LATER · 1 line` and then
              `1 line` again on the same rack row, which is the same fact said
              twice. With several groups the per-rack counts are new information
              and the section total is not enough on its own.
            */}
            {restGroups.length > 1 ? (
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {g.lines.length === 1 ? tr('oneLine') : `${g.lines.length} ${tr('linesWord')}`}
              </T>
            ) : null}
          </View>
          {g.lines.map(l => {
            const waiting = l.status === 'escalated';
            return (
              <Card
                key={l.id}
                scale="picker"
                gapless
                onPress={
                  waiting
                    ? () => say(tr('managerLooking'))
                    : () => go('PickerLine', {lineId: l.id})
                }>
                <View style={styles.lineRow}>
                  <LinePhoto line={l} />
                  <View style={styles.lineMid}>
                    <T v="h3" scale="picker" numberOfLines={2}>
                      {l.skuName}
                    </T>
                    {packLineFor(l, tr) ? (
                      <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                        {packLineFor(l, tr)}
                      </T>
                    ) : null}
                  </View>
                  {waiting ? (
                    <Pill text={tr('pickerTagProblem')} tone="bad" />
                  ) : (
                    <View style={styles.unitsCol}>
                      <T v="h2" scale="picker" numeric numberOfLines={1}>
                        {String(l.qtyUnits)}
                      </T>
                      <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                        {tr('units')}
                      </T>
                    </View>
                  )}
                </View>
              </Card>
            );
          })}
        </View>
      ))}
      {pending.length === 0 && rest.length === 0 && deskLines.length === 0 ? (
        <T v="body" scale="picker" color="secondary" numberOfLines={2}>
          {tr('nothingPending')}
        </T>
      ) : null}
      {deskLines.map(l => (
        <Card key={l.id} scale="picker" gapless>
          <View style={styles.lineRow}>
            <LinePhoto line={l} />
            <View style={styles.lineMid}>
              <T v="h3" scale="picker" numberOfLines={2}>
                {l.skuName}
              </T>
              {packLineFor(l, tr) ? (
                <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                  {packLineFor(l, tr)}
                </T>
              ) : null}
              <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
                {tr('bringToDesk')}
              </T>
            </View>
            <View style={styles.unitsCol}>
              <Pill text={tr('pickerTagToDesk')} tone="warn" />
              <T v="h2" scale="picker" numeric numberOfLines={1}>
                {String(l.qtyUnits)}
              </T>
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {tr('units')}
              </T>
            </View>
          </View>
        </Card>
      ))}
    </View>
  );

  const offlineCard = live.failed ? (
    <Card scale="picker" gapless>
      <View style={styles.noticeRow}>
        <View style={[styles.noticeDisc, {backgroundColor: color.tint.amber}]}>
          <Icon name="wifi-off" size={20} color={color.statusText.amber} />
        </View>
        <View style={styles.noticeMid}>
          <T v="h3" scale="picker" numberOfLines={1}>
            {tr('offlineTitle')}
          </T>
          <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
            {app.cloudSyncedAt
              ? tr('syncedAtFmt', {time: clockLabel(app.cloudSyncedAt)})
              : tr('checkingEvery')}
          </T>
        </View>
        <TextButton label={tr('retryShort')} onPress={live.onReload} />
      </View>
    </Card>
  ) : null;

  const portrait = (
    <>
      {offlineCard}
      {sheetCard}
      {upNext}
      {later}
    </>
  );

  /**
   * `29 — My work, landscape` — two columns, 16 apart, 20 of padding and 16
   * under. The left column is the sheet card and the rack it wants next; the
   * right is everything later and the call to action, because a 60-high
   * bottom bar would take a sixth of a 360-high screen.
   */
  const wideRows: WideRow[] = rest.map(l => ({
    line: l,
    level: rackFill(l),
    word: fillWords[rackFill(l)],
    unitsWord: tr('units'),
    units: l.qtyUnits,
    waiting: l.status === 'escalated',
    toDesk: false,
    onPress:
      l.status === 'escalated'
        ? () => say(tr('managerLooking'))
        : () => go('PickerLine', {lineId: l.id}),
  })).concat(
    deskLines.map(l => ({
      line: l,
      level: rackFill(l),
      word: fillWords[rackFill(l)],
      unitsWord: tr('units'),
      units: l.qtyUnits,
      waiting: false,
      toDesk: true,
      onPress: () => {},
    })),
  );

  const landscape = (
    <View style={styles.twoPane}>
      <View style={styles.pane}>
        {offlineCard}
        <WideSheetCard
          sheet={active}
          number={active.number}
          done={tr('shortDoneFmt', {
            done: String(d.doneLines),
            total: String(d.totalLines),
          })}
          progress={progress}
        />
        {first ? (
          <Card scale="picker" gapless onPress={() => go('PickerLine', {lineId: first.id})}>
            <View style={styles.rackRow}>
              <RackTag
                code={first.rackCode}
                picker
                level={rackFill(first)}
                word={fillWords[rackFill(first)]}
              />
            </View>
            <View style={styles.divider} />
            <View style={styles.lineRow}>
              <LinePhoto line={first} />
              <View style={styles.lineMid}>
                <T v="h3" scale="picker" numberOfLines={2}>
                  {first.skuName}
                </T>
                {packLineFor(first, tr) ? (
                  <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                    {packLineFor(first, tr)}
                  </T>
                ) : null}
                <View style={styles.verbRow}>
                  <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                    {firstVerb}
                  </T>
                  <T v="h2" scale="picker" numeric numberOfLines={1}>
                    {String(first.qtyUnits)}
                  </T>
                  <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                    {tr('units')}
                  </T>
                </View>
              </View>
            </View>
          </Card>
        ) : null}
      </View>
      <View style={styles.pane}>
        <View style={styles.laterHead}>
          <T v="label" scale="picker" color="primary" numberOfLines={1}>
            {tr('later')}
          </T>
        </View>
        {wideRows.map(row => (
          <WideLineRow key={row.line.id} row={row} />
        ))}
        {first ? (
          <WideCta
            label={goLabel}
            onPress={() => {
              tapLight();
              go('PickerLine', {lineId: first.id});
            }}
          />
        ) : null}
      </View>
    </View>
  );

  return (
    // Round 12: `list` is gone — the body scrolls, and that scroll is the
    // shell's now, so the 16 under the header hairline is the primitive's. The
    // screen keeps its own `liveState` either way.
    <Screen
      title={tr('myWork')}
      sub={me.name}
      compact={false}
      live
      liveState={live}
      headerActions={settingsAction}
      bell={{
        count: app.unreadCount,
        onPress: () => go('Notifications'),
      }}
      footer={
        first && !isWideLandscape ? (
          <BottomBar>
            <PrimaryButton
              label={goLabel}
              onPress={() => {
                tapLight();
                go('PickerLine', {lineId: first.id});
              }}
              picker
            />
          </BottomBar>
        ) : undefined
      }>
      <View style={styles.listBody}>
        {isWideLandscape ? landscape : portrait}
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  loading: {paddingHorizontal: space.x5, paddingVertical: space.x4, gap: space.x3},
  emptyWrap: {paddingHorizontal: space.x5, paddingVertical: space.x2, gap: space.x3},
  skelCol: {gap: space.x2},
  skelColFlex: {flex: 1, minWidth: 0, gap: space.x2},
  skelRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  listBody: {gap: space.x4},
  twoPane: {flexDirection: 'row' as const, gap: space.x4, alignItems: 'flex-start' as const},
  pane: {flex: 1, minWidth: 0, gap: space.x4},
  section: {gap: space.x3},
  laterHead: {flexDirection: 'row' as const, alignItems: 'baseline' as const, justifyContent: 'space-between' as const, gap: space.x3},
  group: {gap: space.x3},
  /**
   * The rack group header is deliberately NOT in a card — it labels the line cards
   * under it — so it has to borrow the card's own padding to sit on the same
   * column as their contents.
   *
   * Without it the capsule started 20 px LEFT of the line cards' text: the
   * `scale="picker"` cards pad 20 inside the shell's 20 gutter, so their content
   * is at 40, while a bare row on the page background is at 20. The same capsule
   * therefore appeared at two different left edges on one screen — inside the
   * "up next" card at 40+20 and bare under "later" at 20 — which is what made it
   * read as unresolved rather than as a deliberate label.
   */
  groupHead: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: space.x3,
    paddingHorizontal: layout.cardPaddingPicker,
  },
  tagRow: {flexDirection: 'row' as const, gap: space.x2, alignItems: 'center' as const},
  track: {height: 4, backgroundColor: color.n200, marginTop: space.x1},
  bar: {height: 4},
  rackRow: {flexDirection: 'row' as const, alignItems: 'center' as const},
  divider: {height: 1, backgroundColor: color.divider},
  lineRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  lineMid: {flex: 1, minWidth: 0, gap: 2},
  verbRow: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: space.x2, flexWrap: 'wrap' as const},
  unitsCol: {alignItems: 'flex-end' as const, gap: 0},
  /** Desk queue above the empty body: one card per item awaiting the desk. */
  deskQueue: {gap: space.x3},
  keptRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
  noticeRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  noticeDisc: {width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, justifyContent: 'center' as const},
  noticeMid: {flex: 1, minWidth: 0, gap: 2},
  finishedRoot: {flex: 1, backgroundColor: color.ground},
  finishedBody: {flexGrow: 1, alignItems: 'center' as const, justifyContent: 'center' as const, gap: space.x3, paddingHorizontal: space.x5, paddingVertical: space.x6},
  finishedDisc: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  finishedBtn: {alignSelf: 'stretch' as const, marginTop: space.x4},
});
