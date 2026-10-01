import React, {useState} from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {ROLE_LABEL, type User} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Users'>;

const ROW_H = 78;

const UsersRow = React.memo(
  ({item, activeSheet}: {item: User; activeSheet: string | null}) => {
    const {color} = useTheme();
    const styles = useThemedStyles(makeStyles);
    return (
      <View style={styles.rowInner}>
        <View style={{flex: 1, minWidth: 0}}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.sub}>
            {item.email} · {ROLE_LABEL[item.template]} · {item.last}
            {activeSheet ? ` · on ${activeSheet}` : ''}
          </Text>
        </View>
        <Text
          style={[
            styles.state,
            {color: item.active ? color.n700 : color.accent700},
          ]}>
          {item.active ? 'Active' : 'Disabled'}
        </Text>
      </View>
    );
  },
);

export const UsersScreen = ({navigation}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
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

  return (
    <Screen
      title="Users & permissions"
      sub={`${app.users.length} people`}
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}>
      <FlatList
        data={rows}
        renderItem={renderRow}
        keyExtractor={u => u.id}
        getItemLayout={(_, index) => ({
          length: ROW_H,
          offset: ROW_H * index,
          index,
        })}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <SearchBar
            value={q}
            onChangeText={setQ}
            placeholder="Search name, email or role"
          />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>{q ? 'No people match.' : 'No users yet.'}</Text>
        }
        ListFooterComponent={
          app.can('manage_users') ? (
            <PrimaryButton
              label="+ CREATE USER"
              ink
              size="md"
              onPress={() => navigation.navigate('CreateUser')}
            />
          ) : null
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
  rowPress: {
    minHeight: 48,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowInner: {
    flex: 1,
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
