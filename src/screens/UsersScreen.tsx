import {useGo} from '../navigation/go';
import React, {useMemo, useState} from 'react';
import {RefreshControl, SectionList, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {ROLE_LABEL, type User} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  ChipRow,
  EmptyState,
  OfflineState,
  SearchField,
  SectionHeader,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {bottomClearance, refreshControlProps, scrollDefaults, useEdges} from '../platform';
import {hit} from '../utils/search';
import {RackSkeletonCard} from './racks/RackCards';
import {UserRowCard, userBusy} from './inventory/UserCards';
import {invStrings as s} from './inventory/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'Users'>;

type Section = {title: string; meta: string; data: User[]};

type Group = 'all' | 'pickers' | 'floor' | 'managers';

/**
 * The role groups of `25 — Users`, in the frame's order. The section titles
 * are the plural chip labels, which is why the store's `FloorManager` reads
 * `Floor` here — the chip and the group are the same three buckets.
 */
const GROUPS: Array<{key: Group; label: string}> = [
  {key: 'all', label: s.filterAll},
  {key: 'pickers', label: s.rolePickers},
  {key: 'floor', label: s.roleFloor},
  {key: 'managers', label: s.roleManagers},
];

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
      app.users.filter(
        u => hit(q, u.name, u.email, u.template, ROLE_LABEL[u.template]),
      ),
    [app.users, q],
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
      title={s.users}
      onBack={() => navigation.goBack()}
      closeIcon="chevron-left"
      actions={
        allowed
          ? [{icon: 'user-plus', label: s.addUser, onPress: () => go('CreateUser'), filled: true}]
          : undefined
      }
    />
  );

  const search = (
    <SearchField value={q} onChange={setQ} placeholder={s.usersSearch} />
  );

  const chips = (
    <ChipRow
      equal
      items={GROUPS.map(g => ({label: g.label, value: g.key}))}
      selected={group}
      onSelect={v => setGroup(v as Group)}
    />
  );

  if (!allowed) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon="alert-triangle"
          title={s.notAllowedTitle}
          body={s.notAllowedBody}
        />
      </View>
    );
  }

  if (rows.length === 0 && live.failed) {
    return (
      <View style={styles.root}>
        {header}
        <View style={[styles.head, {paddingHorizontal: gutter}]}>
          {search}
          {chips}
        </View>
        <OfflineState
          synced={live.syncedAt ? s.synced(live.clock) : s.notSynced}
          onRetry={live.onReload}
          title={s.offlineTitle}
        />
      </View>
    );
  }

  if (rows.length === 0 && live.busy) {
    return (
      <View style={styles.root}>
        {header}
        <SectionList
          style={styles.listFlex}
          sections={[{title: '', meta: '', data: []}]}
          keyExtractor={() => 'loading'}
          {...scrollDefaults}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={[
            styles.list,
            {paddingHorizontal: gutter, paddingBottom: bottomClearance(edges.bottomInset, 24)},
          ]}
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
      </View>
    );
  }

  if (rows.length === 0) {
    return (
      <View style={styles.root}>
        {header}
        <View style={[styles.head, {paddingHorizontal: gutter}]}>
          {search}
          {chips}
        </View>
        {/* `25 — Empty` is `Only you so far`, so its pill is `Add user`. */}
        <EmptyState
          icon="user-x"
          title={q ? s.noMatchTitle : s.usersEmptyTitle}
          action={{label: s.addUser, onPress: () => go('CreateUser')}}
        />
      </View>
    );
  }

  // A role chip can filter out every row (round 3 #10): the board is empty
  // for that chip, not blank.
  if (sections.length === 0) {
    return (
      <View style={styles.root}>
        {header}
        <View style={[styles.head, {paddingHorizontal: gutter}]}>
          {search}
          {chips}
        </View>
        <EmptyState icon="user-x" title={s.noMatchTitle} />
      </View>
    );
  }

  // The header sits above the list in normal flow, never absolute and never
  // inside the list: `AppHeader` applies the top inset once, and the list
  // fills the space under it. (Round 9: the populated branch returned the
  // bare `SectionList`, so the chips sat directly under the status bar.)
  return (
    <View style={styles.root}>
      {header}
      <SectionList<User>
        style={styles.listFlex}
        sections={sections}
        keyExtractor={u => u.id}
        initialNumToRender={12}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[
          styles.list,
          {paddingHorizontal: gutter, paddingBottom: bottomClearance(edges.bottomInset, 24)},
        ]}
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
                caption={sheet ?? ROLE_LABEL[item.template]}
                tag={userBusy(sheet, item.active)}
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
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** The list fills the space under the header, in normal flow. */
  listFlex: {flex: 1},
  /** 16 between the header hairline and the first row (the Screen token). */
  list: {paddingTop: space.x4},
  /** The field and the chips are one 10-gapped column under the header. */
  head: {gap: layout.cardGap},
  /** As a list header it also carries the 10 that separates it from the rows. */
  listHead: {paddingBottom: layout.cardGap},
  /** A disabled account reads at 60 %, as `25 — Users` draws it. */
  dimmed: {opacity: 0.6},
});
