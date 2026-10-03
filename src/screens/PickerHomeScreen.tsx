import {useGo} from '../navigation/go';
import React, {useEffect, useRef, useState} from 'react';
import {ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {clockLabel, useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import type {SheetLine} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  BottomBar,
  Card,
  EmptyState,
  OfflineState,
  Pill,
  PrimaryButton,
  RackTag,
  Screen,
  Skeleton,
  TertiaryButton,
  TextButton,
  toneForTag,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {Icon} from '../ui/Icon';
import {SkuThumb} from '../ui/scan/CatalogPicker';
import {SkuPhoto} from '../ui/SkuPhoto';
import {tapLight, success as hapticSuccess} from '../platform/haptics';
import {scrollDefaults} from '../platform/scroll';
import {fillTemplate} from './picker/shared';

type Props = NativeStackScreenProps<RootStackParamList, 'PickerHome'>;

type Finished = {
  number: string;
  type: 'in' | 'out';
  lines: number;
  units: number;
};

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
  const {isLandscape} = useLayout();

  const appRef = useRef(app);
  appRef.current = app;
  const active = app.myActiveSheet();
  const activeId = active ? active.id : null;
  const prevId = useRef<string | null>(null);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [takenBack, setTakenBack] = useState<string | null>(null);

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

  const fillWords = [tr('fillEmpty'), tr('fillLow'), tr('fillHalf'), tr('fillHigh'), tr('fillFull')];
  const rackFill = (l: SheetLine): 0 | 1 | 2 | 3 | 4 => {
    const r = app.racks.find(x => x.id === l.rackId);
    const f = r?.fillLevel ?? 0;
    return (f < 0 ? 0 : f > 4 ? 4 : f) as 0 | 1 | 2 | 3 | 4;
  };

  if (finished && !active) {
    const done = finished.type === 'in';
    return (
      <ScrollView
        style={styles.finishedRoot}
        contentContainerStyle={styles.finishedBody}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.finishedDisc, {backgroundColor: done ? color.tint.green : color.tint.red}]}>
          <Icon
            name={done ? 'check' : 'shopping-cart'}
            size={32}
            color={done ? color.statusText.green : color.statusText.red}
          />
        </View>
        <T v="h1" scale="picker" align="center" numberOfLines={3}>
          {done ? tr('allShelved') : tr('takeTrolley')}
        </T>
        <Pill text={finished.type === 'in' ? 'IN' : 'OUT'} tone={finished.type === 'in' ? 'in' : 'out'} />
        <T v="h2" scale="picker" align="center" numberOfLines={1}>
          {finished.number}
        </T>
        <T v="body" scale="picker" color="secondary" align="center" numberOfLines={1}>
          {`${finished.lines} ${tr('linesWord')}, ${finished.units} ${tr('units')}`}
        </T>
        <View style={styles.finishedBtn}>
          <PrimaryButton
            label={tr('backToMyWork')}
            onPress={() => {
              tapLight();
              if (finishTimer.current) {
                clearTimeout(finishTimer.current);
              }
              setFinished(null);
            }}
            variant="outline"
            picker
          />
        </View>
      </ScrollView>
    );
  }

  if (!active) {
    return (
      <Screen
        title={tr('myWork')}
        sub={me.name}
        compact={false}
        live
        bell={{
          count: app.unreadCount,
          onPress: () => go('Notifications'),
        }}>
        {live.failed ? (
          <OfflineState
            title={tr('offlineTitle')}
            synced={
              app.cloudSyncedAt
                ? fillTemplate(tr('syncedAtFmt'), {time: clockLabel(app.cloudSyncedAt)})
                : tr('checkingEvery')
            }
            onRetry={live.onReload}
          />
        ) : live.busy ? (
          <View style={styles.loading}>
            <Card scale="picker" gapless>
              <View style={styles.skelCol}>
                <Skeleton h={24} w="40%" />
                <Skeleton h={20} w="70%" />
                <Skeleton h={20} w="55%" />
                <Skeleton h={4} w="100%" />
              </View>
            </Card>
            <T v="label" scale="picker" color="secondary" numberOfLines={1}>
              {tr('upNext')}
            </T>
            <Card scale="picker" gapless>
              <View style={styles.skelRow}>
                <Skeleton h={64} w={64} />
                <View style={styles.skelColFlex}>
                  <Skeleton h={20} w="60%" />
                  <Skeleton h={16} w="40%" />
                  <Skeleton h={16} w={64} />
                </View>
              </View>
            </Card>
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            {takenBack !== null ? (
              <Card scale="picker" gapless>
                <View style={styles.noticeRow}>
                  <View style={[styles.noticeDisc, {backgroundColor: color.tint.amber}]}>
                    <Icon name="rotate-ccw" size={20} color={color.statusText.amber} />
                  </View>
                  <View style={styles.noticeMid}>
                    <T v="h3" scale="picker" numberOfLines={2}>
                      {tr('takenBack')}
                    </T>
                    {takenBack ? (
                      <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                        {takenBack}
                      </T>
                    ) : null}
                  </View>
                </View>
              </Card>
            ) : null}
            <EmptyState
              icon="clipboard-list"
              title={tr('nothingYet')}
              body={tr('waitForSheet')}
            />
          </View>
        )}
      </Screen>
    );
  }

  const d = app.derived(active);
  const progress = d.totalLines > 0 ? Math.min(1, d.doneLines / d.totalLines) : 0;
  const ordered = [...active.lines].sort((a, b) => a.position - b.position);
  const pending = ordered.filter(l => l.status === 'pending');
  const rest = ordered.filter(l => l.status === 'pending' || l.status === 'escalated').slice(1);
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
    ? fillTemplate(tr('goToRackFmt'), {rack: first.rackCode})
    : '';

  const sheetCard = (
    <Card scale="picker" gapless>
      <View style={styles.sheetTop}>
        <View style={styles.tagRow}>
          <Pill text={active.type === 'in' ? 'IN' : 'OUT'} tone={active.type === 'in' ? 'in' : 'out'} />
          <Pill text={active.status === 'in_progress' ? 'IN PROGRESS' : active.status.toUpperCase()} tone={toneForTag(active.status === 'in_progress' ? 'IN PROGRESS' : active.status.toUpperCase())} />
        </View>
        {live.clock ? (
          <T v="caption" scale="picker" color="secondary" numeric numberOfLines={1}>
            {live.clock}
          </T>
        ) : null}
      </View>
      <T v="h2" scale="picker" numberOfLines={1}>
        {active.number}
      </T>
      <T v="body" scale="picker" color="secondary" numberOfLines={1}>
        {`${d.totalLines} ${tr('linesWord')}, ${d.totalUnits} ${tr('units')}`}
      </T>
      <T v="bodyStrong" scale="picker" numberOfLines={1}>
        {fillTemplate(tr('ofDone'), {done: String(d.doneLines), total: String(d.totalLines)})}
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
      <Card scale="picker" gapless onPress={() => go('PickerLine', {lineId: first.id})}>
        <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
          {active.type === 'in' ? tr('goToRack') : tr('takeFrom')}
        </T>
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
            <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
              {g.lines.length === 1 ? tr('oneLine') : `${g.lines.length} ${tr('linesWord')}`}
            </T>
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
                    <Pill text="PROBLEM" tone="bad" />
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
      {pending.length === 0 && rest.length === 0 ? (
        <T v="body" scale="picker" color="secondary" numberOfLines={2}>
          {tr('nothingPending')}
        </T>
      ) : null}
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
              ? fillTemplate(tr('syncedAtFmt'), {time: clockLabel(app.cloudSyncedAt)})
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

  const landscape = (
    <View style={styles.twoPane}>
      <View style={styles.pane}>
        {offlineCard}
        {sheetCard}
        {upNext}
      </View>
      <View style={styles.pane}>{later}</View>
    </View>
  );

  return (
    <Screen
      title={tr('myWork')}
      sub={me.name}
      compact={false}
      live
      list
      liveState={live}
      bell={{
        count: app.unreadCount,
        onPress: () => go('Notifications'),
      }}
      footer={
        first ? (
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
      <ScrollView
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listBody}>
        {isLandscape ? landscape : portrait}
      </ScrollView>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  loading: {paddingHorizontal: space.x5, paddingVertical: space.x4, gap: space.x3},
  emptyWrap: {paddingHorizontal: space.x5, paddingVertical: space.x2, gap: space.x3},
  skelCol: {gap: space.x2},
  skelColFlex: {flex: 1, minWidth: 0, gap: space.x2},
  skelRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  listBody: {gap: space.x4, paddingBottom: space.x4},
  twoPane: {flexDirection: 'row' as const, gap: space.x4, alignItems: 'flex-start' as const},
  pane: {flex: 1, minWidth: 0, gap: space.x4},
  section: {gap: space.x3},
  laterHead: {flexDirection: 'row' as const, alignItems: 'baseline' as const, justifyContent: 'space-between' as const, gap: space.x3},
  group: {gap: space.x3},
  groupHead: {flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: space.x3},
  sheetTop: {flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: space.x2},
  tagRow: {flexDirection: 'row' as const, gap: space.x2, alignItems: 'center' as const},
  track: {height: 4, backgroundColor: color.n200, marginTop: space.x1},
  bar: {height: 4},
  rackRow: {flexDirection: 'row' as const, alignItems: 'center' as const, paddingVertical: space.x2},
  divider: {height: 1, backgroundColor: color.divider},
  lineRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  lineMid: {flex: 1, minWidth: 0, gap: 2},
  verbRow: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: space.x2, flexWrap: 'wrap' as const},
  unitsCol: {alignItems: 'flex-end' as const, gap: 0},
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
