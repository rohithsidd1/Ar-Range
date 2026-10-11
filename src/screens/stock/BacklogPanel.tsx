import React, {useState} from 'react';
import {Pressable, View} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import type {Sku} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  BottomSheetAction,
  Card,
  PrimaryButton,
  RackTag,
  SectionHeader,
  Stack,
} from '../../ui/primitives';
import {T} from '../../ui/T';
import {tapLight} from '../../platform';
import {RackChips} from './StockPieces';

/**
 * FROM BACKLOG — the panel Stock In draws when it was opened from the
 * Backlog screen with selected desk items.
 *
 * One row per item: the name with desk remaining, the linked-rack control
 * (the item's catalog links plus this sheet's overrides, auto-selected when
 * there is exactly one — the same set `add_backlog_line` enforces), a units
 * stepper capped at remaining, and ADD LINE. `Rack full? Request another
 * rack` hands over to the sheet's rack-request flow with this sheet
 * pre-filled.
 */
export const BacklogAddPanel = ({
  sheetId,
  itemIds,
  onRequestRack,
}: {
  sheetId: string;
  itemIds: string[];
  onRequestRack: (sku: Sku) => void;
}) => {
  const t = useStrings();
  if (itemIds.length === 0) {
    return null;
  }
  return (
    <Stack gap="x3">
      <SectionHeader title={t('backlogFromTitle')} meta={`${itemIds.length}`} />
      {itemIds.map(id => (
        <BacklogRow
          key={id}
          sheetId={sheetId}
          itemId={id}
          onRequestRack={onRequestRack}
        />
      ))}
    </Stack>
  );
};

const BacklogRow = ({
  sheetId,
  itemId,
  onRequestRack,
}: {
  sheetId: string;
  itemId: string;
  onRequestRack: (sku: Sku) => void;
}) => {
  const t = useStrings();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const [rackCode, setRackCode] = useState('');
  const [qty, setQty] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const item = app.backlog.find(b => b.id === itemId);
  if (!item || item.status !== 'held') {
    return null;
  }
  const sku = app.skus.find(s => s.id === item.skuId);
  if (!sku) {
    return null;
  }

  const byId = new Map<string, (typeof app.racks)[number]>();
  app.racksFor(item.skuId).forEach(r => byId.set(r.id, r));
  (app.overridesFor(sheetId)[item.skuId] || []).forEach(r =>
    byId.set(r.id, r),
  );
  const choices = [...byId.values()].sort((a, b) =>
    a.code.localeCompare(b.code),
  );
  const effective = choices.some(c => c.code === rackCode)
    ? rackCode
    : choices.length === 1
      ? choices[0].code
      : '';
  const rack = app.racks.find(r => r.code === effective);
  const remaining = Math.max(0, item.remaining);
  const capped = Math.max(1, Math.min(remaining, qty ?? remaining));
  const ready = !!rack && remaining > 0 && !busy;
  const requested =
    app
      .pendingRackRequests()
      .some(
        r =>
          r.skuId === item.skuId &&
          (r.scope === 'permanent' || r.sheetId === sheetId),
      );
  const requestable = app.can('request_rack');
  const sheetNumber = app.sheetById(sheetId)?.number ?? '';

  const add = async () => {
    if (!rack || busy || remaining < 1) {
      return;
    }
    setBusy(true);
    setError('');
    const err = await app.addBacklogLine({
      sheet: sheetId,
      item: item.id,
      rack: rack.id,
      qtyUnits: capped,
    });
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    app.say(
      t('stockAddedFmt', {
        units: capped,
        name: item.skuName,
        rack: rack.code,
        number: sheetNumber,
      }),
    );
  };

  return (
    <Card gapless>
      <Stack gap="x3">
        <View style={styles.head}>
          <View style={styles.headMid}>
            <T v="h3" numberOfLines={2}>
              {item.skuName}
            </T>
            <T v="caption" color="secondary" numberOfLines={2}>
              {`${t('backlogRemainingFmt', {n: remaining})} · ${
                item.sourceSheetNumber
              }`}
            </T>
          </View>
          {rack ? <RackTag code={rack.code} /> : null}
        </View>
        <Stack gap="x2">
          <T v="caption" color="secondary">
            {t('stockRack')}
          </T>
          <RackChips
            codes={choices.map(r => r.code)}
            selected={effective}
            onPick={code => {
              setRackCode(code);
              tapLight();
            }}
          />
          {choices.length === 0 ? (
            <T v="body" color="secondary">
              {t('stockNoRacks')}
            </T>
          ) : null}
          {requestable && !requested ? (
            <BottomSheetAction
              label={t('stockRackFullRequest')}
              onPress={() => onRequestRack(sku)}
            />
          ) : null}
          {requested ? (
            <T v="body" color="secondary">
              {t('rackRequestWaiting')}
            </T>
          ) : null}
        </Stack>
        <View style={styles.qtyRow}>
          <Pressable
            onPress={() => {
              setQty(q => Math.max(1, (q ?? remaining) - 1));
              tapLight();
            }}
            accessibilityRole="button"
            accessibilityLabel="−"
            style={styles.step}>
            <T v="h2" align="center" numberOfLines={1}>
              −
            </T>
          </Pressable>
          <T v="h2" numeric numberOfLines={1}>
            {`${capped} ${t('units')}`}
          </T>
          <Pressable
            onPress={() => {
              setQty(q => Math.min(remaining, (q ?? remaining) + 1));
              tapLight();
            }}
            accessibilityRole="button"
            accessibilityLabel="+"
            style={styles.step}>
            <T v="h2" align="center" numberOfLines={1}>
              +
            </T>
          </Pressable>
        </View>
        {error ? (
          <T v="caption" color="bad" numberOfLines={3}>
            {error}
          </T>
        ) : null}
        <PrimaryButton
          label={t('backlogAddLine')}
          onPress={() => {
            void add();
          }}
          busy={busy}
          disabled={!ready}
        />
      </Stack>
    </Card>
  );
};

const makeStyles = (color: Colors) => ({
  head: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  headMid: {flex: 1, minWidth: 0, gap: 2},
  qtyRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  step: {
    minWidth: 48,
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 999,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
