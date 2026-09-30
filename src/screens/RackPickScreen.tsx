import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useApp} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'RackPick'>;

export const RackPickScreen = ({navigation}: Props) => {
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [q, setQ] = useState('');
  const type = app.session?.type || 'in';
  const rows = app.racks
    .filter(r => hit(q, r.code, r.zone, r.note))
    .slice()
    .sort((a, b) => {
      if (a.code === app.lastUsedRack) return -1;
      if (b.code === app.lastUsedRack) return 1;
      return 0;
    })
    .map(r => ({
      code: r.code,
      meta: `${r.zone || 'No zone'} · ${app.rackSkus(r.code)} SKUs · ${app.rackUnits(r.code)} units`,
      badge: r.code === app.lastUsedRack ? 'Last used' : '',
    }));

  return (
    <Screen
      title={type === 'out' ? 'Stock Out' : 'Stock In'}
      sub="Step 1 · select a rack"
      live
      onBack={() => navigation.goBack()}>
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search rack code, zone or note"
      />
      {rows.map(r => (
        <Pressable
          key={r.code}
          onPress={async () => {
            const err = await app.startSession(type, r.code);
            if (err) {
              app.say(err);
              return;
            }
            navigation.navigate('Scan');
          }}
          style={({pressed}) => [
            styles.row,
            pressed && {backgroundColor: color.n200},
          ]}>
          <Text style={styles.code}>{r.code}</Text>
          <Text style={styles.meta}>{r.meta}</Text>
          {r.badge ? <Text style={styles.badge}>{r.badge}</Text> : null}
        </Pressable>
      ))}
      {rows.length === 0 ? (
        <Text style={styles.empty}>
          {q ? 'No racks match.' : 'No racks yet. Create racks first.'}
        </Text>
      ) : null}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  row: {
    minHeight: 48,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  code: {
    fontFamily: font.extraBold,
    fontSize: 22,
    letterSpacing: -0.44,
    color: color.ink,
    width: 78,
  },
  meta: {flex: 1, fontFamily: font.regular, fontSize: 12, color: color.n700},
  badge: {
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: color.accent700,
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
