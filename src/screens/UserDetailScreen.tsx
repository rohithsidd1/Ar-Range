import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Switch,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {PERMS, useAppData} from '../store/AppStore';
import {
  ROLE_LABEL,
  type Permission,
  type RoleTemplate,
} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  BottomSheet,
  Card,
  ChipRow,
  EmptyState,
  Field,
  PrimaryButton,
  Row,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'UserDetail'>;

const TEMPS: RoleTemplate[] = [
  'Admin',
  'Manager',
  'FloorManager',
  'Picker',
  'Custom',
];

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
];

// Retired sheet keys, hidden from the UI list (Permission type unchanged).
const HIDDEN_PERMS: Permission[] = ['stock_in', 'stock_out', 'undo_own'];

const SwitchCell = ({
  on,
  disabled,
  onChange,
}: {
  on: boolean;
  disabled?: boolean;
  onChange: () => void;
}) => {
  const {color} = useTheme();
  return (
    <Switch
      value={on}
      onValueChange={disabled ? undefined : onChange}
      disabled={disabled}
      trackColor={{true: color.ink, false: color.n200}}
    />
  );
};

/**
 * Staff shell — UserDetail. Template chips, permission groups, account
 * state, reset-password sheet and the audit line.
 */
export const UserDetailScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const u = app.users.find(x => x.id === route.params.id);
  const [permBusy, setPermBusy] = useState(false);
  const [activeBusy, setActiveBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const labelOf = (key: Permission) =>
    PERMS.find(([k]) => k === key)?.[1] || key;

  if (!u) {
    return (
      <View style={styles.root}>
        <AppHeader title="User" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title="User not found"
          body="They may have been removed."
        />
      </View>
    );
  }

  const adminTools = app.can('manage_users') && u.id !== app.me?.id;

  const toggle = (key: Permission) => {
    if (permBusy) return;
    setPermBusy(true);
    void app.togglePerm(u.id, key).then(err => {
      setPermBusy(false);
      if (err) app.say(err);
    });
  };

  const applyTemplate = (t: RoleTemplate) => {
    if (permBusy || t === u.template) return;
    setPermBusy(true);
    void app.applyTemplate(u.id, t).then(err => {
      setPermBusy(false);
      if (err) app.say(err);
    });
  };

  const reset = async () => {
    if (resetBusy) return;
    setResetBusy(true);
    const err = await app.resetPassword(u.id, password);
    setResetBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setPassword('');
    setSheetOpen(false);
    app.say('Password reset.');
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title={u.name}
        sub={`${ROLE_LABEL[u.template]} · ${u.email}`}
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={{paddingBottom: space.x6}}>
          <View style={{paddingHorizontal: gutter}}>
            <SectionHeader title="Template" />
            <Card>
              <ChipRow
                items={[
                  ...TEMPS.map(t => ({label: ROLE_LABEL[t], value: t as string})),
                ]}
                selected={u.template}
                onSelect={v =>
                  applyTemplate(v as RoleTemplate)
                }
              />
            </Card>

            {GROUPS.map(g => (
              <View key={g.title}>
                <SectionHeader title={g.title} />
                <Card>
                  <Stack gap="x3">
                    {g.keys
                      .filter(k => !HIDDEN_PERMS.includes(k))
                      .map(key => {
                        const on = !!u.perms[key];
                        const locked =
                          u.template === 'Admin' ||
                          (u.id === app.me?.id && key === 'manage_users');
                        return (
                          <Row
                            key={key}
                            title={labelOf(key)}
                            sub={locked ? 'Admin has everything' : undefined}
                            trailing={
                              <SwitchCell
                                on={on}
                                disabled={locked || permBusy}
                                onChange={() => toggle(key)}
                              />
                            }
                          />
                        );
                      })}
                  </Stack>
                </Card>
              </View>
            ))}

            <SectionHeader title="Account" />
            <Card>
              <Stack gap="x3">
                {adminTools ? (
                  <Row
                    title="Account active"
                    sub={u.active ? 'Can sign in' : 'Sign-in blocked'}
                    trailing={
                      <SwitchCell
                        on={u.active}
                        disabled={activeBusy}
                        onChange={async () => {
                          if (activeBusy) return;
                          setActiveBusy(true);
                          const err = await app.setUserActive(u.id, !u.active);
                          setActiveBusy(false);
                          if (err) app.say(err);
                        }}
                      />
                    }
                  />
                ) : (
                  <Row
                    title="Account active"
                    sub={u.active ? 'Can sign in' : 'Sign-in blocked'}
                  />
                )}
                <Row
                  title="Reset password"
                  sub={adminTools ? 'Sets a temporary password' : 'Admin only'}
                  onPress={
                    adminTools
                      ? () => {
                          setError('');
                          setSheetOpen(true);
                        }
                      : undefined
                  }
                />
              </Stack>
            </Card>

            <SectionHeader title="Audit" />
            <Card>
              <T v="caption" color="secondary">
                {app.audit}
              </T>
            </Card>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      {sheetOpen ? (
        <BottomSheet title="Reset password" onClose={() => setSheetOpen(false)}>
          <Stack gap="x4">
            <Field
              label="Temporary password"
              value={password}
              onChange={t => {
                setPassword(t);
                setError('');
              }}
              secureTextEntry
              autoCapitalize="none"
              helper="At least 6 characters"
            />
            {error ? <Banner tone="bad" text={error} /> : null}
            <PrimaryButton
              label="Reset password"
              onPress={reset}
              busy={resetBusy}
            />
          </Stack>
        </BottomSheet>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
});