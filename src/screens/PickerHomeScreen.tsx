import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pressable, SectionList, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {clockLabel, useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import type {SheetLine} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Screen} from '../ui/primitives';
import {SkuThumb} from '../ui/scan/CatalogPicker';
import {SkuPhoto} from '../ui/SkuPhoto';
import {ProblemPanel} from '../ui/picker/ProblemPanel';
import {makePickerType} from '../ui/picker/type';
import {vibrateLight, vibrateSuccess} from '../utils/haptics';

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
    return <SkuThumb uri={null} name={line.skuName} size={96} />;
  }
  return <SkuPhoto sku={sku} size={96} />;
};

export const PickerHomeScreen = ({navigation}: Props) => {
  const app = useAppData();
  const tr = useStrings();
  const renderCount = useRef(0);
  useEffect(() => {
    if (__DEV__) {
      renderCount.current += 1;
      console.log(`[PickerHomeScreen] render #${renderCount.current}`);
    }
  });
  const say = app.say;
  const {color, scheme, toggleTheme} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const t = useThemedStyles(makePickerType);

  const appRef = useRef(app);
  appRef.current = app;
  const active = app.myActiveSheet();
  const activeId = active ? active.id : null;
  const prevId = useRef<string | null>(null);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [problemOpen, setProblemOpen] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const dark = scheme === 'dark';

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
      vibrateSuccess();
      if (finishTimer.current) {
        clearTimeout(finishTimer.current);
      }
      finishTimer.current = setTimeout(() => setFinished(null), 10000);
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

  const renderCard = useCallback(
    ({item: l}: {item: SheetLine}) => {
      const tappable = l.status === 'pending';
      const done = l.status === 'done';
      const waiting = l.status === 'escalated';
      const dead = l.status === 'cancelled';
      const stripColor = done
        ? color.fill.green
        : waiting
          ? color.accent
          : dead
            ? color.n400
            : 'transparent';
      return (
        <Pressable
          onPress={
            tappable
              ? () => navigation.navigate('PickerLine', {lineId: l.id})
              : done || waiting
                ? () => say(tr('managerLooking'))
                : undefined
          }
          disabled={dead}
          style={[styles.card, dead && styles.cardDead]}>
          <View style={[styles.edge, {backgroundColor: stripColor}]} />
          <LinePhoto line={l} />
          <View style={styles.cardMid}>
            <Text style={t.big} numberOfLines={2}>
              {l.skuName}
            </Text>
            <Text style={t.barcode}>{l.barcode}</Text>
            <Text style={t.huge}>{l.qtyUnits}</Text>
            <Text style={t.label}>{tr('units')}</Text>
            {l.packMode && l.boxCount ? (
              <Text style={t.label}>
                {l.boxCount} {tr('boxesWord')} × {l.packQty}
              </Text>
            ) : null}
            {done ? (
              <Text style={styles.doneQty}>✓ {l.pickedQty ?? l.qtyUnits}</Text>
            ) : null}
            {waiting ? (
              <Text style={t.label}>{tr('waitingManager')}</Text>
            ) : null}
          </View>
          <View style={styles.rackBox}>
            <Text style={t.huge} numberOfLines={1}>
              {l.rackCode}
            </Text>
          </View>
        </Pressable>
      );
    },
    [tr, say, color, navigation, styles, t],
  );

  const me = app.me;
  if (!me) {
    return null;
  }

  const themeRow = (
    <View style={styles.bottom}>
      <Pressable
        onPress={() => navigation.navigate('Settings')}
        style={t.outlineBtn}>
        <Text style={t.outlineTxt}>{tr('settingsBtn')}</Text>
        <Text style={t.label}>{tr('rolePicker')}</Text>
      </Pressable>
      <View style={{height: 12}} />
      <Pressable
        onPress={() => {
          const next = dark ? 'light' : 'dark';
          toggleTheme();
          vibrateLight();
          app.say(next === 'dark' ? tr('darkOn') : tr('lightOn'));
        }}
        style={t.outlineBtn}>
        <Text style={t.outlineTxt}>{dark ? tr('light') : tr('dark')}</Text>
        <Text style={t.label}>
          {dark ? tr('themeDarkNow') : tr('themeLightNow')}
        </Text>
      </Pressable>
    </View>
  );

  if (finished && !active) {
    const done = finished.type === 'in';
    return (
      <Screen
        title={tr('myWork')}
        compact={false}
        live
        bell={{
          count: app.unreadCount,
          onPress: () => navigation.navigate('Notifications'),
        }}>
        <Pressable
          onPress={() => {
            if (finishTimer.current) {
              clearTimeout(finishTimer.current);
            }
            setFinished(null);
          }}
          style={[
            styles.finished,
            {borderLeftColor: done ? color.fill.green : color.ink},
          ]}>
          <View
            style={[
              styles.strip,
              {backgroundColor: done ? color.fill.green : color.ink},
            ]}
          />
          <Text style={t.huge}>
            {done ? tr('allShelved') : tr('takeTrolley')}
          </Text>
          <Text style={[t.big, styles.finishedSub]}>
            {finished.number} · {finished.units} units
          </Text>
        </Pressable>
      </Screen>
    );
  }

  if (!active) {
    return (
      <Screen
        title={tr('myWork')}
        compact={false}
        live
        bell={{
          count: app.unreadCount,
          onPress: () => navigation.navigate('Notifications'),
        }}>
        <View style={styles.empty}>
          <Text style={t.huge}>{tr('nothingAssigned')}</Text>
          <Text style={[t.big, styles.emptyReg]}>{tr('waitForSheet')}</Text>
          <Text style={t.label}>
            {tr('checkingEvery')}
            {app.cloudSyncedAt
              ? ` · ${tr('lastSyncAt')} ${clockLabel(app.cloudSyncedAt)}`
              : ''}
          </Text>
        </View>
        {themeRow}
      </Screen>
    );
  }

  const d = app.derived(active);
  const accent = active.type === 'in' ? color.accent : color.ink;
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

  const cardSections: Array<{title: string; data: SheetLine[]}> = [];
  groups.forEach(g => cardSections.push({title: g.rack, data: g.lines}));
  if (escalated.length > 0) {
    cardSections.push({title: tr('waitingSection'), data: escalated});
  }
  if (showDone) {
    cardSections.push({title: tr('doneSection'), data: [...doneLines, ...cancelled]});
  }


  const plate = (
    <View style={styles.plate}>
      <Text style={t.huge} numberOfLines={1}>
        {active.number}
      </Text>
      <Text style={t.big}>
        {d.totalLines} {tr('linesWord')} · {d.totalUnits} {tr('units')}
      </Text>
      <View style={styles.track}>
        <View
          style={[styles.bar, {backgroundColor: accent, width: `${progress * 100}%`}]}
        />
      </View>
    </View>
  );

  const header = (
    <>
      {plate}
      {pending.length === 0 && escalated.length === 0 ? (
        <Text style={styles.nothingPending}>{tr('nothingPending')}</Text>
      ) : null}
      {!showDone ? (
        <Pressable onPress={() => setShowDone(true)} style={styles.showDone}>
          <Text style={styles.showDoneTxt}>
            {tr('showDoneBtn')} ({doneLines.length + cancelled.length})
          </Text>
        </Pressable>
      ) : null}
    </>
  );

  const footer = (
    <View style={styles.bottom}>
      <Pressable onPress={() => setProblemOpen(true)} style={t.outlineBtn}>
        <Text style={t.outlineTxt}>{tr('problemWithSheet')}</Text>
      </Pressable>
      <View style={{height: 12}} />
      {themeRow}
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
        onPress: () => navigation.navigate('Notifications'),
      }}>
      <SectionList
        sections={cardSections}
        renderItem={renderCard}
        keyExtractor={l => l.id}
        renderSectionHeader={({section}) => (
          <Text style={[t.label, styles.groupHead]}>{section.title}</Text>
        )}
        initialNumToRender={12}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={
          <Text style={styles.nothingPending}>{tr('nothingPending')}</Text>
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
  empty: {
    paddingHorizontal: 18,
    paddingVertical: 48,
    alignItems: 'center' as const,
    gap: 12,
  },
  emptyReg: {fontFamily: font.regular},
  bottom: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 8,
  },
  finished: {
    margin: 18,
    padding: 24,
    backgroundColor: color.paper,
    borderLeftWidth: 8,
    gap: 12,
  },
  strip: {height: 8},
  finishedSub: {marginTop: 4},
  plate: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
    gap: 6,
  },
  track: {
    height: 8,
    backgroundColor: color.n200,
    marginTop: 8,
  },
  bar: {height: 8},
  groupHead: {paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6},
  card: {
    minHeight: 120,
    marginHorizontal: 18,
    marginBottom: 12,
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: 12,
    gap: 12,
  },
  cardDead: {opacity: 0.55},
  edge: {width: 6, alignSelf: 'stretch' as const},
  cardMid: {flex: 1, minWidth: 0, gap: 2},
  rackBox: {
    borderWidth: 2,
    borderColor: color.ink,
    paddingHorizontal: 10,
    paddingVertical: 8,
    maxWidth: 150,
  },
  doneQty: {
    fontFamily: font.extraBold,
    fontSize: 20,
    color: color.fill.green,
    fontVariant: ['tabular-nums' as const],
  },
  nothingPending: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontFamily: font.regular,
    fontSize: 14,
    color: color.n700,
  },
  showDone: {
    marginHorizontal: 18,
    marginTop: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: color.divider,
    minHeight: 64,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  showDoneTxt: {
    fontFamily: font.extraBold,
    fontSize: 16,
    letterSpacing: 0.8,
    color: color.ink,
  },
});
