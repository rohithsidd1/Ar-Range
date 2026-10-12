import {useGo} from '../navigation/go';
import React, {useMemo, useState} from 'react';
import {Pressable, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import {useThemedStyles} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  Card,
  EmptyState,
  PrimaryButton,
  RackTag,
  Screen,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {T} from '../ui/T';
import {CountCard, MoveRowCard, RackLocationCard, type RackLine} from './inventory/ItemCards';
import {RackMultiSelect} from './inventory/RackMultiSelect';
import {useStrings} from '../i18n/useStrings';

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
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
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

  const linked = app.racksFor(sku.id);
  const [editingRacks, setEditingRacks] = useState(false);
  const [rackSel, setRackSel] = useState<string[]>([]);
  const [rackError, setRackError] = useState('');

  const startEditRacks = () => {
    setRackSel(app.racksFor(sku.id).map(r => r.id));
    setRackError('');
    setEditingRacks(true);
  };

  const saveRacks = async () => {
    setRackError('');
    const err = await app.setSkuRacks({sku: sku.id, rackIds: rackSel});
    if (err) {
      setRackError(err);
      return;
    }
    setEditingRacks(false);
  };

  if (!sku) {
    return (
      <Screen header={<AppHeader title={t('invCatalog')} onBack={() => navigation.goBack()} />}>
        <EmptyState
          icon="alert-triangle"
          title={t('invItemGoneTitle')}
          body={t('invItemGoneBody')}
        />
      </Screen>
    );
  }

  const onHand = app.totalOf(sku.code);
  const canEdit = app.can('edit_sku');

  // Round 12: the inverted header goes in through `Screen`'s `header` slot and
  // the body through a `Stack` child, so the 16 between the header's bottom
  // edge and the first card is the primitive's rather than a literal in a
  // scroll this file used to own.
  const headerNode = (
    <AppHeader
      variant="inverted"
        title={sku.name}
        onBack={() => navigation.goBack()}
        tags={[sku.code, t('invPerBoxFmt', {n: sku.pack})]}
        tagTones={['outline', 'outline']}
        sub={sku.barcode}
        metaIcon="barcode"
        trailing={`${onHand.toLocaleString('en-IN')} ${t('invOnHandWord')}`}
        actions={
          canEdit
            ? [
                {
                  icon: 'pencil',
                  label: t('invSaveItem'),
                  onPress: () => go('CreateSku', {editCode: sku.code}),
                },
              ]
            : undefined
        }
    />
  );

  return (
    <Screen bodyBottom={space.x6} header={headerNode}>
      <Stack gap="x3">
        {/*
          The count card's available column carries the quantity state colour,
          because a fully-reserved item and a free one must not read alike;
          reserved is amber for the same reason.
        */}
        <CountCard
          columns={[
            {
              label: t('invAvailableLabel'),
              value: totals?.available ?? 0,
              tone: (totals?.available ?? 0) > 0 ? 'ok' : 'bad',
            },
            {
              label: t('invReservedLabel'),
              value: totals?.reserved ?? 0,
              tone: (totals?.reserved ?? 0) > 0 ? 'warn' : 'primary',
            },
            {label: t('invIncomingLabel'), value: totals?.incoming ?? 0},
          ]}
        />

        {/*
          The item's linked racks: the catalog link a sheet line must match
          before it can be added (or a one-time override must cover it).
        */}
        <View style={styles.group}>
          <SectionHeader
            row
            title={t('invRacks')}
            meta={String(linked.length)}
            accessory={
              canEdit ? (
                <Pressable
                  onPress={startEditRacks}
                  hitSlop={4}
                  accessibilityRole="button">
                  <T v="caption" color="primary">
                    {t('invEditRacks')}
                  </T>
                </Pressable>
              ) : undefined
            }
          />
          {editingRacks ? (
            <Card gapless>
              <Stack gap="x3">
                <RackMultiSelect
                  racks={app.racks}
                  selected={rackSel}
                  onToggle={id =>
                    setRackSel(prev =>
                      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
                    )
                  }
                />
                {rackSel.length === 0 ? (
                  <T v="caption" color="secondary">
                    {t('invRacksRequired')}
                  </T>
                ) : null}
                {rackError ? <Banner tone="bad" text={rackError} /> : null}
                <PrimaryButton
                  label={t('invSaveItem')}
                  onPress={saveRacks}
                  disabled={rackSel.length === 0}
                />
              </Stack>
            </Card>
          ) : linked.length === 0 ? (
            <Card gapless>
              <View style={styles.bare}>
                <EmptyState icon="link" title={t('invNoLinkedRacks')} />
              </View>
            </Card>
          ) : (
            <View style={styles.stack}>
              {linked.map(r => (
                <View key={r.id} style={styles.linkedRow}>
                  <RackTag code={r.code} level={r.fillLevel} />
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.group}>
          <SectionHeader row title={t('invOnRacks')} meta={String(holders.length)} />
          {holders.length === 0 ? (
            <Card gapless>
              <View style={styles.bare}>
                <EmptyState icon="warehouse" title={t('invNoRacksTitle')} body={t('invNoRacksBody')} />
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
          <SectionHeader row title={t('invHistory')} />
          {moves.length === 0 ? (
            <Card gapless>
                <T v="body" color="secondary">
                  {t('invHistoryEmpty')}
                </T>
            </Card>
          ) : (
            <View style={styles.stack}>
              {moves.map(m => (
                <MoveRowCard
                  key={m.id}
                  title={m.rack || m.name}
                  caption={t('invActorTimeFmt', {actor: m.actor, time: m.time})}
                  direction={moveTypeLabel(m.type)}
                  tone={m.type === 'out' ? 'out' : m.type === 'adjust' ? 'warn' : 'in'}
                  qty={moveQtyLabel(m)}
                  onPress={() => go('MoveDetail', {id: m.id})}
                />
              ))}
            </View>
          )}
        </View>
      </Stack>
    </Screen>
  );
};

const makeStyles = () => ({
  group: {gap: layout.cardGap},
  stack: {gap: layout.cardGap},
  linkedRow: {alignItems: 'flex-start' as const},
  /** An empty reason inside a card keeps the frame's own 40/20 padding. */
  bare: {minHeight: 120},
});
