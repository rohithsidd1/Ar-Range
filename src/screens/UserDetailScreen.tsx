import React, {useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {renderError} from '../i18n/errors';
import {roleKey} from '../i18n/strings/users';
import {
  type Permission,
  type RoleTemplate,
} from '../store/types';
import {useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  BottomBar,
  BottomSheet,
  ChipRow,
  EmptyState,
  Field,
  PrimaryButton,
  Screen,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {tapLight} from '../platform';
import {T} from '../ui/T';
import {AccountTag, PermissionCard} from './inventory/UserCards';

type Props = NativeStackScreenProps<RootStackParamList, 'UserDetail'>;

/**
 * The four templates `26 — User detail` and `27 — New user` offer, in the
 * frame's order and with the frame's names. `Custom` is reachable from the
 * detail screen's per-row ticks, not from a chip, so it is not offered here.
 */
const TEMPS: RoleTemplate[] = ['Picker', 'FloorManager', 'Manager', 'Admin'];

/**
 * The permission rows of `26 — User detail`, in the frame's three groups and
 * the frame's order. The labels are the frames' own short verb phrases — the
 * store's `PERMS` list carries the long sentence form for the API docs, which
 * is not what a 16/22 row in a card is for.
 */
type Group = {
  title: string;
  rows: Array<{key: Permission; label: string}>;
};

const groups = (tr: (key: string) => string): Group[] => [
  {
    title: tr('usersSheets'),
    rows: [
      {key: 'create_sheet', label: tr('usersPermCreateSheets')},
      {key: 'assign_sheet', label: tr('usersPermAssign')},
      {key: 'pick_sheet', label: tr('usersPermPick')},
      {key: 'resolve_issue', label: tr('usersPermResolve')},
    ],
  },
  {
    title: tr('usersRacksItems'),
    rows: [
      {key: 'create_rack', label: tr('usersPermCreateRacks')},
      {key: 'create_sku', label: tr('usersPermCreateItems')},
      {key: 'undo_any', label: tr('usersPermAdjust')},
    ],
  },
  {
    title: tr('usersAdmin'),
    rows: [
      {key: 'view_history', label: tr('usersPermHistory')},
      {key: 'manage_users', label: tr('usersPermUsers')},
    ],
  },
];

/**
 * USER DETAIL — one person: their template, their permissions, their account.
 *
 * Matched to `26 — User detail` in
 * `design/pages/06-staff-inventory.html` (render:
 * `design/renders/step9/26-user-detail.png`): the inverted header carries the
 * name, the role and account-state tags and the email, with the key disc
 * opening the reset sheet; then the four template chips, then one card per
 * permission group with a toggle per row; then the `Save` bar.
 *
 * An Admin's ticks are disabled: the store's `applyTemplate('Admin')` gives
 * everything and nothing may take it away, so a switch that looks live but
 * cannot move is worse than one that says why. The frame draws the Admin
 * ticks greyed for exactly this reason.
 */
export const UserDetailScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  const GROUPS = groups(tr);
  const u = app.users.find(x => x.id === route.params.id);
  const [permBusy, setPermBusy] = useState(false);
  const [activeBusy, setActiveBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  if (!u) {
    return (
      <Screen header={<AppHeader title={tr('usersTitle')} onBack={() => navigation.goBack()} />}>
        <EmptyState
          icon="alert-triangle"
          title={tr('usersGoneTitle')}
          body={tr('usersGoneBody')}
        />
      </Screen>
    );
  }

  /** Admin holds everything, and nobody may take a tick off an admin. */
  const lockedFor = (key: Permission) =>
    u.template === 'Admin' || (u.id === app.me?.id && key === 'manage_users');

  const canManage = app.can('manage_users') && u.id !== app.me?.id;

  // Template chips follow the server's apply_role_template guards: the Admin
  // chip exists only for an admin viewer, and no chip is live on the viewer's
  // own row or on an admin row seen by a non-admin.
  const isAdminViewer = app.me?.template === 'Admin';
  const isSelf = u.id === app.me?.id;
  const adminRowLocked = u.template === 'Admin' && !isAdminViewer;
  const visibleTemps = isAdminViewer ? TEMPS : TEMPS.filter(x => x !== 'Admin');
  const chipsDisabledReason = isSelf
    ? renderError(app.lang, 'CANNOT_CHANGE_OWN_ROLE')
    : adminRowLocked
      ? renderError(app.lang, 'CHANGE_ADMIN_ONLY')
      : null;

  const toggle = (key: Permission) => {
    if (permBusy || lockedFor(key)) return;
    setPermBusy(true);
    void app.togglePerm(u.id, key).then(err => {
      setPermBusy(false);
      if (err) app.say(err);
    });
  };

  const applyTemplate = (t: RoleTemplate) => {
    if (chipsDisabledReason) {
      app.say(chipsDisabledReason);
      return;
    }
    if (!isAdminViewer && t === 'Admin') {
      app.say(renderError(app.lang, 'MAKE_ADMIN_ONLY'));
      return;
    }
    if (permBusy || t === u.template) return;
    tapLight();
    setPermBusy(true);
    void app.applyTemplate(u.id, t).then(err => {
      setPermBusy(false);
      if (err) app.say(err);
    });
  };

  const setActive = async () => {
    if (activeBusy || !canManage) return;
    setActiveBusy(true);
    const err = await app.setUserActive(u.id, !u.active);
    setActiveBusy(false);
    if (err) app.say(err);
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
    app.say(tr('usersPasswordReset'));
  };

  /**
   * The Save bar, FIXED.
   *
   * It was a child of `Screen`, and `Screen` renders its children INSIDE the
   * body's scroll — so the bar scrolled away with the permission groups and came
   * back up from the bottom. For the one control that commits every change on
   * the screen that is wrong twice over: it was unreachable while editing the
   * last group, and it moved under the thumb as you scrolled.
   *
   * `Screen`'s `footer` slot is drawn after the body and outside it, which is
   * where a bar belongs. `BottomBar` keeps its own hairline top border and its
   * bottom clearance for the home indicator and the Android navigation bar, so
   * the bar still sits on paper with a rule above it instead of floating over
   * the rows.
   */
  const saveBar = (
    <BottomBar>
      <PrimaryButton
        label={tr('save')}
        onPress={() => navigation.goBack()}
        busy={activeBusy || permBusy}
      />
    </BottomBar>
  );

  // Round 12: the inverted header goes in through `Screen`'s `header` slot and
  // the body through its children, so the 16 under the header's bottom edge is
  // the primitive's. `keyboard` because the reset sheet's field lives here.
  return (
    <Screen
      keyboard
      footer={saveBar}
      header={
        <AppHeader
        variant="inverted"
        title={u.name}
        onBack={() => navigation.goBack()}
        tags={[tr(roleKey(u.template)), u.active ? tr('on') : tr('off')]}
        tagTones={['neutral', u.active ? 'ok' : 'neutral']}
        sub={u.email}
        metaIcon="mail"
        actions={
          canManage
            ? [
                {
                  icon: 'key-round',
                  label: tr('usersResetPassword'),
                  onPress: () => {
                    setError('');
                    setSheetOpen(true);
                  },
                },
              ]
            : undefined
        }
      />
      }>
      <Stack gap="x3">
          {/*
            `26 — User detail` gives the account state the header's second tag,
            so the tag itself is the switch: a floor manager turns a picker off
            from where they can see they are on.
          */}
          {canManage ? (
            <View style={styles.tagRow}>
              <AccountTag active={u.active} onPress={setActive} />
            </View>
          ) : null}

          <View style={styles.group}>
            <SectionHeader row title={tr('usersRole')} />
            <View style={chipsDisabledReason ? styles.chipsDisabled : undefined}>
              <ChipRow
                equal
                items={visibleTemps.map(x => ({label: tr(roleKey(x)), value: x as string}))}
                selected={u.template}
                onSelect={v => applyTemplate(v as RoleTemplate)}
              />
            </View>
            {chipsDisabledReason ? (
              <T v="caption" color="secondary" numberOfLines={2}>
                {chipsDisabledReason}
              </T>
            ) : null}
          </View>

          {GROUPS.map(g => (
            <View key={g.title} style={styles.group}>
              <SectionHeader row title={g.title} />
              <PermissionCard
                rows={g.rows.map(r => ({
                  key: r.key,
                  label: r.label,
                  caption: u.template === 'Admin' ? tr('usersAdminLocked') : undefined,
                  on: !!u.perms[r.key],
                  locked: lockedFor(r.key) || permBusy,
                  onToggle: () => toggle(r.key),
                }))}
              />
            </View>
          ))}
      </Stack>
      {sheetOpen ? (
        <BottomSheet
      title={tr('usersResetTitle')}
      onClose={() => setSheetOpen(false)}
      detents={['content', 'full']}>
          <View style={styles.sheet}>
            <Field
              label={tr('usersTempPassword')}
              value={password}
              onChange={t => {
                setPassword(t);
                setError('');
              }}
              secureTextEntry
              returnKey="password"
              onSubmitEditing={() => {
                void reset();
              }}
              autoCapitalize="none"
              helper={tr('usersPasswordHint')}
            />
            {error ? <Banner tone="bad" text={error} /> : null}
            <PrimaryButton label={tr('usersResetPassword')} onPress={reset} busy={resetBusy} />
          </View>
        </BottomSheet>
      ) : null}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** The shell and the scroll fill the space between header and bar; the
   *  content carries only padding, never flex, so the last row can scroll
   *  clear of the home indicator (`paddingBottom` >= inset + 24). */
  shell: {flex: 1},
  scroll: {flex: 1},
  /** The account tag, then each group under its own 14-high title. */
  tagRow: {paddingBottom: space.x2},
  group: {gap: layout.cardGap, paddingTop: space.x1},
  chipsDisabled: {opacity: 0.5},
  sheet: {gap: space.x4, paddingBottom: space.x3},
});