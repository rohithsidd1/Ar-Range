import React from 'react';
import {View} from 'react-native';

import type {CountMode} from '../../store/persist';
import type {Sku} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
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
import {useStrings} from '../../i18n/useStrings';

/**
 * Stock Out line editor — `21 — Line editor` and `21 — Capped`
 * (`design/renders/step8/`).
 *
 * A BottomSheet over the finder, exactly like Stock In's, but with one row
 * the inward editor does not have: the chosen rack's tag, fill gauge and the
 * green `N available` it can still give. That number is the cap — the stepper
 * cannot go past it and the CTA cannot fire on it.
 *
 * Freedom is the same as Stock In's, ceiling and all: the count can be typed,
 * and in the `Boxes` lens both the number of boxes and the units in a box are
 * editable. A pack entered here raises what one box costs, so the box ceiling
 * falls with it — the rack still holds `N available` units either way, which is
 * what the header row keeps saying.
 *
 * `21 — Capped` is the same sheet at the cap: the info card turns amber and
 * reads `Max 380 here · Pick another rack`, so the way out is named rather
 * than left to be discovered by a refused write.
 */
export const OutLineEditor = ({
  sku,
  mode,
  onMode,
  units,
  boxes,
  pack,
  onPack,
  rackCode,
  rackLevel,
  rackWord,
  available,
  editorBusy,
  onQty,
  onBoxes,
  onAdd,
  onDiscard,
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
  rackLevel: 0 | 1 | 2 | 3 | 4;
  rackWord: string;
  /** Units this rack can still give — the hard cap. */
  available: number;
  editorBusy: boolean;
  onQty: (n: number) => void;
  onBoxes: (n: number) => void;
  onAdd: () => void;
  onDiscard: () => void;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  const perBox = pack >= 1 ? pack : 1;
  const total = mode === 'box' ? boxes * perBox : units;
  const atCap = total >= available;
  const ready = total >= 1 && total <= available;

  return (
    <BottomSheet title={sku.name} onClose={onDiscard} detents={['content', 'full']}>
      <Stack gap="x4">
        <View style={styles.rackRow}>
          <RackTag code={rackCode} />
          <FillBar level={rackLevel} showWord wordOverride={rackWord} />
          <View style={styles.spacer} />
          <View style={styles.value}>
            <T v="amount" color="ok" numeric>
              {available.toLocaleString('en-IN')}
            </T>
            <T v="caption" color="ok">
               {t('invAvailableWord')}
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
          max={available}
        />

        <Card>
          <View style={styles.infoRow}>
            <View
              style={[
                styles.disc,
                {
                  backgroundColor: atCap
                    ? color.tint.amber
                    : color.tint.blue,
                },
              ]}>
              <Icon
                name={atCap ? 'alert-triangle' : 'lock'}
                size={20}
                color={
                  atCap ? color.statusIcon.amber : color.statusText.blue
                }
              />
            </View>
            <View style={styles.text}>
               <T v="h2" numberOfLines={2}>
                 {atCap ? t('stockMaxHereFmt', {n: available.toLocaleString('en-IN')}) : t('stockReservedNow')}
              </T>
               <T v="caption" color="secondary" numberOfLines={2}>
                {atCap
                   ? t('stockPickAnother')
                   : `${total.toLocaleString('en-IN')} ${t('units')}`}
              </T>
            </View>
          </View>
        </Card>

        <PrimaryButton
           label={t('stockReserveFmt', {units: total.toLocaleString('en-IN')})}
          icon="lock"
          onPress={onAdd}
          busy={editorBusy}
          disabled={!ready}
        />
      </Stack>
    </BottomSheet>
  );
};

const styles = {
  rackRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
  },
  infoRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  text: {flex: 1, minWidth: 0},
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
