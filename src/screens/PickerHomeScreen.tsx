import {useGo} from '../navigation/go';
import React, {useEffect, useRef, useState} from 'react';
import {Pressable, SectionList, View} from 'react-native';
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
  PrimaryButton,
  RackTag,
  Screen,
  Skeleton,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {SkuThumb} from '../ui/scan/CatalogPicker';
import {SkuPhoto} from '../ui/SkuPhoto';
import {ProblemPanel} from '../ui/picker/ProblemPanel';
import {pressFeedback} from '../platform/press';
import {success as hapticSuccess, tapLight} from '../platform/haptics';
import {scrollDefaults} from '../platform/scroll';

type Props = NativeStackScreenProps<RootStackParamList, 'PickerHome'>;

type Finished = {
  id: string;
  number: string;
  type: 'in' | 'out';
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

const chunkPairs = <T,>(rows: T[]): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += 2) {
    out.push(rows.slice(i, i + 2));
  }
  return out;
};

export const PickerHomeScreen = ({}: Props) => {
  const go = useGo();
  const app = useAppData();
  const tr = useStrings();
  const say = app.say;
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {isTablet} = useLayout();
  const press = pressFeedback('card', color.divider);

  const appRef = useRef(app);
  appRef.current = app;
  const active = app.myActiveSheet();
  const activeId = active ? active.id : null;
  const prevId = useRef<string | null>(null);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [takenBack, setTakenBack] = useState(false);
  const [problemOpen, setProblemOpen] = useState(false);
  const [showDone, setShowDone] = useState(false);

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
      const units = s.lines
        .filter(l => l.status !== 'cancelled')
        .reduce((n, l) => n + l.qtyUnits, 0);
      setFinished({id: s.id, number: s.number, type: s.type, units});
      setTakenBack(false);
      hapticSuccess();
      if (finishTimer.current) {
        clearTimeout(finishTimer.current);
      }
      finishTimer.current = setTimeout(() => setFinished(null), 10000);
    } else {
      setTakenBack(true);
      setFinished(null);
    }
  }, [activeId]);

  useEffect(() => {
    setShowDone(false);
    setProblemOpen(false);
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

  if (finished && !active) {
    const done = finished.type === 'in';
    return (
      <Screen
        title={tr('myWork')}
        compact={false}
        live
        bell={{
          count: app.unreadCount,
          onPress: () => go('Notifications'),
        }}>
        <Pressable
          onPress={() => {
            tapLight();
            if (finishTimer.current) {
              clearTimeout(finishTimer.current);
            }
            setFinished(null);
          }}
          accessibilityRole="button"
          accessibilityLabel={done ? tr('allShelved') : tr('takeTrolley')}
          android_ripple={press.android_ripple}
          style={s => [styles.finished, press.style(s)]}>
          <T v="h1" scale="picker" align="center" numberOfLines={3}>
            {done ? tr('allShelved') : tr('takeTrolley')}
          </T>
          <T v="body" scale="picker" align="center" numberOfLines={2}>
            {`${finished.number} · ${finished.units} ${tr('units')}`}
          </T>
        </Pressable>
      </Screen>
    );
  }

  if (!active) {
    if (live.failed) {
      return (
        <Screen
          title={tr('myWork')}
          compact={false}
          live
          list
          liveState={live}
          bell={{
            count: app.unreadCount,
            onPress: () => go('Notifications'),
          }}>
          <OfflineState
            synced={
              app.cloudSyncedAt
                ? `${tr('lastSyncAt')} ${clockLabel(app.cloudSyncedAt)}`
                : tr('checkingEvery')
            }
            onRetry={live.onReload}
          />
        </Screen>
      );
    }
    if (live.busy) {
      return (
        <Screen
          title={tr('myWork')}
          compact={false}
          live
          bell={{
            count: app.unreadCount,
            onPress: () => go('Notifications'),
          }}>
          <View style={styles.loading}>
            <T v="body" scale="picker" color="secondary" numberOfLines={1}>
              {tr('loadingWork')}
            </T>
            <Skeleton h={120} />
            <Skeleton h={120} />
            <Skeleton h={120} />
          </View>
        </Screen>
      );
    }
    return (
      <Screen
        title={tr('myWork')}
        compact={false}
        live
        bell={{
          count: app.unreadCount,
          onPress: () => go('Notifications'),
        }}>
        {takenBack ? (
          <View style={styles.takenBack}>
            <T v="h2" scale="picker" align="center" numberOfLines={2}>
              {tr('takenBack')}
            </T>
            <PrimaryButton
              label={tr('retryBtn')}
              onPress={() => {
                tapLight();
                setTakenBack(false);
                void app.refreshSheets();
              }}
              variant="outline"
              picker
            />
          </View>
        ) : (
          <EmptyState
            icon="clipboard-list"
            title={tr('nothingAssigned')}
            body={tr('waitForSheet')}
          />
        )}
        <T v="caption" scale="picker" color="secondary" align="center" numberOfLines={2}>
          {app.cloudSyncedAt
            ? `${tr('checkingEvery')} · ${tr('lastSyncAt')} ${clockLabel(app.cloudSyncedAt)}`
            : tr('checkingEvery')}
        </T>
        <BottomBar>
          <PrimaryButton
            label={tr('settingsBtn')}
            secondLine={tr('rolePicker')}
            onPress={() => go('Settings')}
            variant="outline"
            picker
          />
        </BottomBar>
      </Screen>
    );
  }

  const d = app.derived(active);
  const progress =
    d.totalLines > 0 ? Math.min(1, d.doneLines / d.totalLines) : 0;
  const ordered = [...active.lines].sort((a, b) => a.position - b.position);
  const pending = ordered.filter(l => l.status === 'pending');
  const escalated = ordered.filter(l => l.status === 'escalated');
  const doneLines = ordered.filter(l => l.status === 'done');
  const cancelled = ordered.filter(l => l.status === 'cancelled');
  const groups: Array<{rack: string; lines: SheetLine[]}> = [];
  pending.forEach(l => {
    const g = groups.find(gg => gg.rack === l.rackCode);
    if (g) {
      g.lines.push(l);
    } else {
      groups.push({rack: l.rackCode, lines: [l]});
    }
  });

  // Tablet: 2 cards per row — pair the lines inside each rack group.
  type Cell = {kind: 'pair'; pair: SheetLine[]} | {kind: 'single'; line: SheetLine};
  const cardSections: Array<{title: string; data: Cell[]}> = [];
  groups.forEach(g =>
    cardSections.push({
      title: g.rack,
      data: isTablet
        ? chunkPairs(g.lines).map(pair => ({kind: 'pair' as const, pair}))
        : g.lines.map(line => ({kind: 'single' as const, line})),
    }),
  );
  if (escalated.length > 0) {
    cardSections.push({
      title: tr('waitingSection'),
      data: isTablet
        ? chunkPairs(escalated).map(pair => ({kind: 'pair' as const, pair}))
        : escalated.map(line => ({kind: 'single' as const, line})),
    });
  }
  if (showDone) {
    const both = [...doneLines, ...cancelled];
    cardSections.push({
      title: tr('doneSection'),
      data: isTablet
        ? chunkPairs(both).map(pair => ({kind: 'pair' as const, pair}))
        : both.map(line => ({kind: 'single' as const, line})),
    });
  }

  const renderCard = (l: SheetLine) => {
    const tappable = l.status === 'pending';
    const done = l.status === 'done';
    const waiting = l.status === 'escalated';
    return (
      <Card
        scale="picker"
        gapless={isTablet}
        onPress={
          tappable
            ? () => go('PickerLine', {lineId: l.id})
            : done || waiting
              ? () => say(tr('managerLooking'))
              : undefined
        }>
        <View style={styles.cardInner}>
          <LinePhoto line={l} />
          <View style={styles.cardMid}>
            <T v="h3" scale="picker" numberOfLines={2}>
              {l.skuName}
            </T>
            <T v="mono" scale="picker" color="secondary" numeric numberOfLines={1}>
              {l.barcode}
            </T>
            <T v="hero" scale="picker" numeric numberOfLines={1}>
              {String(l.qtyUnits)}
            </T>
            <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
              {tr('units')}
            </T>
            {l.packMode && l.boxCount ? (
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {`${l.boxCount} ${tr('boxesWord')} × ${l.packQty}`}
              </T>
            ) : null}
            {done ? (
              <T v="h3" scale="picker" color="ok" numberOfLines={1}>
                {`✓ ${l.pickedQty ?? l.qtyUnits}`}
              </T>
            ) : null}
            {waiting ? (
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {tr('waitingManager')}
              </T>
            ) : null}
          </View>
          <RackTag code={l.rackCode} picker />
        </View>
      </Card>
    );
  };

  const header = (
    <View style={styles.plate}>
      <T v="h1" scale="picker" numberOfLines={1}>
        {active.number}
      </T>
      <T v="body" scale="picker" color="secondary" numberOfLines={2}>
        {`${d.totalLines} ${tr('linesWord')} · ${d.totalUnits} ${tr('units')}`}
      </T>
      <View style={styles.track}>
        <View
          style={[
            styles.bar,
            {
              backgroundColor:
                active.type === 'in' ? color.statusText.green : color.ink,
              width: `${progress * 100}%`,
            },
          ]}
        />
      </View>
      {pending.length === 0 && escalated.length === 0 ? (
        <T v="body" scale="picker" color="secondary" numberOfLines={2}>
          {tr('nothingPending')}
        </T>
      ) : null}
      {!showDone ? (
        <PrimaryButton
          label={`${tr('showDoneBtn')} (${doneLines.length + cancelled.length})`}
          onPress={() => {
            tapLight();
            setShowDone(true);
          }}
          variant="outline"
          picker
        />
      ) : null}
    </View>
  );

  const footer = (
    <View style={styles.bottom}>
      <PrimaryButton
        label={tr('problemWithSheet')}
        onPress={() => {
          tapLight();
          setProblemOpen(true);
        }}
        variant="outline"
        picker
      />
    </View>
  );

  return (
    <Screen
      title={tr('myWork')}
      compact={false}
      live
      list
      liveState={live}
      bell={{
        count: app.unreadCount,
        onPress: () => go('Notifications'),
      }}>
      <SectionList
        sections={cardSections}
        renderItem={({item}) =>
          item.kind === 'pair' ? (
            <View style={styles.pairRow}>
              <View style={styles.pairCell}>{renderCard(item.pair[0])}</View>
              <View style={styles.pairCell}>
                {item.pair[1] ? renderCard(item.pair[1]) : null}
              </View>
            </View>
          ) : (
            renderCard(item.line)
          )
        }
        keyExtractor={cell =>
          cell.kind === 'pair'
            ? cell.pair.map(l => l.id).join('+')
            : cell.line.id
        }
        renderSectionHeader={({section}) => (
          <View style={styles.groupHead}>
            <T v="label" scale="picker" color="secondary" numberOfLines={1}>
              {section.title}
            </T>
          </View>
        )}
        initialNumToRender={12}
        windowSize={7}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={
          <View style={styles.groupHead}>
            <T v="body" scale="picker" color="secondary" numberOfLines={2}>
              {tr('nothingPending')}
            </T>
          </View>
        }
      />
      {problemOpen ? (
        <ProblemPanel
          sheetNumber={active.number}
          lines={pending}
          onClose={() => setProblemOpen(false)}
          onSent={() => setProblemOpen(false)}
        />
      ) : null}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  loading: {paddingHorizontal: space.x5, paddingVertical: space.x6, gap: space.x3},
  takenBack: {
    paddingHorizontal: space.x5,
    paddingVertical: space.x6,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  finished: {
    margin: space.x5,
    padding: space.x6,
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
    gap: space.x3,
    alignItems: 'center' as const,
  },
  plate: {
    paddingHorizontal: space.x5,
    paddingVertical: space.x4,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    gap: space.x2,
  },
  track: {
    height: 8,
    backgroundColor: color.n200,
    marginTop: space.x2,
  },
  bar: {height: 8},
  groupHead: {paddingHorizontal: space.x5, paddingTop: space.x4, paddingBottom: space.x2},
  pairRow: {flexDirection: 'row' as const, gap: space.x3, paddingHorizontal: space.x5},
  pairCell: {flex: 1, minWidth: 0},
  cardInner: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  cardMid: {flex: 1, minWidth: 0},
  bottom: {
    paddingHorizontal: space.x5,
    paddingTop: space.x3,
    paddingBottom: space.x2,
  },
});
