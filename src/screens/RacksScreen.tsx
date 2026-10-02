import {useGo} from '../navigation/go';
import React, {useMemo, useState} from 'react';
import {RefreshControl, SectionList, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Rack} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Card,
  ChipRow,
  EmptyState,
  FillBar,
  Numeral,
  Pill,
  SearchField,
  Stack,
  TextButton,
  Toolbar,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {hit} from '../utils/search';
import {scrollDefaults} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'Racks'>;

type Section = {title: string; data: Rack[]};

const RackCard = ({
  item,
  reserved,
  incoming,
  stacked,
  onPress,
}: {
  item: Rack;
  reserved: number;
  incoming: number;
  stacked: boolean;
  onPress: () => void;
}) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const onHand = app.rackUnits(item.code);
    const itemsCount = Object.values(app.stock[item.code] || {}).filter(
    c => (c?.onHand || 0) > 0,
  ).length;

  return (
    <Card gapless onPress={onPress}>
        <View style={stacked ? styles.cardStacked : styles.cardRow}>
        <View style={styles.left}>
          <T v="h2" numberOfLines={1}>
            {item.code}
          </T>
          {item.note ? (
            <T v="caption" color="secondary" numberOfLines={1}>
              {item.note}
            </T>
          ) : null}
        </View>
        <View style={stacked ? styles.centerStacked : styles.center}>
          <FillBar level={item.fillLevel} showWord />
        </View>
        <View style={styles.right}>
          <Numeral value={onHand} unit="units" />
          <T v="caption" color="secondary" align="right">
            {`${itemsCount.toLocaleString('en-IN')} items`}
          </T>
        </View>
      </View>
      {reserved > 0 || incoming > 0 ? (
        <Stack gap="x2" direction="row" style={styles.chips}>
          {reserved > 0 ? (
            <Pill text={`res ${reserved.toLocaleString('en-IN')}`} tone="out" />
          ) : null}
          {incoming > 0 ? (
            <Pill
              text={`+${incoming.toLocaleString('en-IN')} incoming`}
              tone="in"
            />
          ) : null}
        </Stack>
      ) : null}
    </Card>
  );
};

/** Inventory — Racks. List screen: CTA in the header, filters in Toolbars. */
export const RacksScreen = ({navigation, embedded}: Props & {embedded?: boolean}) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter, isTablet} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');
  const [zoneFilter, setZoneFilter] = useState<'all' | string>('all');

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

  const filteredRows = useMemo(
    () => (zoneFilter === 'all' ? rows : rows.filter(r => r.zone === zoneFilter)),
    [rows, zoneFilter],
  );

  const grouped = useMemo<Section[]>(
    () =>
      zoneFilter !== 'all'
        ? [{title: zoneFilter, data: filteredRows}]
        : filteredRows.reduce((acc: Section[], r) => {
            const zone = r.zone || 'No zone';
            const existing = acc.find(s => s.title === zone);
            if (existing) existing.data.push(r);
            else acc.push({title: zone, data: [r]});
            return acc;
          }, []),
    [filteredRows, zoneFilter],
  );

  // Tablet: 2 cards per row, so each row is a pre-paired array.
  const listSections: Array<{title: string; data: Array<Rack | Rack[]>}> =
    isTablet
      ? grouped.map(s => ({
          title: s.title,
          data: Array.from({length: Math.ceil(s.data.length / 2)}, (_, i) =>
            s.data.slice(i * 2, i * 2 + 2),
          ),
        }))
      : grouped.map(s => ({title: s.title, data: s.data}));

  const totalRacks = filteredRows.length;
  const totalUnits = filteredRows.reduce(
    (n, r) => n + app.rackUnits(r.code),
    0,
  );
  const canCreate = app.can('create_rack');

  // When embedded in StockScreen the root header and the sub-tab row come
  // from the parent, so this screen contributes its list only.
  const header = embedded ? null : (
    <AppHeader
      title="Racks"
      sub={`${totalRacks.toLocaleString('en-IN')} racks · ${totalUnits.toLocaleString('en-IN')} units`}
      onBack={() => navigation.goBack()}
      action={
        canCreate
          ? {
              label: 'Rack',
              icon: 'plus',
              onPress: () => go('CreateRack'),
            }
          : undefined
      }
      syncState={
        live.busy
          ? {kind: 'syncing'}
          : live.failed
            ? {kind: 'offline', onRetry: live.onReload}
            : {kind: 'live', clock: live.clock}
      }
    />
  );

  if (rows.length === 0) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon="boxes"
          title={q ? 'No racks match' : 'No racks yet'}
          body={
            q
              ? 'Try another code, zone or note.'
              : 'Create the first rack and print its label.'
          }
          action={
            canCreate
              ? {
                  label: 'CREATE RACK',
                  onPress: () => go('CreateRack'),
                }
              : undefined
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {header}
      <Toolbar>
        <View style={styles.toolbarRow}>
          <SearchField
            value={q}
            onChange={setQ}
            placeholder="Search rack code, zone or note"
          />
          {app.can('edit_rack') ? (
            <TextButton
              label="PDF labels"
              onPress={() => go('RackLabels')}
            />
          ) : null}
        </View>
      </Toolbar>
      {zones.length > 0 ? (
        <View style={styles.chipStrip}>
          <ChipRow
            items={[
              {label: 'All', value: 'all', count: rows.length},
              ...zones.map(z => ({
                label: z,
                value: z,
                count: rows.filter(r => r.zone === z).length,
              })),
            ]}
            selected={zoneFilter}
            onSelect={setZoneFilter}
          />
        </View>
      ) : null}
      <SectionList<Rack | Rack[]>
        sections={listSections}
        keyExtractor={(item, index) =>
          Array.isArray(item)
            ? `pair-${index}-${item[0]?.id ?? ''}`
            : String(item.id)
        }
        initialNumToRender={10}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[
          styles.listContent,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}
        renderSectionHeader={({section}) => (
          <T v="label" color="secondary" style={styles.sectionLabel}>
            {section.title === 'No zone'
              ? 'No zone'
              : `Zone ${section.title}`}
          </T>
        )}
        renderItem={({item}) => {
          const card = (r: Rack) => (
            <RackCard
              item={r}
              reserved={Object.values(app.stock[r.code] || {}).reduce(
                (n, cell) => n + (cell?.reserved || 0),
                0,
              )}
              incoming={Object.values(app.stock[r.code] || {}).reduce(
                (n, cell) => n + (cell?.incoming || 0),
                0,
              )}
              stacked={isTablet}
              onPress={() => go('RackDetail', {code: r.code})}
            />
          );
          if (Array.isArray(item)) {
            return (
              <View style={styles.pairRow}>
                {item.map(r => (
                  <View key={r.id} style={styles.pairCell}>
                    {card(r)}
                  </View>
                ))}
              </View>
            );
          }
          return card(item);
        }}
        ListEmptyComponent={
          <EmptyState
            icon="boxes"
            title="No racks match"
            body="This zone has nothing after your search."
          />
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
  toolbarRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
  chipStrip: {paddingVertical: space.x1},
  listContent: {paddingTop: space.x2},
  sectionLabel: {paddingTop: space.x4, paddingBottom: space.x2},
  cardRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  cardStacked: {gap: space.x3},
  left: {flex: 2, minWidth: 0},
  center: {flex: 1, alignItems: 'flex-start' as const},
  centerStacked: {alignItems: 'flex-start' as const},
  right: {alignItems: 'flex-end' as const},
  chips: {flexDirection: 'row' as const, flexWrap: 'wrap' as const},
  pairRow: {flexDirection: 'row' as const, gap: space.x3},
  pairCell: {flex: 1, minWidth: 0},
});