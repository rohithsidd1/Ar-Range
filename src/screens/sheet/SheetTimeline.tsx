import React from 'react';
import {Text, View} from 'react-native';

import type {SheetEvent, Sku, User} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';
import {Kicker} from '../../ui/primitives';
import {atTime, eventSentence} from './shared';

export const SheetTimeline = ({
  events,
  users,
  skus,
}: {
  events: SheetEvent[] | null;
  users: User[];
  skus: Sku[];
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <>
      <Kicker pad>History</Kicker>
      {events == null ? (
        <Text style={styles.timelineEmpty}>Loading history…</Text>
      ) : events.length === 0 ? (
        <Text style={styles.timelineEmpty}>No events yet.</Text>
      ) : (
        events.map(e => (
          <View key={e.id} style={styles.event}>
            <Text style={styles.eventTime}>{atTime(e.createdAt)}</Text>
            <Text style={styles.eventBody}>
              {e.actorName} · {eventSentence(e, users, skus)}
            </Text>
          </View>
        ))
      )}
      <View style={{height: 24}} />
    </>
  );
};

const makeStyles = (color: Colors) => ({
  event: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    gap: 10,
  },
  eventTime: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    width: 44,
    fontVariant: ['tabular-nums' as const],
  },
  eventBody: {flex: 1, fontFamily: font.regular, fontSize: 13, color: color.ink},
  timelineEmpty: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
