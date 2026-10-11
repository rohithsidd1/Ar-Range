import React from 'react';
import {View} from 'react-native';

import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import type {Sheet, SheetLine} from '../../store/types';
import {
  Card,
  Pill,
  PillRow,
  PrimaryButton,
  Progress,
  RackTag,
} from '../../ui/primitives';
import {T} from '../../ui/T';
import {useStrings} from '../../i18n/useStrings';
import {statusTone, statusWord} from '../home/data';

/**
 * MY WORK IN THE 800 × 360 LANDSCAPE ARRANGEMENT.
 *
 * `29 — My work, landscape` is not the phone screen in a narrower column — it
 * is a denser drawing of the same data, and every card in it loses a row.
 * Measured off the frame:
 *
 *   sheet card    210 tall on the phone frame becomes 78: the direction tag,
 *                 the sheet number and `2 of 6` share ONE 24-high row over a
 *                 4-high progress bar, 20 of padding and 8 between. The
 *                 `6 lines, 358 units` line, the clock and the
 *                 `Report a problem` button are not drawn.
 *   up-next card  no `Up next` kicker and no `Go to rack` caption: the rack
 *                 pill and its gauge, then the one line — photo, name,
 *                 `Put 24 units`.
 *   later rows    70 tall, one row: a staff-size 28 rack pill, the name, then
 *                 `96 units` or the PROBLEM tag. No photo, no pack line, and
 *                 the 52-high picker pill is not used at this width.
 *   the CTA       at the bottom of the RIGHT column, not in a bottom bar: a
 *                 60-high pill would take a sixth of a 360-high screen.
 *
 * Nothing else changes — the same sheet, the same lines in the same order, the
 * same `PickerLine` target, the same `tr` copy and the same PROBLEM behaviour.
 */

export type WideRow = {
  line: SheetLine;
  /** Fill level of the rack this line sits on. */
  level: 0 | 1 | 2 | 3 | 4;
  /** The localised Empty/Low/Half/High/Full word. */
  word: string;
  unitsWord: string;
  units: number;
  waiting: boolean;
  /** A backlogged line: shown with the TO DESK tag, never pressed. */
  toDesk: boolean;
  onPress: () => void;
};

export const WideSheetCard: React.FC<{
  sheet: Sheet;
  number: string;
  /** `2 of 6`, already formatted by the screen. */
  done: string;
  progress: number;
}> = ({sheet, number, done, progress}) => {
  const styles = useThemedStyles(makeStyles);
  const tr = useStrings();
  const status = statusWord(sheet.status, tr);
  return (
    <Card scale="picker" gapless>
      <View style={styles.sheetRow}>
        <PillRow
          items={[
            {
              text: sheet.type === 'in' ? tr('pickerTagIn') : tr('pickerTagOut'),
              tone: sheet.type === 'in' ? 'in' : 'out',
            },
            {text: status, tone: statusTone(sheet.status)},
          ]}
        />
        <T v="h2" scale="picker" numberOfLines={1}>
          {number}
        </T>
        <View style={styles.grow} />
        <T v="bodyStrong" scale="picker" numberOfLines={1}>
          {done}
        </T>
      </View>
      <Progress value={progress} />
    </Card>
  );
};

/** One `Later` row: a staff-size rack pill, the name, units or PROBLEM. */
export const WideLineRow: React.FC<{row: WideRow}> = ({row}) => {
  const styles = useThemedStyles(makeStyles);
  const tr = useStrings();
  if (row.toDesk) {
    return (
      <Card scale="picker" gapless>
        <View style={styles.laterRow}>
          <View style={styles.tagSlot}>
            <Pill text={tr('pickerTagToDesk')} tone="warn" />
          </View>
          <T v="body" scale="picker" numberOfLines={1}>
            {row.line.skuName}
          </T>
          <View style={styles.units}>
            <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
              {tr('bringToDesk')}
            </T>
          </View>
        </View>
      </Card>
    );
  }
  return (
    <Card scale="picker" gapless onPress={row.onPress}>
      <View style={styles.laterRow}>
        <RackTag code={row.line.rackCode} level={row.level} word={row.word} />
        <T v="body" scale="picker" numberOfLines={1}>
          {row.line.skuName}
        </T>
        {/* In a slot, or the pill's `alignSelf: 'flex-start'` pins it to the top of
            this row while the rack pill and the name beside it are centred. */}
        {row.waiting ? (
          <View style={styles.tagSlot}>
            <Pill text={tr('pickerTagProblem')} tone="bad" />
          </View>
        ) : (
          <View style={styles.units}>
            <T v="h3" scale="picker" numeric numberOfLines={1}>
              {String(row.units)}
            </T>
            <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
              {row.unitsWord}
            </T>
          </View>
        )}
      </View>
    </Card>
  );
};

/** The right column's call to action, in place of a bottom bar. */
export const WideCta: React.FC<{label: string; onPress: () => void}> = ({
  label,
  onPress,
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.cta}>
      <PrimaryButton label={label} onPress={onPress} picker />
    </View>
  );
};

const makeStyles = (_color: Colors) => ({
  sheetRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    paddingBottom: space.x2,
  },
  grow: {flex: 1, minWidth: 0},
  /**
   * The tag slot: a COLUMN, so a pill's `alignSelf: 'flex-start'` means "content
   * width" rather than "top", and `justifyContent` puts it on the row's centre
   * line. Every row here is `flexDirection: 'row'`, where that alignSelf would
   * otherwise pin the tag to the top while the text beside it was centred.
   */
  tagSlot: {
    flexDirection: 'column' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  laterRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  units: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 2},
  cta: {paddingTop: space.x2},
});
