import React from 'react';
import {ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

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
import {useLayout} from '../../ui/responsive';
import {QtyEditor} from '../../ui/scan/QtyEditor';
import {tapLight} from '../../platform';
import {RackChips} from './StockPieces';
import {stockStrings as s} from './strings';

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
  rackCode,
  racks,
  existingQty,
  editorBusy,
  onQty,
  onBoxes,
  onRackCode,
  onAdd,
  onDiscard,
}: {
  sku: Sku;
  mode: CountMode;
  onMode: (m: CountMode) => void;
  units: number;
  boxes: number;
  pack: number;
  rackCode: string;
  racks: RackChoice[];
  existingQty: number;
  editorBusy: boolean;
  onQty: (n: number) => void;
  onBoxes: (n: number) => void;
  onRackCode: (code: string) => void;
  onAdd: () => void;
  onDiscard: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const perBox = pack >= 1 ? pack : 1;
  const total = mode === 'box' ? boxes * perBox : units;
  const chosen = racks.find(r => r.code === rackCode);
  const ready = !!chosen && total >= 1;

  return (
    <BottomSheet title={sku.name} onClose={onDiscard}>
      <ScrollView
        style={sheetScroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: Math.max(insets.bottom, space.x4),
        }}>
        <Stack gap="x4">
          {existingQty > 0 ? <MergedCard total={existingQty + total} /> : null}

          <View style={styles.row}>
            <SkuPhoto sku={sku} size={48} />
            <View style={styles.text}>
              <T v="h2" numberOfLines={2}>
                {sku.name}
              </T>
              <T v="caption" color="secondary" numberOfLines={1}>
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
            boxes={boxes}
            onBoxes={onBoxes}
          />

          <Stack gap="x2">
            <T v="caption" color="secondary">
              {s.rack}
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
                {s.noRacks}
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
                    {s.units}
                  </T>
                </View>
              </View>
            </Card>
          ) : null}

          <PrimaryButton
            label={
              existingQty > 0
                ? s.updateTo(existingQty + total)
                : s.addLine(total, chosen?.code ?? '')
            }
            onPress={onAdd}
            busy={editorBusy}
            disabled={!ready}
          />
        </Stack>
      </ScrollView>
    </BottomSheet>
  );
};

/** `20 — Merged line` — the running total, over a blue disc. */
const MergedCard = ({total}: {total: number}) => {
  const {color} = useTheme();
  return (
    <Card>
      <View style={styles.row}>
        <View style={[styles.disc, {backgroundColor: color.tint.blue}]}>
          <Icon name="boxes" size={20} color={color.statusText.blue} />
        </View>
        <View style={styles.text}>
          <T v="h2" numberOfLines={1}>
            {s.mergedTitle}
          </T>
          <T v="caption" color="secondary" numberOfLines={1}>
            {s.mergedNow(total)}
          </T>
        </View>
      </View>
    </Card>
  );
};

const sheetScroll = {maxHeight: 640};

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
