import React, {useState} from 'react';
import {Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useApp} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Kicker, PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Done'>;

export const SessionDoneScreen = ({navigation}: Props) => {
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const sess = app.session;
  const type = sess?.type || 'in';
  const rack = sess?.rack || '—';
  const lines = sess?.lines || [];
  const [q, setQ] = useState('');
  const units = lines.reduce((n, l) => n + l.qty, 0);
  const shown = lines.filter(l => hit(q, l.name, l.code));
  const rows = [
    {k: 'Rack', v: rack},
    {k: 'User', v: app.me?.name || ''},
    {k: 'Lines', v: String(lines.length)},
    {k: 'Units', v: String(units)},
    {k: 'Mode', v: app.mode === 'box' ? 'Box' : 'Unit'},
    {k: 'Ended', v: app.now()},
  ];

  return (
    <Screen title="Session summary" live onBack={() => navigation.goBack()}>
      <View style={styles.pad}>
        <Text style={styles.head}>
          {type === 'out' ? 'Dispatched from ' : 'Received into '}
          {rack}
        </Text>
        <Text style={styles.sub}>
          Every scan was written as it happened. This is a receipt, not a commit.
        </Text>
        <View style={styles.rule} />
        {rows.map(r => (
          <View key={r.k} style={styles.row}>
            <Text style={styles.k}>{r.k}</Text>
            <Text style={styles.v}>{r.v}</Text>
          </View>
        ))}
        <Kicker>Lines</Kicker>
        {lines.length ? (
          <SearchBar
            value={q}
            onChangeText={setQ}
            placeholder="Search a line in this session"
            compact
          />
        ) : (
          <View style={{height: 8}} />
        )}
        {shown.map((l, i) => (
          <View key={`${l.code}-${i}`} style={styles.row}>
            <Text style={styles.lineName}>{l.name}</Text>
            <Text style={styles.v}>
              {type === 'out' ? '−' : '+'}
              {l.qty}
            </Text>
          </View>
        ))}
        {shown.length === 0 ? (
          <Text style={styles.empty}>{q ? 'No lines match.' : 'No lines.'}</Text>
        ) : null}
        <View style={{height: 24}} />
        <PrimaryButton
          label="BACK TO HOME"
          onPress={() => {
            app.clearSession();
            navigation.reset({index: 0, routes: [{name: 'Home'}]});
          }}
        />
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  pad: {paddingHorizontal: 18, paddingTop: 20},
  head: {
    fontFamily: font.extraBold,
    fontSize: 34,
    lineHeight: 34,
    letterSpacing: -0.85,
    color: color.ink,
  },
  sub: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 6,
  },
  rule: {height: 2, backgroundColor: color.divider, marginVertical: 18},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  k: {fontFamily: font.regular, fontSize: 13, color: color.n700},
  v: {fontFamily: font.extraBold, fontSize: 13, color: color.ink, fontVariant: ['tabular-nums']},
  lineName: {fontFamily: font.regular, fontSize: 13, color: color.ink, flex: 1},
  empty: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
    paddingVertical: 12,
  },
});
