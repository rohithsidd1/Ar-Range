import React from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {todayLabel, useApp} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {DashedNote, PrimaryButton, Screen} from '../ui/primitives';
import {vibrateLight} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export const formatShort = (ts: number) => {
  const d = new Date(ts);
  const hh = `${d.getHours()}`.padStart(2, '0');
  const mm = `${d.getMinutes()}`.padStart(2, '0');
  return `${hh}:${mm}`;
};

export const HomeScreen = ({navigation}: Props) => {
  const app = useApp();
  const {color, scheme, toggleTheme} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const me = app.me;
  if (!me) return null;

  const unitsOnHand = app.racks.reduce((n, r) => n + app.rackUnits(r.code), 0);
  const noRacks = app.racks.length === 0;
  const todayMoves = app.movements.filter(m => m.day === todayLabel()).length;
  const dark = scheme === 'dark';

  const goIn = () => {
    if (!app.can('stock_in')) return;
    app.prepareSession('in');
    navigation.navigate('RackPick');
  };
  const goOut = () => {
    if (!app.can('stock_out')) return;
    app.prepareSession('out');
    navigation.navigate('OutStart');
  };

  const secondary = [
    app.can('find_stock')
      ? {label: 'FIND STOCK', sub: 'Where is this barcode?', go: () => navigation.navigate('Find', {})}
      : null,
    {label: 'RACKS', sub: `${app.racks.length} racks`, go: () => navigation.navigate('Racks')},
    {label: 'CATALOG', sub: `${app.skus.length} SKUs`, go: () => navigation.navigate('Catalog')},
    app.can('view_history')
      ? {label: 'HISTORY', sub: 'Full ledger', go: () => navigation.navigate('History')}
      : null,
    {label: 'SETTINGS', sub: me.template, go: () => navigation.navigate('Settings')},
  ].filter(Boolean) as Array<{label: string; sub: string; go: () => void}>;

  return (
    <Screen title="Home" live mark>
      <View style={styles.pulse}>
        <View style={styles.plate}>
          <Text style={styles.godown} numberOfLines={1}>
            {app.godownName || 'Godown'}
          </Text>
          <View style={styles.whoCol}>
            <Text style={styles.whoName} numberOfLines={1}>
              {me.name}
            </Text>
            <Text style={styles.whoRole}>{me.template}</Text>
          </View>
        </View>
        <View style={styles.stats}>
          <View style={[styles.stat, styles.statRule]}>
            <Text style={styles.num}>{app.racks.length}</Text>
            <Text style={styles.statLabel}>Racks</Text>
          </View>
          <View style={[styles.stat, styles.statRule]}>
            <Text style={styles.num}>{unitsOnHand}</Text>
            <Text style={styles.statLabel}>Units on hand</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.num, {color: color.accent700}]}>
              {todayMoves}
            </Text>
            <Text style={styles.statLabel}>Today</Text>
          </View>
        </View>
      </View>

      {noRacks ? (
        <>
          <DashedNote
            text={
              app.can('create_rack')
                ? 'Create racks before you can receive a truck.'
                : 'Ask admin to create racks.'
            }
          />
          {app.can('create_rack') ? (
            <View style={{paddingHorizontal: 18, paddingBottom: 8}}>
              <PrimaryButton
                label="CREATE RACK"
                ink
                size="md"
                onPress={() => navigation.navigate('CreateRack')}
              />
            </View>
          ) : null}
        </>
      ) : null}

      <View style={styles.actions}>
        {app.can('stock_in') ? (
          <Pressable
            onPress={goIn}
            style={({pressed}) => [
              styles.inBtn,
              pressed && {backgroundColor: color.accent600},
            ]}>
            <Text style={styles.inLabel}>STOCK IN</Text>
            <Text style={styles.inMeta}>Receive truck</Text>
          </Pressable>
        ) : null}
        {app.can('stock_out') ? (
          <Pressable
            onPress={goOut}
            style={({pressed}) => [
              styles.outBtn,
              pressed && {backgroundColor: color.n200},
            ]}>
            <Text style={styles.outLabel}>STOCK OUT</Text>
            <Text style={styles.outMeta}>Dispatch</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.grid}>
        {secondary.map(s => (
          <Pressable
            key={s.label}
            onPress={s.go}
            style={({pressed}) => [
              styles.cell,
              pressed && {backgroundColor: color.n200},
            ]}>
            <Text style={styles.cellLabel}>{s.label}</Text>
            <Text style={styles.cellSub}>{s.sub}</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => {
            const next = dark ? 'light' : 'dark';
            toggleTheme();
            vibrateLight();
            app.say(next === 'dark' ? 'Dark mode on.' : 'Light mode on.');
          }}
          style={({pressed}) => [
            styles.cell,
            styles.themeCell,
            pressed && {backgroundColor: color.n200},
          ]}>
          <Text style={styles.cellLabel}>{dark ? 'LIGHT' : 'DARK'}</Text>
          <Text style={styles.cellSub}>
            {dark ? 'Dark now · tap for light' : 'Light now · tap for dark'}
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
};

export const movementColor = (kind: string) =>
  kind === 'out' ? '#ec3013' : '#201e1d';

const makeStyles = (color: Colors) => ({
  pulse: {
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  plate: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    gap: 16,
  },
  godown: {
    flex: 1,
    minWidth: 0,
    fontFamily: font.extraBold,
    fontSize: 26,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: color.ink,
  },
  whoCol: {
    maxWidth: '42%' as const,
    alignItems: 'flex-end' as const,
  },
  whoName: {
    fontFamily: font.extraBold,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: -0.1,
    color: color.ink,
    textAlign: 'right' as const,
  },
  whoRole: {
    fontFamily: font.regular,
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    marginTop: 2,
  },
  stats: {
    flexDirection: 'row' as const,
  },
  stat: {flex: 1, paddingVertical: 14, paddingHorizontal: 16},
  statRule: {borderRightWidth: 1, borderRightColor: color.divider},
  num: {
    fontFamily: font.extraBold,
    fontSize: 26,
    lineHeight: 26,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  statLabel: {
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    marginTop: 2,
  },
  actions: {paddingHorizontal: 18, paddingTop: 18, gap: 12},
  inBtn: {
    backgroundColor: color.accent,
    paddingVertical: 22,
    paddingHorizontal: 18,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  inLabel: {
    fontFamily: font.extraBold,
    fontSize: 30,
    letterSpacing: -0.75,
    lineHeight: 30,
    color: color.white,
  },
  inMeta: {
    marginLeft: 'auto' as const,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
    color: color.white,
    opacity: 0.9,
  },
  outBtn: {
    borderWidth: 2,
    borderColor: color.ink,
    paddingVertical: 22,
    paddingHorizontal: 18,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  outLabel: {
    fontFamily: font.extraBold,
    fontSize: 30,
    letterSpacing: -0.75,
    lineHeight: 30,
    color: color.ink,
  },
  outMeta: {
    marginLeft: 'auto' as const,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
    color: color.n700,
  },
  grid: {
    margin: 18,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.divider,
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
  },
  cell: {
    width: '50%' as const,
    backgroundColor: color.ground,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: color.divider,
  },
  themeCell: {
    backgroundColor: color.paper,
  },
  cellLabel: {
    fontFamily: font.extraBold,
    fontSize: 15,
    letterSpacing: -0.15,
    color: color.ink,
  },
  cellSub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    marginTop: 2,
  },
});
