import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {PERMS, useAppData} from '../store/AppStore';
import {ROLE_LABEL, type Permission, type RoleTemplate} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {
  Chip,
  EmptyWarn,
  Field,
  Kicker,
  PrimaryButton,
  Screen,
  SearchBar,
} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'UserDetail'>;

const TEMPS: RoleTemplate[] = ['Admin', 'Manager', 'FloorManager', 'Picker', 'Custom'];

const GROUPS: Array<{title: string; keys: Permission[]}> = [
  {
    title: 'Sheets',
    keys: [
      'create_sheet',
      'assign_sheet',
      'pick_sheet',
      'confirm_receipt',
      'resolve_issue',
    ],
  },
  {
    title: 'Catalog & racks',
    keys: [
      'request_catalog',
      'approve_catalog',
      'create_sku',
      'edit_sku',
      'create_rack',
      'edit_rack',
      'archive_rack',
    ],
  },
  {
    title: 'Reading & admin',
    keys: ['find_stock', 'view_history', 'manage_users', 'manage_permissions'],
  },
  {
    title: 'Legacy',
    keys: ['undo_any'],
  },
];

// Retired sheet keys, hidden from the UI list (Permission type unchanged).
const HIDDEN_PERMS: Permission[] = ['stock_in', 'stock_out', 'undo_own'];

const LEGACY_SUB = 'Not used by sheets';

export const UserDetailScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const u = app.users.find(x => x.id === route.params.id);
  const [q, setQ] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [permBusy, setPermBusy] = useState(false);
  if (!u) return null;
  const labelOf = (key: Permission) =>
    PERMS.find(([k]) => k === key)?.[1] || key;
  const groups = GROUPS.map(g => ({
    title: g.title,
    keys: g.keys.filter(
      key => !HIDDEN_PERMS.includes(key) && hit(q, key, labelOf(key)),
    ),
    // The Legacy group shows only what remains (undo_any) or disappears.
  })).filter(g => g.keys.length > 0);
  const matchCount = groups.reduce((n, g) => n + g.keys.length, 0);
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
              onPress={() => {
                if (permBusy) return;
                setPermBusy(true);
                void app
                  .applyTemplate(u.id, t)
                  .then(err => {
                    setPermBusy(false);
                    if (err) app.say(err);
                  });
              }}
            />
          ))}
        </View>
      </View>
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search a permission"
      />
      {groups.map(g => (
        <View key={g.title}>
          <Kicker pad>{g.title}</Kicker>
          {g.keys.map(key => {
            const on = !!u.perms[key];
            const locked =
              u.template === 'Admin' ||
              (u.id === app.me?.id && key === 'manage_users');
            const legacy = g.title === 'Legacy';
            return (
              <View key={key} style={styles.row}>
                <View style={{flex: 1, minWidth: 0}}>
                  <Text style={styles.key}>{key}</Text>
                  <Text style={styles.label}>
                    {labelOf(key)}
                    {legacy ? ` · ${LEGACY_SUB}` : ''}
                  </Text>
                </View>
                <Pressable
                  disabled={permBusy}
                  onPress={() => {
                    if (permBusy) return;
                    setPermBusy(true);
                    void app
                      .togglePerm(u.id, key)
                      .then(err => {
                        setPermBusy(false);
                        if (err) app.say(err);
                      });
                  }}
                  style={[
                    styles.tick,
                    {
                      backgroundColor: on ? color.ink : color.ground,
                      borderColor: color.ink,
                      opacity: locked ? 0.55 : 1,
                    },
                  ]}>
                  <Text
                    style={[styles.tickTxt, {color: on ? color.onInk : color.ink}]}>
                    {on ? 'ON' : 'OFF'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
      {matchCount === 0 ? (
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
  tick: {borderWidth: 1, minHeight: 48, justifyContent: 'center' as const, paddingVertical: 8, paddingHorizontal: 14},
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
