import React from 'react';
import {View} from 'react-native';

import {clockLabel} from '../../store/AppStore';
import type {
  IssueKind,
  IssueResolution,
  Sheet,
  SheetLine,
} from '../../store/types';
import {space} from '../../theme/tokens';
import type {PillTone} from '../../theme/tokens';
import {Card, Numeral, Pill, RackTag, Skeleton, Stack} from '../../ui/primitives';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {T} from '../../ui/T';
import {inboxStrings as s} from './strings';

export type Tab = 'problems' | 'requests' | 'desk';

export const KIND_WORD: Record<IssueKind, string> = {
  rack_full: 'Rack full',
  short_stock: 'Short stock',
  wrong_item: 'Wrong item',
  damaged: 'Damaged',
  other: 'Other',
};

export const RES_WORD: Record<IssueResolution, string> = {
  accepted_count: 'Accepted count',
  rack_changed: 'Rack changed',
  sent_back: 'Sent back',
  dismissed: 'Dismissed',
};

/** `11:42` — the one time format the staff captions use. */
export const atTime = (iso: string | null | undefined): string => {
  if (!iso) {
    return '';
  }
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? clockLabel(ms) : '';
};

export const userNameOf = (
  users: Array<{id: string; name: string}>,
  id: string | null | undefined,
) => (id ? users.find(u => u.id === id)?.name : undefined) ?? 'Someone';

/** Every problem tag is red; the design gives one tint to the whole kind. */
export const kindTone = (): PillTone => 'bad';

/** The gap between a card and the voice player under it. */
export const voice = {paddingTop: space.x2};

/** The list body every Inbox tab shares: 20 sides, 24 below, 12 between. */
export const content = (gutter: number) => ({
  paddingHorizontal: gutter,
  paddingBottom: space.x6,
  gap: space.x3,
});

/**
 * The loading state — `24 — Problems, loading`.
 *
 * Three cards of the row's own shape, filled with sunken blocks: a 48 photo
 * square, then bars 22/18/24 with an 8 radius, and the 56 trailing block.
 * Skeletons shaped like the row are what tells the picker the app is up and
 * the floor is not; a spinner alone does not.
 */
export const RowSkeleton = () => (
  <Card gapless>
    <View style={row}>
      <Skeleton h={48} w={48} />
      <Stack gap="x2">
        <Skeleton h={22} w="62%" />
        <Skeleton h={18} w="42%" />
        <Skeleton h={24} w="31%" />
      </Stack>
      <Skeleton h={22} w={56} />
    </View>
  </Card>
);

/** The three-block skeleton the loading frames draw. */
export const SkeletonRows = () => (
  <Stack gap="x3">
    <RowSkeleton />
    <RowSkeleton />
    <RowSkeleton />
  </Stack>
);

/**
 * `24 — At desk`: the sheet number, who brought it and when, the two tags,
 * and the units with the chevron. No photo — an outward sheet has no item to
 * show, it has a number.
 */
export const DeskRow = ({
  sheet,
  units,
  onPress,
}: {
  sheet: Sheet;
  units: number;
  onPress: () => void;
}) => (
  <Card gapless onPress={onPress}>
    <View style={row}>
      <View style={grow}>
        <T v="h3" numberOfLines={1}>
          {sheet.number}
        </T>
        <T v="caption" color="secondary" numberOfLines={1}>
          {`${sheet.assignedToName ?? s.staff}, ${s.picked} ${atTime(
            sheet.pickedAt,
          )}`}
        </T>
        <Stack gap="x2" direction="row" style={tags}>
          <Pill text={s.outTag} tone="out" />
          <Pill text={s.atDeskTag} tone="warn" />
        </Stack>
      </View>
      <View style={trailing}>
        <Numeral value={units} unit={s.units} />
      </View>
    </View>
  </Card>
);

/**
 * `24 — Problems`: a 48 photo frame, the item over its sheet-and-line caption,
 * the PROBLEM tag with the rack beside it, and the counted-against-asked pair
 * in red with the chevron.
 */
export const ProblemRow = ({
  line,
  caption,
  rackCode,
  counted,
  asked,
  differs,
  onPress,
}: {
  line: SheetLine | undefined;
  /** `IN-0042 line 5, Lakshmi, 11:42` */
  caption: string;
  rackCode: string;
  counted: number | null;
  asked: number;
  /** The count and the sheet disagree — the pair goes red, as the frame does. */
  differs: boolean;
  onPress: () => void;
}) => (
  <Card gapless onPress={onPress}>
    <View style={row}>
      {line ? (
        <SkuThumb uri={null} name={line.skuName} size={48} />
      ) : (
        <Skeleton h={48} w={48} />
      )}
      <View style={grow}>
        <T v="h3" numberOfLines={2}>
          {line?.skuName ?? '—'}
        </T>
        <T v="caption" color="secondary" numberOfLines={1}>
          {caption}
        </T>
        <Stack gap="x2" direction="row" style={tags}>
          <Pill text={s.problemTag} tone={kindTone()} />
          <RackTag code={rackCode} />
        </Stack>
      </View>
      <View style={trailing}>
        <View style={pair}>
          <T v="amount" color={differs ? 'bad' : 'primary'} numeric>
            {String(counted ?? 0)}
          </T>
          <T v="caption" color={differs ? 'bad' : 'secondary'}>
            {'of'}
          </T>
          <T v="caption" color={differs ? 'bad' : 'secondary'} numeric>
            {asked.toLocaleString('en-IN')}
          </T>
        </View>
      </View>
    </View>
  </Card>
);

const row = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: space.x3,
};
const grow = {flex: 1, minWidth: 0};
const tags = {paddingTop: space.x2};
const trailing = {flexShrink: 0};
/** `18 of 144` — the numeral and the word the frames set side by side. */
const pair = {
  flexDirection: 'row' as const,
  alignItems: 'baseline' as const,
  gap: space.x2,
};
