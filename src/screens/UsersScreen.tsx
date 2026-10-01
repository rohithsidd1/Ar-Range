import React, {useMemo, useState} from 'react';
import {Platform, Pressable, RefreshControl, SectionList, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {ROLE_LABEL, type User} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {Chip, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Users'>;

const ROLE_ORDER = ['Admin', 'Manager', 'FloorManager', 'Picker', 'Custom'];

const UsersRowComponent = ({item, activeSheet}: {item: User; activeSheet: string | null}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      <View style={styles.mid}>
        <Text style={styles.name} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.sub}>
          {ROLE_LABEL[item.template]} · {item.active ? 'active' : 'disabled'}
        </Text>
        {activeSheet ? <Text style={styles.busy}>on {activeSheet}</Text> : null}
      </View>
      <Text style={styles.chev}>{'\u203A'}</Text>
    </View>
  );
};

const UsersRow = React.memo(UsersRowComponent);

export const UsersScreen = ({navigation}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | string>('all');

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

  const filteredRows = useMemo(() => {
    if (roleFilter === 'all') {
      return allRows;
    }
    return allRows.filter(u => u.template === roleFilter);
  }, [allRows, roleFilter]);

  const sections = useMemo(() => {
    const grouped: Record<string, User[]> = {};
    filteredRows.forEach(u => {
      if (!grouped[u.template]) {
        grouped[u.template] = [];
      }
      grouped[u.template].push(u);
    });
    return Object.entries(grouped)
      .sort((a, b) => ROLE_ORDER.indexOf(a[0]) - ROLE_ORDER.indexOf(b[0]))
      .map(([template, users]) => ({
        title: ROLE_LABEL[template as keyof typeof ROLE_LABEL] ?? template,
        data: users,
        role: template,
      }));
  }, [filteredRows]);

  if (!app.can('manage_users')) {
    return (
      <Screen title="Users" live onBack={() => navigation.goBack()}>
        <Text style={styles.empty}>You do not have manage_users.</Text>
      </Screen>
    );
  }

  const headerAction = {
    label: '+ USER',
    onPress: () => navigation.navigate('CreateUser'),
  };

  const toolbar = (
    <View style={styles.toolbar}>
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search name, email or role"
        style={styles.searchBar}
      />
    </View>
  );

  const toolbar2 = (
    <View style={styles.toolbar2}>
      <Chip label="All" on={roleFilter === 'all'} onPress={() => setRoleFilter('all')} />
      {ROLE_ORDER.map(t => (
        <Chip
          key={t}
          label={ROLE_LABEL[t as keyof typeof ROLE_LABEL]}
          on={roleFilter === t}
          onPress={() => setRoleFilter(t)}
        />
      ))}
    </View>
  );

  const renderRow = ({item}: {item: User}) => {
    const activeSheet = app.pickers.find(p => p.userId === item.id)?.activeSheetNumber;
    return (
      <Pressable
        onPress={() => navigation.navigate('UserDetail', {id: item.id})}
        style={({pressed}) => [
          styles.rowPress,
          pressed && {backgroundColor: color.n200},
        ]}>
        <UsersRow item={item} activeSheet={activeSheet ?? null} />
      </Pressable>
    );
  };

  const renderSectionHeader = ({section}: {section: {title: string; data: User[]; role: string}}) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionHeaderText}>
        {section.title} · {section.data.length.toLocaleString('en-IN')}{' '}
        {section.data.length === 1 ? 'person' : 'people'}
      </Text>
    </View>
  );

  return (
    <Screen
      title="Users"
      sub={`${app.users.length.toLocaleString('en-IN')} people`}
      headerAction={headerAction}
      toolbar={toolbar}
      toolbar2={toolbar2}
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}>
      <SectionList
        sections={sections}
        renderItem={renderRow}
        keyExtractor={u => u.id}
        renderSectionHeader={renderSectionHeader}
        initialNumToRender={12}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={true}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{q ? 'No people match.' : 'No users yet.'}</Text>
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
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  rowPress: {
    backgroundColor: 'transparent',
  },
  card: {
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
    padding: 14,
    marginHorizontal: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mid: {flex: 1, minWidth: 0, gap: 2},
  name: {fontFamily: 'System', fontSize: 16, fontWeight: '600' as const, color: color.ink},
  sub: {fontFamily: 'System', fontSize: 12, color: color.n700},
  busy: {fontFamily: 'System', fontSize: 12, color: color.n700},
  chev: {fontFamily: 'System', fontSize: 22, color: color.n400},
  toolbar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  searchBar: {
    flex: 1,
  },
  toolbarAction: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toolbarActionText: {
    fontFamily: 'System',
    fontSize: 12,
    fontWeight: '600' as const,
    color: color.ink,
  },
  toolbar2: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  sectionHeader: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    backgroundColor: color.ground,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  sectionHeaderText: {
    fontFamily: 'System',
    fontSize: 11,
    fontWeight: '600' as const,
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
    color: color.n700,
  },
  empty: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 24,
    gap: 12,
  },
  emptyText: {
    fontFamily: 'System',
    fontSize: 16,
    color: color.n700,
    textAlign: 'center' as const,
  },
  emptySub: {
    fontFamily: 'System',
    fontSize: 13,
    color: color.n600,
    textAlign: 'center' as const,
  },
});