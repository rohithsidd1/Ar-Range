import React from 'react';
import {View} from 'react-native';

import type {CountMode} from '../../store/persist';
import type {Sku} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {Icon} from '../../ui/Icon';
import {T} from '../../ui/T';
import {
  BottomSheet,
  Card,
  FillBar,
  PrimaryButton,
  RackTag,
  Stack,
} from '../../ui/primitives';
import {QtyEditor} from '../../ui/scan/QtyEditor';
import {tapLight} from '../../platform';
import {RackChips} from './StockPieces';
import {useStrings} from '../../i18n/useStrings';
import {BottomSheetAction} from '../../ui/primitives';

/** A rack the editor offers, with the numbers its card needs. */
export type RackChoice = {
  code: string;
  level: 0 | 1 | 2 | 3 | 4;
  word: string;
  onHand: number;
};

/**
 * Stock In line editor — `20 — Line editor` and `20 — Merged line`
 * (`design/renders/step8/`).
 *
 * A BottomSheet: the item name as the title with the sunken close disc, the
 * item's photo and barcode, the Boxes/Units two-up with its stepper and math
 * line, the rack chips, the chosen rack's fill card, then the CTA.
 *
 * In the `Boxes` lens the sheet edits BOTH numbers the count is made of — how
 * many boxes, and how many units are in one — because a counted line is only as
 * true as the pack it was counted against, and the catalog's pack is a
 * default, not a fact about this pallet. The product drives the CTA label, so
 * what gets written is what the sheet said.
 *
 * `20 — Merged line` puts one card above the item row — a blue disc, `Merged`
 * and the running total — and the CTA becomes `Update to N`, because that
 * scan merged into a line that already existed. The running total is the
 * store's line plus what this editor holds, never a second count.
 */
export const InLineEditor = ({
  sku,
  mode,
  onMode,
  units,
  boxes,
  pack,
  onPack,
  rackCode,
  racks,
  requested,
  requestable,
  onRequestRack,
  existingQty,
  editorBusy,
  onQty,
  onBoxes,
  onRackCode,
  onAdd,
  onDiscard,
  parcel,
}: {
  sku: Sku;
  mode: CountMode;
  onMode: (m: CountMode) => void;
  units: number;
  boxes: number;
  /** Units in one box — the user's to change while the sheet is up. */
  pack: number;
  onPack: (n: number) => void;
  rackCode: string;
  racks: RackChoice[];
  /** A rack request for this item is already waiting on a manager. */
  requested: boolean;
  /** The caller holds `request_rack` — a picker never sees the door. */
  requestable: boolean;
  onRequestRack: () => void;
  existingQty: number;
  editorBusy: boolean;
  onQty: (n: number) => void;
  onBoxes: (n: number) => void;
  onRackCode: (code: string) => void;
  onAdd: () => void;
  onDiscard: () => void;
  /** Open mixed parcel — the CTA joins this parcel at this progress. */
  parcel?: {id: string; scanned: number; expected: number} | null;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  const perBox = pack >= 1 ? pack : 1;
  const total = mode === 'box' ? boxes * perBox : units;
  const chosen = racks.find(r => r.code === rackCode);
  const ready = !!chosen && total >= 1;

  return (
    <BottomSheet title={sku.name} onClose={onDiscard} detents={['content', 'full']}>
      <Stack gap="x4">
        {parcel ? (
          <Card>
            <View style={styles.row}>
              <View style={[styles.disc, {backgroundColor: color.tint.amber}]}>
                <Icon name="package" size={20} color={color.statusText.amber} />
              </View>
              <View style={styles.text}>
                <T v="h2" numberOfLines={1}>
                  {parcel.id}
                </T>
                <T v="caption" color="secondary" numberOfLines={1}>
                  {t('parcelInParcelFmt', {id: parcel.id, s: parcel.scanned, e: parcel.expected})}
                </T>
              </View>
            </View>
          </Card>
        ) : null}
        {existingQty > 0 ? <MergedCard total={existingQty + total} /> : null}

        <View style={styles.row}>
          <SkuPhoto sku={sku} size={48} />
          <View style={styles.text}>
            <T v="h2" numberOfLines={2}>
              {sku.name}
            </T>
           <T v="caption" color="secondary" numberOfLines={2}>
              {sku.barcode}
            </T>
          </View>
        </View>

        <QtyEditor
          mode={mode}
          onMode={onMode}
          qty={units}
          onQty={onQty}
          pack={pack}
          onPack={onPack}
          boxes={boxes}
          onBoxes={onBoxes}
        />

        <Stack gap="x2">
          <T v="caption" color="secondary">
             {t('stockRack')}
          </T>
          <RackChips
            codes={racks.map(r => r.code)}
            selected={rackCode}
            onPick={code => {
              onRackCode(code);
              tapLight();
            }}
          />
          {racks.length === 0 ? (
            <T v="body" color="secondary">
               {t('stockNoRacks')}
            </T>
          ) : null}
          {requestable && !requested ? (
            <BottomSheetAction
              label={t('stockRackFullRequest')}
              onPress={onRequestRack}
            />
          ) : null}
          {requested ? (
            <T v="body" color="secondary">
               {t('rackRequestWaiting')}
            </T>
          ) : null}
        </Stack>

        {chosen ? (
          <Card>
            <View style={styles.cardRow}>
              <RackTag code={chosen.code} />
              <FillBar
                level={chosen.level}
                showWord
                wordOverride={chosen.word}
              />
              <View style={styles.spacer} />
              <View style={styles.value}>
                <T v="amount" color="ok" numeric>
                  {chosen.onHand.toLocaleString('en-IN')}
                </T>
                <T v="caption" color="ok">
                   {t('units')}
                </T>
              </View>
            </View>
          </Card>
        ) : null}

        <PrimaryButton
          label={
            existingQty > 0
               ? t('stockUpdateToFmt', {units: (existingQty + total).toLocaleString('en-IN')})
               : t('stockAddLineFmt', {units: total.toLocaleString('en-IN'), rack: chosen?.code ?? ''})
          }
          onPress={onAdd}
          busy={editorBusy}
          disabled={!ready}
        />
      </Stack>
    </BottomSheet>
  );
};

/** `20 — Merged line` — the running total, over a blue disc. */
const MergedCard = ({total}: {total: number}) => {
  const t = useStrings();
  const {color} = useTheme();
  return (
    <Card>
      <View style={styles.row}>
        <View style={[styles.disc, {backgroundColor: color.tint.blue}]}>
          <Icon name="boxes" size={20} color={color.statusText.blue} />
        </View>
        <View style={styles.text}>
           <T v="h2" numberOfLines={2}>
             {t('stockMergedTitle')}
          </T>
           <T v="caption" color="secondary" numberOfLines={2}>
             {t('stockMergedNowFmt', {n: total.toLocaleString('en-IN')})}
          </T>
        </View>
      </View>
    </Card>
  );
};


const styles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  text: {flex: 1, minWidth: 0},
  cardRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
  },
  spacer: {flex: 1, minWidth: 0},
  value: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: space.x2,
  },
  disc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};
