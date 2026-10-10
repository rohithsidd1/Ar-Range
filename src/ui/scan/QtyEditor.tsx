import React from 'react';
import {View} from 'react-native';

import type {CountMode} from '../../store/persist';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon} from '../Icon';
import {Segmented, Stack, Stepper} from '../primitives';
import {T} from '../T';
import {tapLight} from '../../platform';
import {useStrings} from '../../i18n/useStrings';

/**
 * The quantity block every stock line editor draws.
 *
 * `20 — Line editor` (`design/renders/step8/20-line-editor.png`): the Boxes /
 * Units two-up, then the label over a 48 stepper, then the math line —
 * `5 × 10` in secondary on the left, `50 units` right-aligned with the total
 * in `amount`. The stepper's unit word is the mode's own (`boxes`, `units`),
 * which is the only place the mode is spelled out below the two-up.
 *
 * FREEDOM AT THE NUMBER. Both counts belong to the user, either way round:
 *
 *  - The stepper's value is a numeric FIELD. Tap it, the keypad comes up with
 *    the value selected, type the whole number, done. `−`/`+` are untouched and
 *    the two agree — a step rewrites what is typed.
 *  - The `Boxes`/`Units` two-up is a lens on the same two values, not a mode
 *    that discards one of them: switch lenses and both numbers are still there.
 *  - The quick keys are the numbers a warehouse actually counts in, because
 *    tapping `120` on a noisy floor beats keying `1` `2` `0`. They are the
 *    `Segmented` pills, equal width, and the one that matches the current value
 *    is the selected one — so they read as "the value", not as a mode.
 *  - The math line always states what the number costs in units, in both
 *    lenses: `5 boxes × 10` in the box lens, `50 units` in the unit one. A
 *    typed figure is never a guess about what will be added.
 *
 * `max` is the Stock Out cap. The ceiling is in UNITS, so it is expressed in
 * units in both lenses — 380 units is 38 boxes of 10, never 380 boxes — and a
 * figure past it is called out under the line instead of being silently
 * refused by the caller's write.
 *
 * `pack` is the catalog's units-per-box. The frames draw it in the math line
 * and give it no editor, so it arrives resolved rather than being edited here.
 */
export const QtyEditor: React.FC<{
  mode: CountMode;
  onMode: (mode: CountMode) => void;
  qty: number;
  onQty: (n: number) => void;
  /** Units in one box, from the catalog — and the user's to change. */
  pack: number;
  onPack: (n: number) => void;
  boxes: number;
  onBoxes: (n: number) => void;
  /** Hard ceiling in units — the rack's available on Stock Out. */
  max?: number;
}> = ({mode, onMode, qty, onQty, pack, onPack, boxes, onBoxes, max}) => {
  const {color} = useTheme();
  const tr = useStrings();
  const isBox = mode === 'box';
  const perBox = pack >= 1 ? pack : 1;
  const total = isBox ? boxes * perBox : qty;
  /** The ceiling in the unit being entered: units as-is, boxes divided down. */
  const cap = isBox ? (max != null ? Math.floor(max / perBox) : null) : (max ?? null);
  const current = isBox ? boxes : qty;
  const over = cap != null && current > cap;
  /**
   * A rack can hold less than one box — three units left of boxes of ten. The
   * box lens then has no legal figure at all, so its keys are floored at the
   * one box the stepper must show and `over` does the talking: the note says
   * what the rack holds, and the way out is the other lens.
   */
  const stepMax = cap == null ? 999999 : Math.max(1, cap);
  /**
   * Quick keys: the ceiling first when there is one — "all of it" is the
   * common case on the way out — then the round counts. Never below 1, never
   * past the ceiling, never a duplicate, and the ceiling only while its label
   * still fits a third of a 320 screen. Six is the most that row can hold.
   */
  const quick = [
    ...(cap != null && cap >= 1 && cap < 1000 ? [cap] : []),
    ...[1, 2, 5, 10, 25, 50],
  ]
    .filter((n, i, all) => all.indexOf(n) === i && n >= 1 && n <= (cap ?? Infinity))
    .slice(0, 6);
  const set = (n: number) => {
    const next = Math.max(1, Math.min(n, cap ?? n));
    if (isBox) onBoxes(next);
    else onQty(next);
    tapLight();
  };

  return (
    <Stack gap="x4">
      <Segmented
        variant="pills"
        options={[
           {label: tr('boxesWord'), value: 'box'},
           {label: tr('units'), value: 'unit'},
        ]}
        value={mode}
        onChange={v => {
          onMode(v as CountMode);
          tapLight();
        }}
      />
      <View style={styles.block}>
        <T v="caption" color="secondary">
           {tr(isBox ? 'boxesWord' : 'units')}
        </T>
        <Stepper
          editable
          value={current}
          onChange={isBox ? onBoxes : onQty}
          min={1}
          max={stepMax}
           unit={tr(isBox && boxes === 1 ? 'boxOne' : isBox ? 'boxesWord' : 'units')}
        />
        {quick.length > 1 ? (
          <Segmented
            variant="pills"
            options={quick.map(n => ({
              label: n.toLocaleString('en-IN'),
              value: String(n),
            }))}
            value={String(current)}
            onChange={v => set(Number(v))}
          />
        ) : null}
      </View>
      {/*
        THE OTHER HALF OF A BOX COUNT. A counted line is only as true as the
        pack it was counted against, and the catalog's pack is a default, not a
        fact about this pallet — so in the box lens the units in a box are as
        editable as the number of boxes, and typed the same way. The product
        below is the only place the two meet, so nothing here can be wrong
        without the total saying so.
      */}
      {isBox ? (
        <View style={styles.block}>
          <T v="caption" color="secondary">
             {tr('unitsPerBox')}
          </T>
          <Stepper
            editable
            value={perBox}
            onChange={onPack}
            min={1}
            max={999999}
             unit={tr('units')}
          />
        </View>
      ) : null}
      {/*
        The consequence, in units, always. Past the ceiling the line says what
        the ceiling is — the same fact `21 — Capped` puts in a card, said before
        the write is refused rather than after.
      */}
      <View style={styles.mathLine}>
        <T v="caption" color={over ? 'warn' : 'secondary'}>
          {over
             ? tr('maxHereFmt', {max})
            : isBox
              ? `${boxes.toLocaleString('en-IN')} × ${perBox}`
               : `${qty.toLocaleString('en-IN')} ${tr('units')}`}
        </T>
        <View style={styles.total}>
          <T v="amount" numeric>
            {total.toLocaleString('en-IN')}
          </T>
          <T v="caption" color="secondary">
             {tr('units')}
          </T>
        </View>
      </View>
      {over ? (
        <View style={styles.note}>
          <Icon name="alert-triangle" size={16} color={color.statusText.amber} />
          <T v="caption" color="warn" numberOfLines={2}>
            {isBox
               ? tr('rackHoldsCountFmt', {count: boxes * perBox, max})
               : tr('rackHoldsFmt', {max})}
          </T>
        </View>
      ) : null}
    </Stack>
  );
};

const styles = {
  /** Label over stepper: 18 label, 4 gap, 48 keys. */
  block: {gap: space.x2},
  /** `5 boxes × 10` … `50 units`. */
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
  /** The over-cap line: a 16 glyph and its sentence. */
  note: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
};
