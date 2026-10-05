import React from 'react';
import {View} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {layout, slots, space, type PillTone} from '../../theme/tokens';
import {Icon} from '../../ui/Icon';
import {Card, Pill, Toggle} from '../../ui/primitives';
import {T} from '../../ui/T';
import {invStrings as s} from './strings';

/**
 * How busy a person is, in the tag the `25 — Users` row carries: `Busy` on
 * the sheet they are working, `Free` when they have none and the account is
 * on, `Off` when the account is disabled. The word always travels with the
 * tone, so the state is never colour alone.
 */
export const userBusy = (
  sheet: string | null,
  active: boolean,
): {text: string; tone: PillTone} => {
  if (!active) return {text: s.off, tone: 'neutral'};
  return sheet ? {text: s.busy, tone: 'neutral'} : {text: s.free, tone: 'ok'};
};

/**
 * One person of `25 — Users`: the name over its caption — the sheet they are
 * working, else the role — then the busy tag and the chevron.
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
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card onPress={onPress} chevron={false}>
      <View style={styles.row}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={1}>
            {name}
          </T>
          <View style={styles.captionRow}>
            <T v="caption" color="secondary" numberOfLines={1}>
              {caption}
            </T>
          </View>
        </View>
        <View style={styles.trail}>
          <Pill text={tag.text} tone={tag.tone} />
          <Icon name="chevron-right" size={20} color={color.n600} />
        </View>
      </View>
    </Card>
  );
};

/**
 * One permission group of `26 — User detail`: a card whose rows carry a
 * 15/20 label (13/18 caption when the row says why, as a locked Admin row
 * does) and the native toggle, separated by a hairline. The card pads 4
 * vertically and 16 horizontally, so every row stands 60 tall with the
 * switch centred — as the frame draws them.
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
    <Card gapless>
      <View style={styles.permList}>
        {rows.map((r, i) => (
          <View key={r.key} style={[styles.permRow, i > 0 && styles.permRowDivided]}>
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
}) => (
  <Pill
    text={active ? s.on : s.off}
    tone={active ? 'ok' : 'neutral'}
    onPress={onPress}
    a11yLabel={active ? s.on : s.off}
  />
);

const makeStyles = (color: Colors) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    minWidth: 0,
  },
  main: {flex: 1, minWidth: 0},
  captionRow: {height: slots.statLabel, justifyContent: 'center' as const},
  trail: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    gap: space.x2,
    flexShrink: 0,
  },
  /** 4 vertical padding is what makes the first and last rows stand 60 tall. */
  permList: {paddingVertical: space.x1},
  permRow: {
    minHeight: slots.rowMin,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingHorizontal: layout.cardPadding,
    paddingVertical: space.x3,
  },
  permRowDivided: {borderTopWidth: 1, borderTopColor: color.divider},
  /** The label and its caption stack in the row's flexible slot. */
  permText: {flex: 1, minWidth: 0},
});
