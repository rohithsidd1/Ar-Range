import React from 'react';
import {Pressable, Text, View} from 'react-native';

import type {SheetIssue} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';
import {Kicker} from '../../ui/primitives';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {atTime, ISSUE_KIND_LABEL} from './shared';

export const SheetIssues = ({
  issues,
  onOpenIssue,
}: {
  issues: SheetIssue[];
  onOpenIssue: (id: string) => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  if (issues.length === 0) return null;
  return (
    <>
      <Kicker pad>Problems</Kicker>
      {issues.map(i => (
        <View key={i.id} style={styles.issue}>
          <Pressable
            onPress={() => onOpenIssue(i.id)}
            style={styles.issueNav}>
            <Text style={styles.issueKind}>
              {ISSUE_KIND_LABEL[i.kind] || i.kind}
              {i.countedQty != null ? ` · counted ${i.countedQty}` : ''}
            </Text>
            {i.note ? (
              <Text style={styles.issueNote}>{i.note}</Text>
            ) : null}
            <Text style={styles.issueMeta}>
              {i.raisedByName} · {atTime(i.createdAt)}
              {i.voicePath ? ' · voice note' : ''}
            </Text>
          </Pressable>
          {i.voicePath ? (
            <VoiceNotePlayer path={i.voicePath} />
          ) : (
            <Text style={styles.issueChev}>›</Text>
          )}
        </View>
      ))}
    </>
  );
};

const makeStyles = (color: Colors) => ({
  issue: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    borderLeftWidth: 4,
    borderLeftColor: color.accent,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  issueMain: {flex: 1, minWidth: 0},
  issueNav: {flex: 1, minWidth: 0},
  issueKind: {fontFamily: font.extraBold, fontSize: 15, color: color.ink},
  issueNote: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 2,
  },
  issueMeta: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    marginTop: 2,
    fontVariant: ['tabular-nums' as const],
  },
  issueChev: {fontFamily: font.regular, fontSize: 16, color: color.n600},
});
