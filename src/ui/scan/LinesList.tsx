import React from 'react';
import {Pressable, View} from 'react-native';

import type {SheetLine, Sku} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {radius, space} from '../../theme/tokens';
import {Card, Pill, RackTag, SectionHeader, Stack} from '../primitives';
import {Icon} from '../Icon';
import {SkuPhoto} from '../SkuPhoto';
import {SkuThumb} from './CatalogPicker';
import {T} from '../T';
import {pressedStyle, rippleFor} from '../../platform';
import {useStrings} from '../../i18n/useStrings';

/**
 * The lines list on the stock screens — `20 — Scanning`, `21 — Close draft`
 * (`design/renders/step8/`).
 *
 * One card per line, the anatomy those frames measure: a 48 photo frame, the
 * name over its barcode, then the rack pill; on the right the quantity with
 * its unit, and the chevron `Card` draws for a pressable. `21 — Close draft`
 * adds the amber `Reserved` tag beside the rack pill, so the tag is a prop
 * rather than a second layout.
 *
 * The heading is the `row` arrangement, because the frames draw it that way:
 * `Lines` at x 21 and `3 lines, 170 units` at x 287 of the same 20-high line,
 * title left and count right. Its right slot then carries the ONE control that
 * grows this list — the add — because a control under the list moves every time
 * a line is added, and the button you aimed at is no longer there.
 *
 * The heading is drawn even with no lines, so the add stays where it always is:
 * on a fresh sheet the heading and its button are the whole body, which says
 * "this is where lines go" better than an empty screen does.
 */
export const LinesList: React.FC<{
  lines: SheetLine[];
  /** `3 lines, 170 units` — the section meta the frames put right-aligned. */
  meta: string;
  title?: string;
  skuByCode?: (code: string) => Sku | undefined;
  /** `21 — Close draft` tags every outward line `Reserved`. */
  reserved?: boolean;
  onPressLine?: (line: SheetLine) => void;
  /**
   * Opens the catalog. Rendered as the heading's add button — present even with
   * no lines, so the way to add the first one is the same way as the fifth.
   */
  onAddItem?: () => void;
  /** The add button's label, so each screen can say "item" or "line". */
  addLabel?: string;
}> = ({
  lines,
  meta,
  title,
  skuByCode,
  reserved,
  onPressLine,
  onAddItem,
  addLabel,
}) => {
  const tr = useStrings();
  // No lines, nothing to draw: the screen shows the CATALOG in the body then,
  // and the `+` capsule appears at the moment there is a list whose rows delete.
  if (lines.length === 0) return null;
  return (
    <View>
    {/*
      `top={0}`: the body's own top padding IS the separation from the search
      field, so the title must not add a second 24 under it. Measured on
      `20 — Scanning` — the search field's bottom border at 381.5 and this
      title at 409.5, 28 apart, which is that one 24 plus the line's leading.
    */}
    <SectionHeader
      title={title ?? tr('linesTitle')}
      meta={meta}
      top={0}
      accessory={
        onAddItem ? <AddLineButton label={addLabel ?? tr('addItem')} onPress={onAddItem} /> : undefined
      }
    />
      <Stack gap="x3">
        {lines.map(line => (
          <LineCard
            key={line.id}
            line={line}
            sku={skuByCode?.(line.skuCode)}
            reserved={reserved}
            onPress={onPressLine ? () => onPressLine(line) : undefined}
          />
        ))}
      </Stack>
    </View>
  );
};

/**
 * The heading's add: an ink CAPSULE carrying a `+` and its label.
 *
 * A capsule and not a bare glyph because a heading's control has to say what it
 * does — a `+` beside `Lines` reads as "collapse" to a good half of the people
 * who meet it, and this screen is used in a hurry. Ink, because it is the only
 * control on the screen that creates a line, and the catalog behind it is the
 * only way to add one. It never moves: the heading is above the list, so it sits
 * in the same place at zero lines and at twenty.
 */
const AddLineButton = ({label, onPress}: {label: string; onPress: () => void}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeAddStyles);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={rippleFor('pill', color.divider)}
      style={state => [styles.addBtn, pressedStyle('pill')(state)]}>
      <Icon name="plus" size={16} color={color.onInk} />
      <T v="btn" color="inverse" numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
};

/**
 * One line card. Also the card the catalog search results use, so the two
 * lists on the stock screens cannot drift apart.
 */
export const LineCard: React.FC<{
  line: SheetLine;
  sku?: Sku;
  reserved?: boolean;
  onPress?: () => void;
}> = ({line, sku, reserved, onPress}) => {
  const tr = useStrings();
  return (
  <Card gapless onPress={onPress}>
    <View style={styles.row}>
      {sku ? (
        <SkuPhoto sku={sku} size={48} />
      ) : (
        <SkuThumb uri={null} name={line.skuName} size={48} />
      )}
      <View style={styles.middle}>
        <T v="h3" numberOfLines={2}>
          {line.skuName}
        </T>
        <T v="caption" color="secondary" numberOfLines={1}>
          {line.barcode}
        </T>
        <Stack gap="x2" direction="row" style={styles.tags}>
          <RackTag code={line.rackCode} />
           {reserved ? <ReservedPill /> : null}
           {line.parcelId ? (
             <Pill text={line.parcelSealed ? `${line.parcelId} · ${tr('parcelSealedTag')}` : line.parcelId} tone="warn" />
           ) : null}
        </Stack>
      </View>
      <View style={styles.qty}>
        <T v="amount" numeric>
          {line.qtyUnits.toLocaleString('en-IN')}
        </T>
         <UnitLabel />
      </View>
    </View>
  </Card>
  );
};

const ReservedPill = () => {
  const tr = useStrings();
  return <Pill text={tr('reservedWord')} tone="warn" />;
};

const UnitLabel = () => {
  const tr = useStrings();
  return <T v="caption" color="secondary">{tr('units')}</T>;
};

const makeAddStyles = (color: Colors) => ({
  /**
   * 32 tall — the heading's own text line is 20, so a 48 pill would be twice
   * the height of the words beside it — and pill-radius, so it reads as a
   * capsule and not a badge.
   */
  addBtn: {
    minHeight: 32,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x1,
    paddingHorizontal: space.x3,
    borderRadius: radius.pill,
    backgroundColor: color.ink,
  },
});

const styles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  middle: {flex: 1, minWidth: 0},
  qty: {
    flexShrink: 0,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: 4,
  },
  tags: {paddingTop: space.x2},
};
