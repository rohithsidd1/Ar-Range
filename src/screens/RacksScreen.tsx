import React, {useMemo, useState} from 'react';
import {Platform, Pressable, RefreshControl, SectionList, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Rack} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {Chip, PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Racks'>;

const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'];

const RackCard = React.memo(
  ({item, reserved, incoming}: {item: Rack; reserved: number; incoming: number}) => {
    const app = useAppData();
    const {color} = useTheme();
    const styles = useThemedStyles(makeStyles);
    const fillColor = color.fill[app.rackFillColor(item.fillLevel)];
    const onHand = app.rackUnits(item.code);
    const itemsCount = Object.values(app.stock[item.code] || {}).filter(
      c => (c?.onHand || 0) > 0,
    ).length;

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.left}>
            <Text style={styles.code}>{item.code}</Text>
            {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
          </View>
          <View style={styles.center}>
            <View style={styles.fillBar}>
              {[0, 1, 2, 3, 4].map(level => (
                <View
                  key={level}
                  style={[
                    styles.fillSegment,
                    level <= item.fillLevel
                      ? {backgroundColor: fillColor}
                      : {backgroundColor: color.divider},
                  ]}
                />
              ))}
            </View>
            <Text style={styles.fillLabel}>{FILL_LABELS[item.fillLevel]}</Text>
          </View>
          <View style={styles.right}>
            <Text style={styles.units}>{onHand.toLocaleString('en-IN')}</Text>
            <Text style={styles.unitsLabel}>units</Text>
            <Text style={styles.itemsLabel}>
              {itemsCount.toLocaleString('en-IN')} items
            </Text>
          </View>
          <Text style={styles.chev}>{'\u203A'}</Text>
        </View>
        {reserved > 0 || incoming > 0 ? (
          <View style={styles.chips}>
            {reserved > 0 ? (
              <View style={styles.chipOutline}>
                <Text style={styles.chipOutlineText}>
                  res {reserved.toLocaleString('en-IN')}
                </Text>
              </View>
            ) : null}
            {incoming > 0 ? (
              <View style={styles.chipAccentOutline}>
                <Text style={styles.chipAccentText}>
                  +{incoming.toLocaleString('en-IN')} incoming
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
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

  const rows = useMemo(() => {
    const filtered = app.racks.filter(r => hit(q, r.code, r.zone, r.note));
    return filtered.sort((a, b) => {
      const za = a.zone || '';
      const zb = b.zone || '';
      if (za !== zb) return za.localeCompare(zb);
      return a.code.localeCompare(b.code);
    });
  }, [app.racks, q]);

  const zones = useMemo(() => {
    const set = new Set<string>();
    rows.forEach(r => {
      if (r.zone) set.add(r.zone);
    });
    return Array.from(set).sort();
  }, [rows]);

  const [zoneFilter, setZoneFilter] = useState<'all' | string>('all');

  const filteredRows = zoneFilter === 'all' ? rows : rows.filter(r => r.zone === zoneFilter);

  const sections = useMemo(() => {
    if (zoneFilter !== 'all') {
      return [{title: zoneFilter, data: filteredRows, zone: zoneFilter}];
    }
    return filteredRows.reduce(
      (acc: Array<{title: string; data: Rack[]; zone: string}>, r) => {
        const zone = r.zone || 'No zone';
        const existing = acc.find(s => s.zone === zone);
        if (existing) {
          existing.data.push(r);
        } else {
          acc.push({title: zone, data: [r], zone});
        }
        return acc;
      },
      [],
    );
  }, [filteredRows, zoneFilter]);

  const totalRacks = sections.reduce((n, s) => n + s.data.length, 0);
  const totalUnits = sections.reduce((n, s) => n + s.data.reduce((m, r) => m + app.rackUnits(r.code), 0), 0);

  const headerAction = app.can('create_rack') ? {
    label: '+ RACK',
    onPress: () => navigation.navigate('CreateRack'),
  } : undefined;

  const toolbar = (
    <View style={styles.toolbar}>
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search rack code, zone or note"
        style={styles.searchBar}
      />
      {app.can('edit_rack') && (
        <Pressable
          onPress={() => navigation.navigate('RackLabels')}
          style={styles.toolbarAction}>
        <Text style={styles.toolbarActionText}>PDF LABELS</Text>
      </Pressable>
    )}
    </View>
  );

  const toolbar2 = zones.length > 0 ? (
    <View style={styles.toolbar2}>
      <Chip label="All" on={!zoneFilter || zoneFilter === 'all'} onPress={() => setZoneFilter('all')} />
      {zones.map(z => (
        <Chip key={z} label={z} on={zoneFilter === z} onPress={() => setZoneFilter(z)} />
      ))}
    </View>
  ) : null;

  const renderSectionHeader = ({section}: {section: {title: string; data: Rack[]; zone: string}}) => {
    const sectionUnits = section.data.reduce((n, r) => n + app.rackUnits(r.code), 0);
    const zoneName = section.title === 'No zone' ? 'NO ZONE' : `ZONE ${section.title.toUpperCase()}`;
    const rackWord = section.data.length === 1 ? 'rack' : 'racks';
    return (
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionHeaderText}>
          {zoneName} · {section.data.length.toLocaleString('en-IN')} {rackWord} ·{' '}
          {sectionUnits.toLocaleString('en-IN')} units
        </Text>
      </View>
    );
  };

  const renderRow = ({item}: {item: Rack}) => {
    const reserved = Object.values(app.stock[item.code] || {}).reduce(
      (n, cell) => n + (cell?.reserved || 0),
      0,
    );
    const incoming = Object.values(app.stock[item.code] || {}).reduce(
      (n, cell) => n + (cell?.incoming || 0),
      0,
    );
    return (
      <Pressable
        onPress={() => navigation.navigate('RackDetail', {code: item.code})}
        style={({pressed}) => [
          styles.rowPress,
          pressed && {backgroundColor: color.n200},
        ]}>
        <RackCard item={item} reserved={reserved} incoming={incoming} />
      </Pressable>
    );
  };

  if (rows.length === 0) {
    return (
      <Screen
        title="Racks"
        sub={app.godownName || 'Godown'}
        headerAction={headerAction}
        toolbar={toolbar}
        toolbar2={toolbar2}
        live
        list
        liveState={live}
        onBack={() => navigation.goBack()}>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            No racks yet. Create the first one and print its label.
          </Text>
          <PrimaryButton
            label="CREATE RACK"
            onPress={() => navigation.navigate('CreateRack')}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      title="Racks"
      sub={`${totalRacks.toLocaleString('en-IN')} racks · ${totalUnits.toLocaleString('en-IN')} units`}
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
        keyExtractor={r => r.id}
        renderSectionHeader={renderSectionHeader}
        initialNumToRender={10}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={true}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No racks match.</Text>
            {app.can('create_rack') && (
              <PrimaryButton label="CREATE RACK" onPress={() => navigation.navigate('CreateRack')} />
            )}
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
  card: {
    backgroundColor: color.paper,
    padding: 14,
    marginHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: color.divider,
  },
  cardTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  left: {
    flex: 2,
    minWidth: 0,
  },
  code: {
    fontFamily: 'System',
    fontSize: 24,
    fontWeight: '800' as const,
    color: color.ink,
  },
  note: {
    fontFamily: 'System',
    fontSize: 12,
    color: color.n700,
    marginTop: 2,
  },
  center: {
    flex: 1,
    alignItems: 'center' as const,
    gap: 4,
  },
  fillBar: {
    flexDirection: 'row' as const,
    height: 8,
    width: 64,
    backgroundColor: 'transparent',
    gap: 2,
  },
  fillSegment: {
    flex: 1,
    height: 8,
  },
  fillLabel: {
    fontFamily: 'System',
    fontSize: 11,
    color: color.n700,
    marginTop: 2,
  },
  right: {
    flex: 1,
    alignItems: 'flex-end' as const,
  },
  units: {
    fontFamily: 'System',
    fontSize: 20,
    fontWeight: '800' as const,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  unitsLabel: {
    fontFamily: 'System',
    fontSize: 10,
    color: color.n700,
  },
  itemsLabel: {
    fontFamily: 'System',
    fontSize: 11,
    color: color.n600,
  },
  chips: {
    flexDirection: 'row' as const,
    gap: 6,
    marginTop: 10,
  },
  chipOutline: {
    borderWidth: 1,
    borderColor: color.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  chipOutlineText: {
    fontFamily: 'System',
    fontSize: 10,
    fontWeight: '600' as const,
    color: color.ink,
  },
  chipAccentOutline: {
    borderWidth: 1,
    borderColor: color.accent,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  chipAccentText: {
    fontFamily: 'System',
    fontSize: 10,
    fontWeight: '600' as const,
    color: color.accent,
  },
  chev: {
    fontFamily: 'System',
    fontSize: 22,
    color: color.n400,
    marginLeft: 2,
  },
  rowPress: {
    backgroundColor: 'transparent',
  },
  toolbar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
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
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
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
  sectionSeparator: {
    height: 1,
    backgroundColor: color.divider,
    marginHorizontal: 18,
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

