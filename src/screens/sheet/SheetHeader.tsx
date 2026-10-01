import React from 'react';
import {Text, View} from 'react-native';

import {
  ageLabel,
  draftAgeMinutes,
  isStaleDraft,
} from '../../store/selectors';
import type {Sheet, SheetDerived} from '../../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../../theme';
import {atTime, statusLabel} from './shared';

type Banner = {title: string; text: string} | null;

export const SheetHeader = ({
  sheet,
  derived,
  banner,
}: {
  sheet: Sheet;
  derived: SheetDerived;
  banner: Banner;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);

  const meta: Array<[string, string]> = [];
  meta.push([
    'Created by',
    `${sheet.createdByName} · ${atTime(sheet.createdAt)}`,
  ]);
  meta.push([
    'Assigned to',
    sheet.assignedToName
      ? `${sheet.assignedToName} · ${atTime(sheet.assignedAt)}`
      : 'Not assigned',
  ]);
  if (sheet.startedAt) meta.push(['Started', atTime(sheet.startedAt)]);
  if (sheet.pickedAt) meta.push(['Picked', atTime(sheet.pickedAt)]);
  if (sheet.completedAt) {
    meta.push([
      'Completed by',
      `${sheet.completedByName || 'Someone'} · ${atTime(sheet.completedAt)}`,
    ]);
  }
  if (sheet.cancelledAt) {
    meta.push([
      'Cancelled by',
      `${sheet.cancelledByName || 'Someone'} · ${atTime(sheet.cancelledAt)}${sheet.cancelReason ? ` · ${sheet.cancelReason}` : ''}`,
    ]);
  }
  if (sheet.note) meta.push(['Note', sheet.note]);

  return (
    <>
      {banner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{banner.title}</Text>
          <Text style={styles.bannerText}>{banner.text}</Text>
        </View>
      ) : null}
      <View style={styles.head}>
        <View style={styles.badges}>
          <View
            style={[
              styles.typeBadge,
              {
                backgroundColor:
                  sheet.type === 'out' ? color.accent : color.ink,
              },
            ]}>
            <Text style={styles.typeTxt}>
              {sheet.type === 'out' ? 'OUT' : 'IN'}
            </Text>
          </View>
          <View style={styles.statusPill}>
            <Text style={styles.statusTxt}>
              {statusLabel(sheet.status).toUpperCase()}
            </Text>
          </View>
        </View>
        {sheet.status === 'draft' ||
        (sheet.status === 'open' && sheet.assignedTo == null) ? (
          <Text style={styles.ageLine}>
            started {ageLabel(draftAgeMinutes(sheet))}
            {isStaleDraft(sheet) ? ' · STALE' : ''}
          </Text>
        ) : null}
        {meta.map(([k, v]) => (
          <View key={k} style={styles.metaRow}>
            <Text style={styles.metaK}>{k}</Text>
            <Text style={styles.metaV}>{v}</Text>
          </View>
        ))}
        <View style={styles.numerals}>
          <View style={styles.numeral}>
            <Text style={styles.numeralNum}>{derived.totalLines}</Text>
            <Text style={styles.numeralLabel}>Lines</Text>
          </View>
          <View style={styles.numeral}>
            <Text style={styles.numeralNum}>{derived.doneLines}</Text>
            <Text style={styles.numeralLabel}>Done</Text>
          </View>
          <View style={styles.numeral}>
            <Text style={styles.numeralNum}>{derived.totalUnits}</Text>
            <Text style={styles.numeralLabel}>Units</Text>
          </View>
        </View>
      </View>
    </>
  );
};

const makeStyles = (color: Colors) => ({
  banner: {
    backgroundColor: color.accent,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  bannerTitle: {
    fontFamily: font.extraBold,
    fontSize: 14,
    letterSpacing: 0.28,
    color: color.white,
  },
  bannerText: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.white,
    marginTop: 2,
  },
  head: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  badges: {flexDirection: 'row' as const, gap: 8, marginBottom: 12},
  ageLine: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginBottom: 12,
  },
  typeBadge: {paddingVertical: 5, paddingHorizontal: 10},
  typeTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 1.2,
    color: color.white,
  },
  statusPill: {
    borderWidth: 1,
    borderColor: color.divider,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  statusTxt: {
    fontFamily: font.extraBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: color.ink,
  },
  metaRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    gap: 14,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  metaK: {fontFamily: font.regular, fontSize: 13, color: color.n700},
  metaV: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.ink,
    textAlign: 'right' as const,
    flex: 1,
    fontVariant: ['tabular-nums' as const],
  },
  numerals: {flexDirection: 'row' as const, marginTop: 12},
  numeral: {flex: 1},
  numeralNum: {
    fontFamily: font.extraBold,
    fontSize: 24,
    lineHeight: 24,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  numeralLabel: {
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
  },
});
