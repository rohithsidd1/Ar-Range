import React from 'react';
import {StyleSheet, View} from 'react-native';

import {mono, pickerType, radius, space, staffType, status as statusTokens, type StatusName} from '../../../theme/tokens';
import {Stack} from '../../../ui/primitives';
import {T} from '../../../ui/T';

/**
 * THE BOARD'S SCAFFOLDING — the pieces every group of the Gallery shares.
 *
 * `Group` is the board's own group (`02-system.html`, "Components and
 * states"), `Spec` one specimen inside it, and `Label` the 13/18 secondary
 * caption both of them print. The palettes, the tag vocabulary and the two
 * type-scale key lists are copied from the board rather than derived, so a
 * missing token shows up as a missing row here.
 *
 * This file is dev-only, like everything under `screens/dev`.
 */

/* ------------------------------------------------------------------ */
/* Palette strip                                                       */
/* ------------------------------------------------------------------ */

export const PALETTE: Array<{name: string; hex: string}> = [
  {name: 'ink', hex: mono.ink},
  {name: 'white', hex: mono.white},
  {name: 'sunken', hex: mono.sunken},
  {name: 'border', hex: mono.border},
  {name: 'track', hex: mono.track},
  {name: 'textSecondary', hex: mono.textSecondary},
  {name: 'muted', hex: mono.muted},
  {name: 'disabled', hex: mono.disabled},
  {name: 'cameraPlate', hex: mono.cameraPlate},
];

export const STATUS_PALETTE: Array<{name: StatusName; text: string; tint: string}> = (
  ['red', 'green', 'amber', 'blue', 'grey'] as StatusName[]
).map(n => ({
  name: n,
  text: statusTokens[n].text,
  tint: statusTokens[n].tint,
}));

/* ------------------------------------------------------------------ */
/* Board groups — titles and sample content copied from the board       */
/* ------------------------------------------------------------------ */

export const BOARD_TAGS = [
  'IN',
  'OUT',
  'DRAFT',
  'NEEDS PICKER',
  'ASSIGNED',
  'IN PROGRESS',
  'AT DESK',
  'DONE',
  'CANCELLED',
  'PROBLEM',
  'STALE',
  'FREE',
  'BUSY',
  'INCOMING',
  'RESERVED',
  'LOW',
  'HALF',
  'FULL',
];

export const TYPE_ROLES = Object.keys(staffType) as Array<keyof typeof staffType>;
export const PICKER_ROLES = Object.keys(pickerType) as Array<keyof typeof pickerType>;

/* ------------------------------------------------------------------ */
/* Section scaffolding                                                 */
/* ------------------------------------------------------------------ */

export const Label: React.FC<{children: string}> = ({children}) => (
  <T v="caption" color="secondary" numberOfLines={1}>
    {children}
  </T>
);

/** One board group. `sub` is the board's own specimen caption. */
export const Group: React.FC<{
  title: string;
  sub?: string;
  children: React.ReactNode;
}> = ({title, sub, children}) => (
  <View style={groupStyles.group}>
    <T v="h3">{title}</T>
    {sub ? <Label>{sub}</Label> : null}
    <Stack gap="x3">{children}</Stack>
  </View>
);

/** One specimen inside a group: a caption above, the sample below. */
export const Spec: React.FC<{
  caption: string;
  children: React.ReactNode;
}> = ({caption, children}) => (
  <View style={groupStyles.spec}>
    <Label>{caption}</Label>
    {children}
  </View>
);

/**
 * The 130 % group's own column. The frames that prove the wrap budget are all
 * 360 wide, so the specimens are shown in a 320-wide column — the narrowest
 * width the app supports — rather than at the Gallery's own full width, where
 * nothing would clip and the group would prove nothing.
 */
export const galleryNarrow = {
  width: 320,
  maxWidth: '100%',
  alignSelf: 'flex-start',
} as const;

export const styles = StyleSheet.create({
  /** The 130 % group's two-up row, in its 320 column. */
  galleryRow: {flexDirection: 'row', gap: 10},
  galleryCell: {flex: 1, minWidth: 0},
});

export const groupStyles = {
  group: {
    paddingVertical: space.x4,
    gap: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: mono.border,
  },
  spec: {gap: space.x2},
  swatch: {
    width: 56,
    height: 40,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: mono.border,
  },
} as const;

/* ------------------------------------------------------------------ */
/* The two token tables, as the board prints them                      */
/* ------------------------------------------------------------------ */

export const paletteStyles = {
  row: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x2},
  cell: {width: 92, gap: 2},
} as const;

export const typeStyles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: space.x3,
  },
} as const;
