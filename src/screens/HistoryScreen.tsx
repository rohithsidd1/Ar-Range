import React, {useState} from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Movement} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Chip, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'History'>;

const ROW_H = 74;

const HistoryRow = React.memo(({item}: {item: Movement}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.rowInner}>
      <Text
        style={[
          styles.kind,
          {color: item.type === 'out' ? color.accent : color.ink},
        ]}>
        {moveTypeLabel(item.type)}
      </Text>
      <View style={{flex: 1, minWidth: 0}}>
        <Text style={styles.name} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.sub}>
          {item.rack} · {item.actor} · {item.barcode}
        </Text>
        <Text style={styles.delta}>
          {item.before} → {item.after} on {item.rack}
        </Text>
      </View>
      <View style={{alignItems: 'flex-end'}}>
        <Text style={styles.qty}>{moveQtyLabel(item)}</Text>
        <Text style={styles.time}>{item.time}</Text>
      </View>
    </View>
  );
});

export const HistoryScreen = ({navigation}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  const [histType, setHistType] = useState<'any' | 'in' | 'out' | 'adjust'>('any');
  const [rack, setRack] = useState('');
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState('');
  const filtering = q.trim() !== '' || histType !== 'any' || rack !== '' || mine;
  if (!app.can('view_history')) {
    return (
      <Screen title="History" live onBack={() => navigation.goBack()}>
        <Text style={styles.empty}>You do not have view_history.</Text>
      </Screen>
    );
  }
  const rows = app.movements.filter(m => {
    if (histType !== 'any' && m.type !== histType) return false;
    if (rack && m.rack !== rack) return false;
    if (mine && m.actor !== app.me?.name) return false;
    return hit(q, m.name, m.barcode, m.rack, m.actor, m.day, m.time);
  });

  const renderRow = ({item}: {item: Movement}) => (
    <Pressable
      onPress={() => navigation.navigate('MoveDetail', {id: item.id})}
      style={({pressed}) => [
        styles.rowPress,
        pressed && {backgroundColor: color.n200},
      ]}>
      <HistoryRow item={item} />
    </Pressable>
  );

  return (
    <Screen
      title="History"
      sub="Newest first"
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}>
      <FlatList
        data={rows}
        renderItem={renderRow}
        keyExtractor={m => String(m.id)}
        getItemLayout={(_, index) => ({
          length: ROW_H,
          offset: ROW_H * index,
          index,
        })}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        onEndReached={() => {
          if (app.hasMoreHistory && !app.loadingMore) {
            void app.loadMoreMovements().then(err => {
              if (err) app.say(err);
            });
          }
        }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          app.loadingMore ? (
            <Text style={styles.empty}>Loading more…</Text>
          ) : null
        }
        ListHeaderComponent={
          <>
            <SearchBar
              value={q}
              onChangeText={setQ}
              placeholder="Search name, barcode, rack or person"
            />
            {filtering ? (
              <Text style={styles.filterNote}>
                Searching loaded rows only · scroll for more
              </Text>
            ) : null}
            <View style={styles.chips}>
              <Chip label="Any" on={histType === 'any'} onPress={() => setHistType('any')} />
              <Chip label="In" on={histType === 'in'} onPress={() => setHistType('in')} />
              <Chip label="Out" on={histType === 'out'} onPress={() => setHistType('out')} />
              <Chip label="Adj" on={histType === 'adjust'} onPress={() => setHistType('adjust')} />
              {app.lastUsedRack ? (
                <Chip
                  label={app.lastUsedRack}
                  on={rack === app.lastUsedRack}
                  onPress={() =>
                    setRack(v => (v === app.lastUsedRack ? '' : app.lastUsedRack))
                  }
                />
              ) : null}
              <Chip label="Mine" on={mine} onPress={() => setMine(v => !v)} />
            </View>
          </>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>No movements match these filters.</Text>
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  row: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  rowPress: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  rowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  kind: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.88,
    width: 34,
    paddingTop: 2,
  },
  name: {fontFamily: font.semibold, fontSize: 13, color: color.ink},
  sub: {fontFamily: font.regular, fontSize: 11, color: color.n700},
  delta: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n600,
    fontVariant: ['tabular-nums'],
  },
  qty: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  time: {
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
  filterNote: {
    paddingHorizontal: 18,
    paddingTop: 8,
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
  },
});
