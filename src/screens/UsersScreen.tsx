import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useApp} from '../store/AppStore';
import {ROLE_LABEL} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Users'>;

export const UsersScreen = ({navigation}: Props) => {
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [q, setQ] = useState('');
  if (!app.can('manage_users')) {
    return (
      <Screen title="Users & permissions" live onBack={() => navigation.goBack()}>
        <Text style={styles.empty}>You do not have manage_users.</Text>
      </Screen>
    );
  }
  const rows = app.users.filter(u =>
    hit(
      q,
      u.name,
      u.email,
      u.template,
      ROLE_LABEL[u.template],
      u.active ? 'active' : 'disabled',
    ),
  );
  return (
    <Screen
      title="Users & permissions"
      sub={`${app.users.length} people`}
      live
      onBack={() => navigation.goBack()}>
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search name, email or role"
      />
      {rows.map(u => {
        const activeSheet = app.pickers.find(p => p.userId === u.id)?.activeSheetNumber;
        return (
          <Pressable
            key={u.id}
            onPress={() => navigation.navigate('UserDetail', {id: u.id})}
            style={({pressed}) => [
              styles.row,
              pressed && {backgroundColor: color.n200},
            ]}>
            <View style={{flex: 1, minWidth: 0}}>
              <Text style={styles.name}>{u.name}</Text>
              <Text style={styles.sub}>
                {u.email} · {ROLE_LABEL[u.template]} · {u.last}
                {activeSheet ? ` · on ${activeSheet}` : ''}
              </Text>
            </View>
            <Text
              style={[
                styles.state,
                {color: u.active ? color.n700 : color.accent700},
              ]}>
              {u.active ? 'Active' : 'Disabled'}
            </Text>
          </Pressable>
        );
      })}
      {rows.length === 0 ? (
        <Text style={styles.empty}>{q ? 'No people match.' : 'No users yet.'}</Text>
      ) : null}
      {app.can('manage_users') ? (
        <PrimaryButton
          label="+ CREATE USER"
          ink
          size="md"
          onPress={() => navigation.navigate('CreateUser')}
        />
      ) : null}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  row: {
    minHeight: 48,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  name: {fontFamily: font.extraBold, fontSize: 16, color: color.ink},
  sub: {fontFamily: font.regular, fontSize: 11, color: color.n700},
  state: {
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 0.99,
    textTransform: 'uppercase',
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
