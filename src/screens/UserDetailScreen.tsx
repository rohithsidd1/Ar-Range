import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {PERMS, useApp} from '../store/AppStore';
import {ROLE_LABEL, type RoleTemplate} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Chip, EmptyWarn, Field, PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'UserDetail'>;

const TEMPS: RoleTemplate[] = ['Admin', 'Manager', 'FloorManager', 'Picker', 'Custom'];

export const UserDetailScreen = ({navigation, route}: Props) => {
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const u = app.users.find(x => x.id === route.params.id);
  const [q, setQ] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!u) return null;
  const perms = PERMS.filter(([key, label]) => hit(q, key, label));
  const adminTools = app.can('manage_users') && u.id !== app.me?.id;

  return (
    <Screen title="Permissions" sub={u.name} live onBack={() => navigation.goBack()}>
      <View style={styles.head}>
        <Text style={styles.name}>{u.name}</Text>
        <Text style={styles.meta}>
          {u.email} · Template: {u.template}
        </Text>
        <View style={styles.chips}>
          {TEMPS.map(t => (
            <Chip
              key={t}
              label={ROLE_LABEL[t]}
              on={u.template === t}
              onPress={() => void app.applyTemplate(u.id, t)}
            />
          ))}
        </View>
      </View>
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search a permission"
      />
      {perms.map(([key, label]) => {
        const on = !!u.perms[key];
        const locked =
          u.template === 'Admin' || (u.id === app.me?.id && key === 'manage_users');
        return (
          <View key={key} style={styles.row}>
            <View style={{flex: 1, minWidth: 0}}>
              <Text style={styles.key}>{key}</Text>
              <Text style={styles.label}>{label}</Text>
            </View>
            <Pressable
              onPress={() => void app.togglePerm(u.id, key)}
              style={[
                styles.tick,
                {
                  backgroundColor: on ? color.ink : color.ground,
                  borderColor: color.ink,
                  opacity: locked ? 0.55 : 1,
                },
              ]}>
              <Text style={[styles.tickTxt, {color: on ? color.onInk : color.ink}]}>
                {on ? 'ON' : 'OFF'}
              </Text>
            </Pressable>
          </View>
        );
      })}
      {perms.length === 0 ? (
        <Text style={styles.empty}>No permissions match.</Text>
      ) : null}
      {adminTools ? (
        <View style={styles.admin}>
          <PrimaryButton
            label={
              busy
                ? 'SAVING…'
                : u.active
                  ? 'DISABLE USER'
                  : 'ENABLE USER'
            }
            ink
            size="md"
            disabled={busy}
            onPress={async () => {
              if (busy) return;
              setBusy(true);
              const err = await app.setUserActive(u.id, !u.active);
              setBusy(false);
              if (err) {
                setError(err);
                return;
              }
              app.say(u.active ? 'User disabled.' : 'User enabled.');
            }}
          />
          <View style={{height: 18}} />
          <Field
            label="New temp password"
            value={password}
            onChangeText={t => {
              setPassword(t);
              setError('');
            }}
            secureTextEntry
          />
          <View style={{height: 12}} />
          <PrimaryButton
            label={busy ? 'SAVING…' : 'RESET PASSWORD'}
            size="md"
            disabled={busy}
            onPress={async () => {
              if (busy) return;
              setBusy(true);
              const err = await app.resetPassword(u.id, password);
              setBusy(false);
              if (err) {
                setError(err);
                return;
              }
              setPassword('');
              app.say('Password reset.');
            }}
          />
          {error ? <EmptyWarn text={error} /> : null}
        </View>
      ) : null}
      <Text style={styles.audit}>{app.audit}</Text>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  head: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  name: {
    fontFamily: font.extraBold,
    fontSize: 24,
    letterSpacing: -0.48,
    color: color.ink,
  },
  meta: {fontFamily: font.regular, fontSize: 12, color: color.n700},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12},
  row: {
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    paddingVertical: 12,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  key: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  label: {fontFamily: font.regular, fontSize: 11, color: color.n700},
  tick: {borderWidth: 1, paddingVertical: 8, paddingHorizontal: 14},
  tickTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.88,
  },
  audit: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  admin: {
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 8,
  },
});
