import React from 'react';
import {Text, View} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {recentReceived, recentResolved, recentReviewed} from '../../store/selectors';
import {useThemedStyles} from '../../theme';
import {Kicker} from '../../ui/primitives';
import {atTime, makeStyles, RES_LABEL, userNameOf} from './shared';

export const RecentSection = () => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const resolved = recentResolved(app.issues);
  const reviewed = recentReviewed(app.requests);
  const received = recentReceived(app.sheets);
  if (
    resolved.length === 0 &&
    reviewed.length === 0 &&
    received.length === 0
  ) {
    return <Text style={styles.empty}>Nothing in the last 7 days.</Text>;
  }
  return (
    <>
      <Kicker pad>Recent · 7 days</Kicker>
      {resolved.map(i => {
        const sheet = app.sheets.find(s => s.id === i.sheetId);
        return (
          <View key={`res-${i.id}`} style={styles.recentRow}>
            <Text style={styles.recentTxt}>
              {i.resolution ? RES_LABEL[i.resolution] : 'Resolved'}
              {sheet ? ` · ${sheet.number}` : ''} by{' '}
              {userNameOf(app, i.resolvedBy)} · {atTime(i.resolvedAt)}
            </Text>
          </View>
        );
      })}
      {reviewed.map(r => (
        <View key={`rev-${r.id}`} style={styles.recentRow}>
          <Text style={styles.recentTxt}>
            {r.status === 'approved'
              ? `Approved · ${r.name}`
              : `Rejected: ${r.rejectReason ?? ''}`}{' '}
            · {atTime(r.reviewedAt)}
          </Text>
        </View>
      ))}
      {received.map(s => {
        const d = app.derived(s);
        return (
          <View key={`rec-${s.id}`} style={styles.recentRow}>
            <Text style={styles.recentTxt}>
              {s.number} · {d.totalUnits} units · {atTime(s.completedAt)}
            </Text>
          </View>
        );
      })}
    </>
  );
};
