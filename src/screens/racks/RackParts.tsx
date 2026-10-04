import React from 'react';
import {Pressable, View} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {slots, space, type PillTone, type TextTone} from '../../theme/tokens';
import {pressedStyle, rippleFor} from '../../platform';
import {Icon} from '../../ui/Icon';
import {Card, PhotoFrame, Pill} from '../../ui/primitives';
import {T} from '../../ui/T';
import {ValueUnit} from './RackCards';
import {racksStrings as s} from './strings';

export type RackLine = {
  code: string;
  name: string;
  barcode: string;
  onHand: number;
  available: number;
  reserved: number;
  incoming: number;
};

/**
 * The available count of one contents line, in the quantity state colour:
 * red at nothing, amber under a quarter of what is on hand, green otherwise.
 * The word `available` always travels with the number, so the colour is never
 * the only signal.
 */
export const availableTone = (line: RackLine): TextTone =>
  line.available <= 0 ? 'bad' : line.available * 4 < line.onHand ? 'warn' : 'ok';

/**
 * The contents card of `9 — Rack detail`: the 48 photo frame, the item name
 * over its barcode, the reserved and incoming tags, then the available count
 * with the chevron on the right of the block.
 *
 * Round 3 #12: one row — the count trails the title line instead of sitting
 * on a row of its own (which stacked ~280 px cards). `onPressCount` is the
 * adjust entry point the frame's pencil stands for — pressing the count
 * opens `28 — Adjust stock` for that line.
 */
export const RackContentsCard = ({
  line,
  onPress,
  onPressCount,
}: {
  line: RackLine;
  onPress: () => void;
  onPressCount?: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tone = availableTone(line);
  return (
    <Card gapless onPress={onPress} chevron={false}>
      <View style={styles.row}>
        <PhotoFrame size={48} icon="package" />
        <View style={styles.main}>
          <View style={styles.titleLine}>
            <T v="h3" numberOfLines={2} style={styles.title}>
              {line.name}
            </T>
            <Pressable
              onPress={onPressCount}
              disabled={!onPressCount}
              hitSlop={8}
              accessibilityRole={onPressCount ? 'button' : undefined}
              accessibilityLabel={onPressCount ? s.newCount : undefined}
              android_ripple={rippleFor('pill', color.divider)}
              style={state => [pressedStyle('pill')(state)]}>
              <ValueUnit
                value={line.available.toLocaleString('en-IN')}
                unit={s.available}
                tone={tone}
              />
            </Pressable>
          </View>
          <View style={styles.barcodeRow}>
            <T v="caption" color="secondary" numberOfLines={1}>
              {line.barcode}
            </T>
          </View>
          <View style={styles.tagRow}>
            {line.reserved > 0 ? <Pill text={s.reserved} tone="warn" /> : null}
            {line.incoming > 0 ? <Pill text={s.incoming} tone="in" /> : null}
          </View>
        </View>
        <Icon name="chevron-right" size={20} color={color.n600} />
      </View>
    </Card>
  );
};

/**
 * The movement card of `9 — Rack detail`: the signed quantity and the item on
 * one line, the actor and the time under it, and the direction tag with the
 * chevron on the right. `adjust` movements carry ADJ in grey, because an
 * adjustment is neither direction of travel.
 */
export const RackMoveCard = ({
  title,
  caption,
  direction,
  tone,
  qty,
  onPress,
}: {
  title: string;
  caption: string;
  direction: string;
  tone: PillTone;
  /** Signed quantity (`+50` / `−50`) for the trailing numeral. */
  qty?: string;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card gapless onPress={onPress} chevron={false}>
      <View style={styles.row}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={2}>
            {title}
          </T>
          <View style={styles.captionRow}>
            <T v="caption" color="secondary" numberOfLines={1}>
              {caption}
            </T>
          </View>
          <View style={styles.tagRow}>
            <Pill text={direction} tone={tone} />
          </View>
        </View>
        <View style={styles.trail}>
          {qty ? (
            <T v="amount" numeric numberOfLines={1}>
              {qty}
            </T>
          ) : null}
          <Icon name="chevron-right" size={20} color={color.n600} />
        </View>
      </View>
    </Card>
  );
};

const makeStyles = (_color: Colors) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    minWidth: 0,
  },
  main: {flex: 1, minWidth: 0},
  /** Name and count share the title line (round 3 #12). */
  titleLine: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: space.x2},
  title: {flex: 1, minWidth: 0},
  barcodeRow: {height: slots.statLabel, justifyContent: 'center' as const},
  captionRow: {height: slots.statLabel, justifyContent: 'center' as const},
  tagRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: space.x2,
    minHeight: slots.tagRow,
    marginTop: slots.tagGapAbove,
  },
  trail: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    gap: space.x2,
  },
});
