import {useGo} from '../navigation/go';
import React from 'react';
import {ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Card,
  EmptyState,
  Numeral,
  Row,
  SectionHeader,
  Stack,
  Stat,
  TextButton,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {SkuPhoto} from '../ui/SkuPhoto';
import {T} from '../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'Sku'>;

/** Inventory — SkuDetail. CTA in the header (EDIT); no BottomBar. */
export const SkuDetailScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const sku = app.skuByCode(route.params.code);

  if (!sku) {
    return (
      <View style={styles.root}>
        <AppHeader title="Item" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title="Item not found"
          body="It may not be in the catalog."
        />
      </View>
    );
  }

  const holders = app.racks
    .filter(r => {
      const cell = app.qty(r.code, sku.code);
      return cell.onHand > 0 || cell.incoming > 0;
    })
    .sort((a, b) => {
      const ca = app.qty(a.code, sku.code);
      const cb = app.qty(b.code, sku.code);
      return cb.onHand - ca.onHand || cb.incoming - ca.incoming;
    });

  const moves = app.movements
    .filter(m => m.barcode === sku.barcode)
    .slice(0, 8);

  const units = app.totalOf(sku.code);
  const available = app.racks.reduce(
    (n, r) => n + app.qty(r.code, sku.code).available,
    0,
  );
  const reserved = app.racks.reduce(
    (n, r) => n + app.qty(r.code, sku.code).reserved,
    0,
  );
  const incoming = app.racks.reduce(
    (n, r) => n + app.qty(r.code, sku.code).incoming,
    0,
  );
  const canSheets = app.can('create_sheet');

  return (
    <View style={styles.root}>
      <AppHeader
        title={sku.name}
        sub={sku.barcode}
        onBack={() => navigation.goBack()}
        action={
          app.can('edit_sku')
            ? {
                label: 'Edit',
                onPress: () =>
                  go('CreateSku', {editCode: sku.code}),
              }
            : undefined
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: space.x6,
        }}>
        <Card>
          <View style={styles.headRow}>
            <SkuPhoto sku={sku} size={120} editable={app.can('edit_sku')} />
            <View style={styles.statGrid}>
              <View style={styles.statCell}>
                <Stat
                  label="Units"
                  value={units.toLocaleString('en-IN')}
                  unit={`pack ${sku.pack}`}
                />
              </View>
              <View style={styles.statCell}>
                <Stat
                  label="Available"
                  value={available.toLocaleString('en-IN')}
                  unit="units"
                />
              </View>
              <View style={styles.statCell}>
                <Stat
                  label="Reserved"
                  value={reserved.toLocaleString('en-IN')}
                  unit="units"
                />
              </View>
              <View style={styles.statCell}>
                <Stat
                  label="Incoming"
                  value={incoming.toLocaleString('en-IN')}
                  unit="units"
                />
              </View>
            </View>
          </View>
        </Card>

        <SectionHeader title="Where it lives" meta={`${holders.length} racks`} />
        {holders.length === 0 ? (
          <EmptyState
            icon="boxes"
            title="Not on any rack"
            body="In the catalog, but nowhere shelved."
          />
        ) : (
          <Card>
            <Stack gap="x3">
              {holders.map(r => {
                const cell = app.qty(r.code, sku.code);
                return (
                  <Row
                    key={r.code}
                    title={r.code}
                    sub={[
                      `avail ${cell.available}`,
                      `res ${cell.reserved}`,
                      `in ${cell.incoming}`,
                    ].join(' · ')}
                    trailing={
                      <View style={styles.rowTrailing}>
                        <Numeral value={cell.onHand} unit="units" />
                        {canSheets ? (
                          <TextButton
                            label="OUT"
                            onPress={() =>
                              go('StockOut', {
                                sku: sku.code,
                                rack: r.code,
                              })
                            }
                          />
                        ) : null}
                      </View>
                    }
                  />
                );
              })}
            </Stack>
          </Card>
        )}

        <SectionHeader title="History" meta={`${moves.length} moves`} />
        {moves.length === 0 ? (
          <Card>
            <T v="body" color="secondary">
              Nothing moved yet.
            </T>
          </Card>
        ) : (
          <Card>
            <Stack gap="x3">
              {moves.map(m => (
                <Row
                  key={m.id}
                  title={`${moveQtyLabel(m)} · ${m.rack}`}
                  sub={`${moveTypeLabel(m.type)} · ${m.time}`}
                  onPress={() => go('MoveDetail', {id: m.id})}
                />
              ))}
            </Stack>
          </Card>
        )}
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  headRow: {flexDirection: 'row' as const, gap: space.x4, alignItems: 'flex-start' as const},
  statGrid: {flex: 1, minWidth: 0, flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x3},
  statCell: {flexGrow: 1, flexBasis: '40%' as const, minWidth: 96},
  rowTrailing: {alignItems: 'flex-end' as const, gap: space.x1},
});