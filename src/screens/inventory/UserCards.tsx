import React from 'react';
import {View} from 'react-native';

import {useThemedStyles, type Colors} from '../../theme';
import {layout, slots, space, type PillTone} from '../../theme/tokens';
import {Card, Pill, Toggle} from '../../ui/primitives';
import {T} from '../../ui/T';
import {useStrings} from '../../i18n/useStrings';

/**
 * How busy a person is, in the tag the `25 — Users` row carries: `Busy` on
 * the sheet they are working, `Free` when they have none and the account is
 * on, `Off` when the account is disabled. The word always travels with the
 * tone, so the state is never colour alone.
 */
export const userBusy = (
  sheet: string | null,
  active: boolean,
  t: (key: string) => string,
): {text: string; tone: PillTone} => {
  if (!active) return {text: t('usersOff'), tone: 'neutral'};
  return sheet ? {text: t('usersBusy'), tone: 'neutral'} : {text: t('usersFree'), tone: 'ok'};
};

/**
 * One person of `25 — Users`: the name over its caption — the sheet they are
 * working, else the role — then the busy tag.
 *
 * The frame draws no initials disc; `25 — Loading` confirms the shape by
 * leaving the left of the row empty.
 */
export const UserRowCard = ({
  name,
  caption,
  tag,
  onPress,
}: {
  name: string;
  caption: string;
  tag: {text: string; tone: PillTone};
  onPress: () => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        <View style={styles.main}>
           <T v="h3" numberOfLines={2}>
            {name}
          </T>
          <View style={styles.captionRow}>
             <T v="caption" color="secondary" numberOfLines={2}>
              {caption}
            </T>
          </View>
        </View>
        <View style={styles.trail}>
          <Pill text={tag.text} tone={tag.tone} />
        </View>
      </View>
    </Card>
  );
};

/**
 * One permission group of `26 — User detail`: a card whose rows carry a
 * 15/20 label (13/18 caption when the row says why, as a locked Admin row
 * does) and the native toggle, separated by a hairline.
 *
 * EVERY ROW KEEPS ITS OWN PADDING. Only the first row's TOP padding and the
 * last row's BOTTOM padding are 0.
 *
 * That is the whole rule, and it is `Card`'s own row-list anatomy
 * (`hostsRows` -> `cardBodyRows`): the card holds 8 either side and nothing
 * vertically, each row adds its own 16 either side — 24 from the card's edge —
 * and the two rows that sit against the card's top and bottom borders trim their
 * 12 to 8. Every row keeps the 12 above and below its own content and its
 * 60-high box.
 *
 * Two earlier passes got this wrong by taking the padding away from the whole
 * group instead of from its two outer edges: first by letting the card's 16 and
 * the rows' 16 stack to 32 on the sides, and then by stripping every row bare
 * and dropping `minHeight` — which took the 60-high row (its switch is 32, so 14
 * of slack sits above and below it) down to 32 and shrank the padding around
 * EVERY toggle. That was not the ask.
 *
 * `26 — User detail` draws a 61-high row in a card with almost no padding of its
 * own, which puts its switch ~18 down against 16 in — near enough even to read as
 * even, which is what was asked for.
 */
export const PermissionCard = ({
  rows,
}: {
  rows: Array<{
    key: string;
    label: string;
    caption?: string;
    on: boolean;
    locked: boolean;
    onToggle: () => void;
  }>;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    // `hostsRows` is the card's row-list mode: 8 either side and NOTHING
    // vertically, so the first and last rows are the ones that close against the
    // top and bottom borders. The rows supply everything inside that.
    <Card gapless hostsRows>
      <View style={styles.permList}>
        {rows.map((r, i) => (
          <View
            key={r.key}
            style={[
              styles.permRow,
              i > 0 && styles.permRowDivided,
              // The two outer edges, and only those two.
              i === 0 && styles.permRowFirst,
              i === rows.length - 1 && styles.permRowLast,
            ]}>
            <View style={styles.permText}>
              <T v="section" numberOfLines={2}>
                {r.label}
              </T>
              {r.caption ? (
                <T v="caption" color="secondary" numberOfLines={2}>
                  {r.caption}
                </T>
              ) : null}
            </View>
            <Toggle value={r.on} onChange={r.onToggle} disabled={r.locked} label={r.label} />
          </View>
        ))}
      </View>
    </Card>
  );
};

/**
 * The account-state tag on the inverted header of `26 — User detail`. The
 * frame draws a plain `On` pill there; the pill carries the switch so
 * `setUserActive` stays reachable without adding a block the frame has not
 * drawn. `Pill` takes the tap because it already owns the 24-high tag slot.
 */
export const AccountTag = ({
  active,
  onPress,
}: {
  active: boolean;
  onPress: () => void;
}) => {
  const t = useStrings();
  return (
    <Pill
      text={active ? t('on') : t('off')}
      tone={active ? 'ok' : 'neutral'}
      onPress={onPress}
      a11yLabel={active ? t('on') : t('off')}
    />
  );
};

const makeStyles = (color: Colors) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    minWidth: 0,
  },
  main: {flex: 1, minWidth: 0},
  captionRow: {minHeight: slots.statLabel, justifyContent: 'center' as const},
  trail: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    gap: space.x2,
    flexShrink: 0,
  },
  permList: {},
  /**
   * Every row: 12 above and below its own content and the 60-high box that leaves
   * 14 of slack around the 32-high switch, and 16 either side — which with the
   * card's own 8 in its row-list mode is **24 from the card's edge**, the number
   * asked for at the sides. The top and bottom of the outer rows stay at 8.
   *
   * So the two horizontal edges and the two vertical ones are deliberately
   * different here: 24 in, 8 down. `layout.cardPadding` is the same 16 every
   * other card's content sits at, and this card adds the row-list mode's 8 on
   * top of it — which is the arithmetic to change if the sides need to move.
   */
  permRow: {
    minHeight: slots.rowMin,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingHorizontal: layout.cardPadding,
    paddingVertical: space.x3,
  },
  /**
   * The two outer rows, and only they: 8 at the top of the first and 8 at the
   * bottom of the last, where a full 12 would leave the card's two horizontal
   * borders looking further away than its two vertical ones.
   *
   * Every other edge of every row keeps its own 12, and the card still holds
   * nothing vertically — so this is 8 of air against the card's border, not a
   * row that lost its padding. `space.x2`, not a literal: round 11 requires
   * every padding in a screen to be a token.
   */
  permRowFirst: {paddingTop: space.x2},
  permRowLast: {paddingBottom: space.x2},
  permRowDivided: {borderTopWidth: 1, borderTopColor: color.divider},
  /**
   * The label and its caption stack with a gap between them — 4, the label-to-
   * caption distance every labelled row in the app uses. They were flush, which
   * is the same defect as the sheets card: two pieces of information touching.
   */
  permText: {flex: 1, minWidth: 0, gap: space.x1},
});
