import React from 'react';
import {ScrollView, View} from 'react-native';

import {Card, Pill, PillRow, Stack} from '../../ui/primitives';
import {useThemedStyles, type Colors} from '../../theme';
import {space, type PillTone} from '../../theme/tokens';
import {T} from '../../ui/T';
import type {Sheet} from '../../store/types';
import {statusTone, statusWord} from '../home/data';
import {useStrings} from '../../i18n/useStrings';

/**
 * SHEETS BOARD — the card anatomy the `22 — All` frame draws: one bordered
 * card per sheet, number + caption left, units + chevron right, direction and
 * status tags bottom-left.
 */

export const SheetListCard = ({
  sheet,
  status,
  number,
  caption,
  units,
  go,
  problem,
  stale,
  backlogged,
}: {
  sheet: 'in' | 'out';
  status: Sheet['status'];
  number: string;
  caption: string;
  units: number;
  go: () => void;
  problem?: boolean;
  stale?: boolean;
  backlogged?: boolean;
}) => {
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
    /*
      `padBottom` 12, not the card's 16: the last row here is a row of tags, and
      `22 — All` draws those pills ending ~12 above the card's border where the
      other three sides get 16. The horizontal and top padding are unchanged, so
      the card's column and its first line stay exactly where they were.
    */
    // `gap`: the card's body has no gap of its own, and splitting this into two
    // columns took away the `row` wrapper that used to carry the 12 between the
    // text column and the count — so the two columns were touching.
    <Card gapless onPress={go} padBottom={space.x3} gap={space.x3}>
      {/*
        TWO COLUMNS, each stacked, each on its own edge: the heading over its
        subhead down the left, the unit count over the tags up the right. Not
        two horizontal pairs — a number and a caption are different things and
        read down, while the count and the tags are both facts about the sheet
        and read up against the card's right edge, which is where a number you
        might compare belongs.

        The left column takes what it can (`flex: 1`) and truncates the subhead
        rather than pushing the count off the card; the count never shrinks.
      */}
      <View style={styles.cardRow}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={1}>
            {number}
          </T>
          <T v="caption" color="secondary" numberOfLines={2}>
            {caption}
          </T>
        </View>
        <View style={styles.side}>
          <View style={styles.units}>
            <T v="amount" numeric numberOfLines={1}>
              {units.toLocaleString('en-IN')}
            </T>
            <T v="caption" color="secondary" numberOfLines={2}>
              {t('units')}
            </T>
          </View>
          {/* `seamless`: the tags are ONE strip. The padding belongs to the
              row's two outer edges — the first tag's left, the last tag's right
              — and not to every tag's own two sides: 10 inside each tag plus an
              8 gap is air on both sides of every tag, which is what made a
              single status read as four separate objects.

              `align="end"`: once the strip runs out of width it stacks, and
              under a right-hand column it must stack to the RIGHT. */}
          <PillRow
            align="end"
            seamless
            items={[
              {text: t(sheet === 'out' ? 'moveOut' : 'moveIn'), tone: sheet === 'out' ? 'out' : 'in'},
              {text: statusWord(status, t), tone: statusTone(status)},
              ...(problem ? [{text: t('sheetsProblemTag'), tone: 'bad' as const}] : []),
              ...(backlogged ? [{text: t('sheetsBackloggedTag'), tone: 'warn' as const}] : []),
              ...(stale ? [{text: t('sheetsStaleTag'), tone: 'warn' as const}] : []),
            ]}
          />
        </View>
      </View>
    </Card>
  );
};

/**
 * Free pickers strip — available and on-sheet pickers grouped so they read
 * differently at a glance instead of differing by a disc shade alone.
 *
 * Header carries the free count pill; below it two labelled rows: Available
 * (green dot, name only) then On sheet (amber dot, name + sheet pill).
 * Each row is its own horizontal scroll that never clips and never
 * truncates a name — every chip keeps its full width.
 */
export const FreePickersCard = ({
  names,
  tone,
}: {
  names: Array<{key: string; initial: string; free: boolean; sheet: string; name?: string}>;
  tone: PillTone;
}) => {
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const free = names.filter(n => n.free);
  const busy = names.filter(n => !n.free);
  const freeCount = free.length;
  return (
    <Card>
      <View style={styles.pickerHead}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={2}>
            {t('sheetsFreePickers')}
          </T>
          <T v="caption" color="secondary" numberOfLines={1}>
            {freeCount === 0
              ? t('sheetsFreeTag')
              : `${freeCount} ${t('sheetsFreeTag')}`}
          </T>
        </View>
        <Pill text={`${freeCount} ${t('sheetsFreeTag')}`} tone={tone} />
      </View>
      {free.length > 0 ? (
        <View style={styles.pickerGroup}>
          <View style={styles.pickerGroupLabel}>
            <View style={[styles.dot, styles.dotFree]} />
            <T v="caption" color="secondary" numberOfLines={1}>
              {t('sheetsFreeTag')}
            </T>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pickerChips}>
            {free.map(n => (
              <View key={n.key} style={styles.pickerChip}>
                <InitialDisc initial={n.initial} free />
                <View style={styles.pickerChipText}>
                  {n.name ? (
                    <T v="caption" numberOfLines={1}>
                      {n.name}
                    </T>
                  ) : null}
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}
      {busy.length > 0 ? (
        <View style={styles.pickerGroup}>
          <View style={styles.pickerGroupLabel}>
            <View style={[styles.dot, styles.dotBusy]} />
            <T v="caption" color="secondary" numberOfLines={1}>
              {`${busy.length}`}
            </T>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pickerChips}>
            {busy.map(n => (
              <View key={n.key} style={styles.pickerChipBusy}>
                <InitialDisc initial={n.initial} free={false} />
                <View style={styles.pickerChipText}>
                  {n.name ? (
                    <T v="caption" numberOfLines={1}>
                      {n.name}
                    </T>
                  ) : null}
                  {n.sheet ? (
                    <View style={styles.sheetPill}>
                      <T v="caption" color="secondary" numberOfLines={1}>
                        {n.sheet}
                      </T>
                    </View>
                  ) : null}
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </Card>
  );
};

const InitialDisc = ({initial, free}: {initial: string; free: boolean}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.initial, free ? styles.initialFree : styles.initialBusy]}>
      <T v="code" align="center" numberOfLines={1}>
        {initial}
      </T>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  /** The two columns, and the 12 between them: the count is never on top of
      the subhead, however narrow the card gets. */
  cardRow: {flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space.x3},
  /** LEFT: heading over subhead, 4 between. */
  main: {flex: 1, minWidth: 0, gap: 4},
  /** RIGHT: count over tags, up against the card's edge. */
  side: {alignItems: 'flex-end' as const, gap: space.x2, flexShrink: 0, maxWidth: '60%'},
  units: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 4, flexShrink: 0},
  pickerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  pickerHead: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingBottom: space.x3,
  },
  pickerChips: {
    flexDirection: 'row' as const,
    gap: space.x3,
    paddingRight: space.x3,
  },
  pickerChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    flexShrink: 0,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 999,
    paddingVertical: 4,
    paddingRight: space.x2,
  },
  pickerChipBusy: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    flexShrink: 0,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: space.x2,
  },
  pickerChipText: {
    minWidth: 0,
    gap: 2,
  },
  pickerGroup: {gap: space.x2, paddingTop: space.x2},
  pickerGroupLabel: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
  },
  dot: {width: 8, height: 8, borderRadius: 4, flexShrink: 0},
  dotFree: {backgroundColor: color.statusText.green},
  dotBusy: {backgroundColor: color.statusText.amber},
  sheetPill: {
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 999,
    paddingHorizontal: space.x2,
    alignSelf: 'flex-start' as const,
  },
  initial: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  initialFree: {backgroundColor: color.tint.green},
  initialBusy: {backgroundColor: color.n200},
});
