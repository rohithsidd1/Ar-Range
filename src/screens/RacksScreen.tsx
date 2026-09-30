import React, {useState} from 'react';
import {Pressable, Text} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useApp} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Racks'>;

export const RacksScreen = ({navigation}: Props) => {
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [q, setQ] = useState('');
  const rows = app.racks.filter(r => hit(q, r.code, r.zone, r.note));
  return (
    <Screen title="Racks" sub={app.godownName || 'Godown'} live onBack={() => navigation.goBack()}>
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search rack code, zone or note"
      />
      {rows.map(r => (
        <Pressable
          key={r.code}
          onPress={() => navigation.navigate('RackDetail', {code: r.code})}
          style={({pressed}) => [
            styles.row,
            pressed && {backgroundColor: color.n200},
          ]}>
          <Text style={styles.code}>{r.code}</Text>
          <Text style={styles.meta}>
            {r.zone || 'No zone'} · {app.rackSkus(r.code)} SKUs
            {r.note ? ` · ${r.note}` : ''}
          </Text>
          <Text style={styles.units}>{app.rackUnits(r.code)}</Text>
        </Pressable>
      ))}
      {rows.length === 0 ? (
        <Text style={styles.empty}>
          {q ? 'No racks match.' : 'No racks yet.'}
        </Text>
      ) : null}
      {app.can('create_rack') ? (
        <PrimaryButton
          label="+ CREATE RACK"
          ink
          size="md"
          onPress={() => navigation.navigate('CreateRack')}
        />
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
  units: {
    fontFamily: font.extraBold,
    fontSize: 16,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
