import {useGo} from '../navigation/go';
import React, {useMemo} from 'react';
import {ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {AppHeader, Card, EmptyState, SectionHeader} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {scrollDefaults} from '../platform';
import {CountCard, MoveRowCard, RackLocationCard, type RackLine} from './inventory/ItemCards';
import {invStrings as s} from './inventory/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'Sku'>;

/**
 * ITEM DETAIL — one catalog item and everywhere it is.
 *
 * Matched to `14 — Item detail` in
 * `design/pages/06-staff-inventory.html` (render:
 * `design/renders/step9/14-item-detail.png`): the inverted header carries the
 * name, the code and per-box tags and the on-hand count; then the count card
 * (Available, Reserved, Incoming), then `On racks` as one card per rack, then
 * `History` as one card per movement.
 *
 * The cards are the same components `16 — Found` and `18 — List` use — the
 * frames draw all three identically, and one component is how that stays true.
 */
export const SkuDetailScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const sku = app.skuByCode(route.params.code);

  const holders: RackLine[] = useMemo(() => {
    if (!sku) return [];
    return app.racks
      .filter(r => {
        const c = app.stock[r.code]?.[sku.code];
        return (c?.onHand || 0) > 0 || (c?.incoming || 0) > 0;
      })
      .map(r => {
        const c = app.stock[r.code]?.[sku.code];
        return {
          code: r.code,
          onHand: c?.onHand || 0,
          available: c?.available || 0,
          reserved: c?.reserved || 0,
          incoming: c?.incoming || 0,
          level: r.fillLevel,
        };
      })
      .sort((a, b) => b.onHand - a.onHand || b.incoming - a.incoming);
  }, [app.racks, app.stock, sku]);

  const moves = useMemo(
    () => (sku ? app.movements.filter(m => m.barcode === sku.barcode).slice(0, 8) : []),
    [app.movements, sku],
  );

  const totals = useMemo(() => {
    if (!sku) return null;
    let available = 0;
    let reserved = 0;
    let incoming = 0;
    app.racks.forEach(r => {
      const c = app.stock[r.code]?.[sku.code];
      available += c?.available || 0;
      reserved += c?.reserved || 0;
      incoming += c?.incoming || 0;
    });
    return {available, reserved, incoming};
  }, [app.racks, app.stock, sku]);

  if (!sku) {
    return (
      <View style={styles.root}>
        <AppHeader title={s.catalog} onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title={s.itemGoneTitle}
          body={s.itemGoneBody}
        />
      </View>
    );
  }

  const onHand = app.totalOf(sku.code);
  const canEdit = app.can('edit_sku');

  return (
    <View style={styles.root}>
      <AppHeader
        variant="inverted"
        title={sku.name}
        onBack={() => navigation.goBack()}
        tags={[sku.code, s.perBox(sku.pack)]}
        tagTones={['outline', 'outline']}
        sub={sku.barcode}
        metaIcon="barcode"
        trailing={`${onHand.toLocaleString('en-IN')} ${s.onHandWord}`}
        actions={
          canEdit
            ? [
                {
                  icon: 'pencil',
                  label: s.saveItem,
                  onPress: () => go('CreateSku', {editCode: sku.code}),
                },
              ]
            : undefined
        }
      />
      <ScrollView
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.body,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}>
        {/*
          The count card's available column carries the quantity state colour,
          because a fully-reserved item and a free one must not read alike;
          reserved is amber for the same reason.
        */}
        <CountCard
          columns={[
            {
              label: s.availableLabel,
              value: totals?.available ?? 0,
              tone: (totals?.available ?? 0) > 0 ? 'ok' : 'bad',
            },
            {
              label: s.reservedLabel,
              value: totals?.reserved ?? 0,
              tone: (totals?.reserved ?? 0) > 0 ? 'warn' : 'primary',
            },
            {label: s.incomingLabel, value: totals?.incoming ?? 0},
          ]}
        />

        <View style={styles.group}>
          <SectionHeader row title={s.onRacks} meta={String(holders.length)} />
          {holders.length === 0 ? (
            <Card gapless>
              <View style={styles.bare}>
                <EmptyState icon="warehouse" title={s.noRacksTitle} body={s.noRacksBody} />
              </View>
            </Card>
          ) : (
            <View style={styles.stack}>
              {holders.map(l => (
                <RackLocationCard
                  key={l.code}
                  line={l}
                  onPress={() => go('RackDetail', {code: l.code})}
                />
              ))}
            </View>
          )}
        </View>

        <View style={styles.group}>
          <SectionHeader row title={s.history} />
          {moves.length === 0 ? (
            <Card gapless>
              <T v="body" color="secondary">
                {s.itemHistoryEmpty}
              </T>
            </Card>
          ) : (
            <View style={styles.stack}>
              {moves.map(m => (
                <MoveRowCard
                  key={m.id}
                  title={m.rack || m.name}
                  caption={s.actorTime(m.actor, m.time)}
                  direction={moveTypeLabel(m.type)}
                  tone={m.type === 'out' ? 'out' : m.type === 'adjust' ? 'warn' : 'in'}
                  qty={moveQtyLabel(m)}
                  onPress={() => go('MoveDetail', {id: m.id})}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /**
   * `14 — Item detail` pads its body 12 at the top — unlike the list frames,
   * which sit flush — and gaps its column at 10. The group titles bring their
   * own 14 (`SectionHeader row`), so the group adds none: 10 then 14 lands the
   * title exactly where the frame draws it.
   */
  body: {paddingTop: space.x3, gap: layout.cardGap},
  group: {gap: layout.cardGap},
  stack: {gap: layout.cardGap},
  /** An empty reason inside a card keeps the frame's own 40/20 padding. */
  bare: {minHeight: 120},
});
