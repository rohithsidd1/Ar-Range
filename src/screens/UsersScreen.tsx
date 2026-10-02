import {useGo} from '../navigation/go';
import React, {useMemo, useState} from 'react';
import {
  RefreshControl,
  SectionList,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {ROLE_LABEL, type RoleTemplate, type User} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Card,
  ChipRow,
  EmptyState,
  Row,
  SearchField,
  Stack,
  Toolbar,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {hit} from '../utils/search';
import {scrollDefaults} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'Users'>;

const ROLE_ORDER: RoleTemplate[] = [
  'Admin',
  'Manager',
  'FloorManager',
  'Picker',
  'Custom',
];

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase() ?? '')
    .join('') || '?';

const Avatar = ({name}: {name: string}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.avatar}>
      <T v="bodyStrong" color="inverse">
        {initialsOf(name)}
      </T>
    </View>
  );
};

/**
 * Staff shell — Users. AppHeader action = the single primary CTA
 * (list screen), Toolbar = search + role filter.
 */
export const UsersScreen = ({navigation}: Props) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | RoleTemplate>('all');
  const allowed = app.can('manage_users');

  const allRows = useMemo(
    () =>
      app.users.filter(u =>
        hit(
          q,
          u.name,
          u.email,
          u.template,
          ROLE_LABEL[u.template],
          u.active ? 'active' : 'disabled',
        ),
      ),
    [app.users, q],
  );

  const filtered = useMemo(
    () =>
      roleFilter === 'all'
        ? allRows
        : allRows.filter(u => u.template === roleFilter),
    [allRows, roleFilter],
  );

  const sections = useMemo(
    () => {
      const grouped = new Map<RoleTemplate, User[]>();
      filtered.forEach(u => {
        const list = grouped.get(u.template) ?? [];
        list.push(u);
        grouped.set(u.template, list);
      });
      return [...grouped.entries()]
        .sort((a, b) => ROLE_ORDER.indexOf(a[0]) - ROLE_ORDER.indexOf(b[0]))
        .map(([template, users]) => ({
          title: ROLE_LABEL[template],
          data: users,
        }));
    },
    [filtered],
  );

  const busySheet = (id: string) =>
    app.pickers.find(p => p.userId === id)?.activeSheetNumber ?? null;

  const header = (
    <AppHeader
      title="Users"
      sub={allowed ? `${app.users.length.toLocaleString('en-IN')} people` : undefined}
      onBack={() => navigation.goBack()}
      action={
        allowed
          ? {
              label: 'User',
              icon: 'plus',
              onPress: () => go('CreateUser'),
            }
          : undefined
      }
    />
  );

  if (!allowed) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon="alert-triangle"
          title="Not allowed"
          body="You do not have manage_users."
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {header}
      <Toolbar>
        <Stack gap="x2" style={styles.toolbarInner}>
          <SearchField
            value={q}
            onChange={setQ}
            placeholder="Search name, email or role"
          />
          <ChipRow
            items={[
              {label: 'All', value: 'all', count: app.users.length},
              ...ROLE_ORDER.map(t => ({
                label: ROLE_LABEL[t],
                value: t as string,
                count: app.users.filter(u => u.template === t).length,
              })),
            ]}
            selected={roleFilter}
            onSelect={v => setRoleFilter(v as 'all' | RoleTemplate)}
          />
        </Stack>
      </Toolbar>
      <SectionList
        sections={sections}
        keyExtractor={u => u.id}
        initialNumToRender={12}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[
          styles.listContent,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}
        renderSectionHeader={({section}) => (
          <T v="label" color="secondary" style={styles.sectionLabel}>
            {`${section.title} · ${section.data.length}`}
          </T>
        )}
        renderItem={({item}) => {
          const sheet = busySheet(item.id);
          return (
            <View style={item.active ? undefined : styles.disabledUser}>
              <Card
                gapless
                onPress={() => go('UserDetail', {id: item.id})}>
                <Row
                  leading={<Avatar name={item.name} />}
                  title={item.name}
                  sub={[
                    ROLE_LABEL[item.template],
                    item.active ? 'Active' : 'Disabled',
                    sheet ? `on ${sheet}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                />
              </Card>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EmptyState
              icon="users"
              title={q ? 'No people match' : 'No users yet'}
              body={
                q
                  ? 'Try another name, email or role.'
                  : 'Add the people who work this godown.'
              }
            />
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={live.busy}
            onRefresh={live.onReload}
            tintColor={color.accent}
            colors={[color.accent]}
            progressBackgroundColor={color.ground}
            title="Release for live stock"
            titleColor={color.n700}
          />
        }
      />
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  toolbarInner: {flex: 1, minWidth: 0},
  listContent: {paddingTop: space.x2},
  sectionLabel: {paddingTop: space.x4, paddingBottom: space.x2},
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  disabledUser: {opacity: 0.6},
  emptyWrap: {paddingTop: space.x6},
});