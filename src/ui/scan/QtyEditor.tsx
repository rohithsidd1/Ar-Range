import React from 'react';
import {View} from 'react-native';

import type {CountMode} from '../../store/persist';
import {space} from '../../theme/tokens';
import {Segmented, Stack, Stepper} from '../primitives';
import {T} from '../T';
import {tapLight} from '../../platform';

/**
 * The quantity block every stock line editor draws.
 *
 * `20 — Line editor` (`design/renders/step8/20-line-editor.png`): the Boxes /
 * Units two-up, then the label over a 48 stepper, then the math line —
 * `5 × 10` in secondary on the left, `50 units` right-aligned with the total
 * in `amount`. The stepper's unit word is the mode's own (`boxes`, `units`),
 * which is the only place the mode is spelled out below the two-up.
 *
 * `max` is the Stock Out cap: the stepper cannot go past what the rack
 * actually holds, and the math line says so rather than letting the sheet
 * carry a line it can never fill.
 *
 * `pack` is the catalog's units-per-box. The frames draw it in the math line
 * and give it no editor, so it arrives resolved rather than being edited here.
 */
export const QtyEditor: React.FC<{
  mode: CountMode;
  onMode: (mode: CountMode) => void;
  qty: number;
  onQty: (n: number) => void;
  /** Units in one box, from the catalog. */
  pack: number;
  boxes: number;
  onBoxes: (n: number) => void;
  /** Hard ceiling in units — the rack's available on Stock Out. */
  max?: number;
}> = ({mode, onMode, qty, onQty, pack, boxes, onBoxes, max}) => {
  const isBox = mode === 'box';
  const perBox = pack >= 1 ? pack : 1;
  const total = isBox ? boxes * perBox : qty;
  const boxCap = isBox && max != null ? Math.floor(max / perBox) : null;

  return (
    <Stack gap="x4">
      <Segmented
        variant="pills"
        options={[
          {label: 'Boxes', value: 'box'},
          {label: 'Units', value: 'unit'},
        ]}
        value={mode}
        onChange={v => {
          onMode(v as CountMode);
          tapLight();
        }}
      />
      <View style={styles.block}>
        <T v="caption" color="secondary">
          {isBox ? 'Boxes' : 'Units'}
        </T>
        {isBox ? (
          <Stepper
            value={boxes}
            onChange={onBoxes}
            min={1}
            max={boxCap ?? 999999}
            unit={boxes === 1 ? 'box' : 'boxes'}
          />
        ) : (
          <Stepper
            value={qty}
            onChange={onQty}
            min={1}
            max={max ?? 999999}
            unit="units"
          />
        )}
      </View>
      <View style={styles.mathLine}>
        <T v="caption" color="secondary">
          {isBox ? `${boxes} × ${perBox}` : `${qty} ${qty === 1 ? 'unit' : 'units'}`}
        </T>
        <View style={styles.total}>
          <T v="amount" numeric>
            {total.toLocaleString('en-IN')}
          </T>
          <T v="caption" color="secondary">
            units
          </T>
        </View>
      </View>
    </Stack>
  );
};

const styles = {
  /** Label over stepper: 18 label, 4 gap, 48 keys. */
  block: {gap: space.x2},
  /** `5 × 10` … `50 units`. */
  mathLine: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
  },
  total: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    justifyContent: 'flex-end' as const,
    gap: space.x2,
  },
};
