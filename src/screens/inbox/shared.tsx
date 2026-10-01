import React from 'react';
import {Pressable, Text} from 'react-native';

import {clockLabel, useAppData} from '../../store/AppStore';
import type {IssueKind, IssueResolution} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';

export type Tab = 'problems' | 'requests' | 'desk';

export const KIND_LABEL: Record<IssueKind, string> = {
  rack_full: 'Rack full',
  short_stock: 'Short stock',
  wrong_item: 'Wrong item',
  damaged: 'Damaged',
  other: 'Other',
};

export const RES_LABEL: Record<IssueResolution, string> = {
  accepted_count: 'Accepted count',
  rack_changed: 'Rack changed',
  sent_back: 'Sent back',
  dismissed: 'Dismissed',
};

export const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'];

export const atTime = (iso: string | null): string => {
  if (iso == null) {
    return '';
  }
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) {
    return '';
  }
  return clockLabel(ms);
};

export const userNameOf = (app: ReturnType<typeof useAppData>, id: string | null) =>
  (id != null && app.users.find(u => u.id === id)?.name) || 'Someone';

export const BackRow = ({onBack}: {onBack: () => void}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable onPress={onBack} style={styles.back}>
      <Text style={styles.backTxt}>‹ Back</Text>
    </Pressable>
  );
};

export const makeStyles = (color: Colors) => ({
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
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  back: {
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  backTxt: {
    fontFamily: font.extraBold,
    fontSize: 14,
    letterSpacing: 0.6,
    color: color.ink,
  },
  row: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  rowMain: {flex: 1, minWidth: 0},
  rowNav: {flex: 1, minWidth: 0},
  rowSide: {alignItems: 'flex-end' as const, gap: 6},
  kicker: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  name: {fontFamily: font.semibold, fontSize: 15, color: color.ink},
  meta: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  diff: {color: color.accent700},
  barcode: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  note: {fontFamily: font.regular, fontSize: 13, color: color.ink, marginTop: 4},
  kindPill: {
    backgroundColor: color.accent,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  kindTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: color.white,
  },
  chev: {fontFamily: font.regular, fontSize: 16, color: color.n600},
  sheetNo: {
    fontFamily: font.extraBold,
    fontSize: 20,
    letterSpacing: -0.4,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  receivedBtn: {
    backgroundColor: color.accent,
    minHeight: 48,
    minWidth: 96,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 12,
  },
  receivedTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: color.white,
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  panelHead: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
    gap: 4,
  },
  card: {
    minHeight: 64,
    marginHorizontal: 18,
    marginTop: 12,
    borderWidth: 1,
    borderColor: color.ink,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 4,
  },
  cardOff: {borderColor: color.n400, opacity: 0.55},
  cardTitle: {
    fontFamily: font.extraBold,
    fontSize: 16,
    letterSpacing: -0.1,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  cardOffTxt: {color: color.n600},
  cardSub: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  fillLabel: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    marginTop: 12,
    marginBottom: 6,
    paddingHorizontal: 18,
  },
  fills: {
    flexDirection: 'row' as const,
    gap: 6,
    paddingHorizontal: 18,
  },
  fill: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 2,
  },
  fillOn: {borderColor: color.ink, backgroundColor: color.ink},
  fillTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    color: color.ink,
    textAlign: 'center' as const,
  },
  fillOnTxt: {color: color.onInk},
  rackList: {paddingHorizontal: 18, paddingTop: 8, gap: 6},
  rackRow: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingHorizontal: 12,
  },
  rackRowOn: {borderColor: color.ink, backgroundColor: color.n200},
  dot: {width: 8, height: 8},
  rackCode: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  noteWrap: {paddingHorizontal: 18, paddingTop: 14},
  form: {paddingHorizontal: 18, paddingTop: 16},
  skuError: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.accent700,
    marginTop: 6,
  },
  photoBtn: {
    borderWidth: 2,
    borderColor: color.ink,
    minHeight: 56,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    opacity: 0.55,
  },
  photoTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: color.ink,
  },
  rejectBtn: {
    minHeight: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  rejectTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: color.accent700,
  },
  recentRow: {
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  recentTxt: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
});
