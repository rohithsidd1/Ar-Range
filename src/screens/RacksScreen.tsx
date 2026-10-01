import React, {useState} from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Rack} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Racks'>;

const ROW_H = 80;

const RacksRow = React.memo(
  ({item, reserved}: {item: Rack; reserved: number}) => {
    const app = useAppData();
    const {color} = useTheme();
    const styles = useThemedStyles(makeStyles);
    return (
      <View style={styles.rowInner}>
        <View
          style={[
            styles.dot,
            {backgroundColor: color.fill[app.rackFillColor(item.fillLevel)]},
          ]}
        />
        <Text style={styles.code}>{item.code}</Text>
        <Text style={styles.meta}>
          {item.zone || 'No zone'} · {app.rackSkus(item.code)} SKUs
          {item.note ? ` · ${item.note}` : ''}
        </Text>
        <View style={styles.right}>
          <Text style={styles.units}>{app.rackUnits(item.code)}</Text>
          {reserved > 0 ? (
            <Text style={styles.reserved}>−{reserved} reserved</Text>
          ) : null}
        </View>
      </View>
    );
  },
);

export const RacksScreen = ({navigation}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');
  const rows = app.racks.filter(r => hit(q, r.code, r.zone, r.note));

  const renderRow = ({item}: {item: Rack}) => {
    const reserved = Object.values(app.stock[item.code] || {}).reduce(
      (n, cell) => n + (cell?.reserved || 0),
      0,
    );
    return (
      <Pressable
        onPress={() => navigation.navigate('RackDetail', {code: item.code})}
        style={({pressed}) => [
          styles.rowPress,
          pressed && {backgroundColor: color.n200},
        ]}>
        <RacksRow item={item} reserved={reserved} />
      </Pressable>
    );
  };

  return (
    <Screen
      title="Racks"
      sub={app.godownName || 'Godown'}
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}>
      <FlatList
        data={rows}
        renderItem={renderRow}
        keyExtractor={r => r.id}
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
            placeholder="Search rack code, zone or note"
          />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            {q ? 'No racks match.' : 'No racks yet.'}
          </Text>
        }
        ListFooterComponent={
          <>
            {app.can('create_rack') ? (
              <PrimaryButton
                label="+ CREATE RACK"
                ink
                size="md"
                onPress={() => navigation.navigate('CreateRack')}
              />
            ) : null}
            {app.can('edit_rack') && app.racks.length > 0 ? (
              <Pressable
                onPress={() => navigation.navigate('RackLabels')}
                style={styles.printAll}>
                <Text style={styles.printAllTxt}>PRINT ALL LABELS</Text>
              </Pressable>
            ) : null}
          </>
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
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowPress: {
    minHeight: 48,
    paddingVertical: 16,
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
  dot: {
    width: 10,
    height: 10,
  },
  code: {
    fontFamily: font.extraBold,
    fontSize: 22,
    letterSpacing: -0.44,
    color: color.ink,
    width: 78,
  },
  meta: {flex: 1, fontFamily: font.regular, fontSize: 12, color: color.n700},
  right: {alignItems: 'flex-end' as const},
  units: {
    fontFamily: font.extraBold,
    fontSize: 16,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  reserved: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums'],
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  printAll: {
    marginHorizontal: 18,
    marginTop: 8,
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  printAllTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: color.ink,
  },
});
