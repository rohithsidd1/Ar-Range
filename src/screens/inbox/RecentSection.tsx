import React from 'react';
import {StyleSheet, View} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {recentReceived, recentResolved, recentReviewed} from '../../store/selectors';
import {Row, SectionHeader, Stack} from '../../ui/primitives';
import {atTime, RES_LABEL, userNameOf} from './shared';

/** Last 7 days of resolved / reviewed / received work. */
export const RecentSection = () => {
  const app = useAppData();
  const resolved = recentResolved(app.issues);
  const reviewed = recentReviewed(app.requests);
  const received = recentReceived(app.sheets);

  if (
    resolved.length === 0 &&
    reviewed.length === 0 &&
    received.length === 0
  ) {
    return (
      <View>
        <SectionHeader title="Recent" />
        <Row title="Nothing in the last 7 days." />
      </View>
    );
  }
  return (
    <View>
      <SectionHeader title="Recent · 7 days" />
      <Stack gap="x3">
        {resolved.map(i => {
          const sheet = app.sheets.find(s => s.id === i.sheetId);
          return (
            <Row
              key={`res-${i.id}`}
              title={
                i.resolution ? RES_LABEL[i.resolution] : 'Resolved'
              }
              sub={`${
                sheet ? `${sheet.number} · ` : ''
              }by ${userNameOf(app, i.resolvedBy)} · ${atTime(i.resolvedAt)}`}
            />
          );
        })}
        {reviewed.map(r => (
          <Row
            key={`rev-${r.id}`}
            title={r.status === 'approved' ? 'Approved' : 'Rejected'}
            sub={`${
              r.status === 'approved' ? r.name : r.rejectReason ?? ''
            } · ${atTime(r.reviewedAt)}`}
          />
        ))}
        {received.map(s => {
          const d = app.derived(s);
          return (
            <Row
              key={`rec-${s.id}`}
              title={`${s.number} received`}
              sub={`${d.totalUnits} units · ${atTime(s.completedAt)}`}
            />
          );
        })}
      </Stack>
    </View>
  );
};

void StyleSheet;