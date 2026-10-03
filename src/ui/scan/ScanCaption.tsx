import React from 'react';
import {View} from 'react-native';

import {space} from '../../theme/tokens';
import {OutlinedTag, Pill, Stack} from '../primitives';
import {T} from '../T';

/**
 * The stock caption row — the band directly under the child header.
 *
 * `20 — Scanning` (`design/renders/step8/20-scanning.png`): a 24-high row,
 * 8 apart, holding the sheet number in the outlined ink pill, the sheet's
 * status tag in its tint, a spacer, and `Saved 11:06` right-aligned in
 * secondary 13/18. `20 — Done, assign` swaps the status for the amber
 * `NEEDS PICKER` tag and drops the saved line — so both are props here, not
 * two layouts.
 */
export const ScanCaption: React.FC<{
  /** `IN-0042` / `OUT-0017`. Blank until the first line creates the draft. */
  number: string;
  /** The status word as a tag: `Draft`, `Needs picker`. */
  tag: string;
  tone?: 'neutral' | 'in' | 'out' | 'ok' | 'warn' | 'bad';
  /** `Saved 11:06`, already clocked by the caller. */
  saved?: string;
}> = ({number, tag, tone = 'neutral', saved}) => (
  <View style={row}>
    <Stack gap="x2" direction="row">
      {number ? <OutlinedTag text={number} /> : null}
      <Pill text={tag} tone={tone} />
    </Stack>
    {saved ? (
      <T v="caption" color="secondary" align="right" numberOfLines={1}>
        {saved}
      </T>
    ) : (
      <View style={spacer} />
    )}
  </View>
);

const row = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: space.x2,
  minHeight: 24,
};

const spacer = {flex: 1, minWidth: 0};
