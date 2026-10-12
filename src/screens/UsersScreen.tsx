import {useGo} from '../navigation/go';
import React, {useMemo, useState} from 'react';
import {RefreshControl, SectionList, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {useStrings} from '../i18n/useStrings';
import {roleKey} from '../i18n/strings/users';
import {type User} from '../store/types';
import {useTheme, useThemedStyles} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  ChipRow,
  EmptyState,
  OfflineState,
  Screen,
  SearchField,
  SectionHeader,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {bottomClearance, refreshControlProps, scrollDefaults, useEdges} from '../platform';
import {hit} from '../utils/search';
import {RackSkeletonCard} from './racks/RackCards';
import {UserRowCard, userBusy} from './inventory/UserCards';

type Props = NativeStackScreenProps<RootStackParamList, 'Users'>;

type Section = {title: string; meta: string; data: User[]};

type Group = 'all' | 'pickers' | 'floor' | 'managers';

const inGroup = (u: User, g: Group) =>
  g === 'all' ||
  (g === 'pickers' && u.template === 'Picker') ||
  (g === 'floor' && (u.template === 'FloorManager' || u.template === 'Floor')) ||
  (g === 'managers' && (u.template === 'Manager' || u.template === 'Admin'));

/**
 * USERS — who works this godown, grouped by role.
 *
 * Matched to `25 — Users` and its three states in
 * `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/25-*.png`): the child header `USERS` with a back
 * chevron and the filled user-plus disc, the search field, the four role
 * chips, then the people under a role title carrying that role's count.
 *
 * Each row's caption is the sheet a busy picker is working (`IN-0042`) and its
 * tag is Busy / Free / Off. A disabled account's whole row drops to 0.6 —
 * the design says so in prose and the frame draws it dimmed.
 */
export const UsersScreen = ({navigation}: Props) => {
  const go = useGo();
  const app = useAppData();
  const t = useStrings();
  /**
   * The role groups of `25 — Users`, in the frame's order. The section titles
   * are the plural chip labels, which is why the store's `FloorManager` reads
   * `Floor` here — the chip and the group are the same three buckets.
   */
  const GROUPS: Array<{key: Group; label: string}> = [
    {key: 'all', label: t('usersAll')},
    {key: 'pickers', label: t('usersRolePickers')},
    {key: 'floor', label: t('usersRoleFloor')},
    {key: 'managers', label: t('usersRoleManagers')},
  ];
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<Group>('all');
  const edges = useEdges();
  const allowed = app.can('manage_users');

  const rows = useMemo(
    () =>
      app.users.filter(u =>
        hit(q, u.name, u.email, u.template, t(roleKey(u.template))),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [app.users, q, app.lang],
  );

  /** The sheet a picker is working, if any — `25 — Users` shows it IN-0042. */
  const sheetOf = (id: string) =>
    app.pickers.find(p => p.userId === id)?.activeSheetNumber ?? null;

  const sections = useMemo<Section[]>(
    () =>
      // The selected role chip filters (round 3 #10): 'all' keeps every
      // group with rows, any other chip shows only that group.
      GROUPS.filter(g => g.key !== 'all' && (group === 'all' || g.key === group)).flatMap(
        g => {
          const data = rows.filter(u => inGroup(u, g.key));
          if (data.length === 0) return [];
          return [{title: g.label, meta: String(data.length), data}];
        },
      ),
    [rows, group],
  );

  const header = (
    <AppHeader
      variant="child"
      title={t('usersTitle')}
      onBack={() => navigation.goBack()}
      closeIcon="chevron-left"
      actions={
        allowed
          ? [{icon: 'user-plus', label: t('usersAdd'), onPress: () => go('CreateUser'), filled: true}]
          : undefined
      }
    />
  );

  const search = (
    <SearchField value={q} onChange={setQ} placeholder={t('usersSearch')} />
  );

  const chips = (
    // Scrolling strip, never squeezed: role names keep full width in every
    // language and the row scrolls instead of truncating to an ellipsis.
    <ChipRow
      items={GROUPS.map(g => ({label: g.label, value: g.key}))}
      selected={group}
      onSelect={v => setGroup(v as Group)}
    />
  );

  if (!allowed) {
    return (
      <Screen list header={header}>
        <EmptyState
          icon="alert-triangle"
          title={t('invNotAllowedTitle')}
          body={t('invNotAllowedBody')}
        />
      </Screen>
    );
  }

  if (rows.length === 0 && live.failed) {
    return (
      <Screen list header={header}>
        <View style={styles.head}>
          {search}
          {chips}
        </View>
        <OfflineState
          synced={live.syncedAt ? t('invSyncedFmt', {clock: live.clock}) : t('notSynced')}
          onRetry={live.onReload}
          title={t('noInternet')}
        />
      </Screen>
    );
  }

  if (rows.length === 0 && live.busy) {
    return (
      <Screen
        list
        header={header}
        contentPadding={{top: space.x4, horizontal: gutter, bottom: bottomClearance(edges.bottomInset, 24)}}>
        <SectionList
          style={styles.listFlex}
          sections={[{title: '', meta: '', data: []}]}
          keyExtractor={() => 'loading'}
          {...scrollDefaults}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={
            <View style={[styles.head, styles.listHead]}>
              {search}
              {chips}
            </View>
          }
          renderItem={() => <RackSkeletonCard />}
          refreshControl={
            <RefreshControl
              {...refreshControlProps(color)}
              refreshing={live.busy}
              onRefresh={live.onReload}
            />
          }
        />
      </Screen>
    );
  }

  if (rows.length === 0) {
    return (
      <Screen list header={header}>
        <View style={styles.head}>
          {search}
          {chips}
        </View>
        {/* `25 — Empty` is `Only you so far`, so its pill is `Add user`. */}
        <EmptyState
          icon="user-x"
          title={q ? t('invNoMatchTitle') : t('usersEmpty')}
          action={{label: t('usersAdd'), onPress: () => go('CreateUser')}}
        />
      </Screen>
    );
  }

  // A role chip can filter out every row (round 3 #10): the board is empty
  // for that chip, not blank.
  if (sections.length === 0) {
    return (
      <Screen list header={header}>
        <View style={styles.head}>
          {search}
          {chips}
        </View>
        <EmptyState icon="user-x" title={t('invNoMatchTitle')} />
      </Screen>
    );
  }

  // The header sits above the list in normal flow, never absolute and never
  // inside the list: `AppHeader` applies the top inset once, and the list
  // fills the space under it. (Round 9: the populated branch returned the
  // bare `SectionList`, so the chips sat directly under the status bar.)
  //
  // Round 12: the shell is `Screen`, which owns the 16 under the header
  // hairline. `contentPadding` hands that same padding to the list's content
  // container, because a virtualised list cannot take the shell's padding on
  // its own wrapper — it would pad the viewport rather than the content.
  return (
    <Screen
      list
      header={header}
      contentPadding={{
        top: space.x4,
        horizontal: gutter,
        bottom: bottomClearance(edges.bottomInset, 24),
      }}>
      <SectionList<User>
        style={styles.listFlex}
        sections={sections}
        keyExtractor={u => u.id}
        initialNumToRender={12}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View style={[styles.head, styles.listHead]}>
            {search}
            {chips}
          </View>
        }
        renderSectionHeader={({section}) => (
          <SectionHeader row title={section.title} meta={section.meta} />
        )}
        renderItem={({item}) => {
          const sheet = sheetOf(item.id);
          return (
            <View style={item.active ? undefined : styles.dimmed}>
              <UserRowCard
                name={item.name}
                caption={sheet ?? t(roleKey(item.template))}
                tag={userBusy(sheet, item.active, t)}
                onPress={() => go('UserDetail', {id: item.id})}
              />
            </View>
          );
        }}
        refreshControl={
          <RefreshControl
            {...refreshControlProps(color)}
            refreshing={live.busy}
            onRefresh={live.onReload}
          />
        }
      />
    </Screen>
  );
};

const makeStyles = () => ({
  /** The list fills the space under the header, in normal flow. */
  listFlex: {flex: 1},
  /** The field and the chips are one 10-gapped column under the header. */
  head: {gap: layout.cardGap},
  /** As a list header it also carries the 10 that separates it from the rows. */
  listHead: {paddingBottom: layout.cardGap},
  /** A disabled account reads at 60 %, as `25 — Users` draws it. */
  dimmed: {opacity: 0.6},
});
