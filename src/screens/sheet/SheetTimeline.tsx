import React from 'react';
import {View} from 'react-native';

import type {SheetEvent, User} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon, type IconName} from '../../ui/Icon';
import {Card, Skeleton} from '../../ui/primitives';
import {T} from '../../ui/T';
import {atTime, eventSentence, eventTone, glyphFor} from './shared';

/**
 * TIMELINE — one card of caption rows, as `23 — In progress` draws it: a 36 px
 * tinted disc, the event, and the time on the right.
 */
export const SheetTimeline = ({
  events,
  users,
  skus,
}: {
  events: SheetEvent[] | null;
  users: User[];
  skus: Parameters<typeof eventSentence>[2];
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const glyph = glyphFor(color);
  const discTone = DISC_TONE(color);
  if (events == null) {
    return (
      <View style={styles.gap}>
        <Skeleton h={40} />
        <Skeleton h={40} />
      </View>
    );
  }
  return (
    <Card gapless>
      {events.map((e, i) => {
        const tone = eventTone(e.kind);
        return (
          <View key={e.id}>
            {i > 0 ? <View style={styles.hairline} /> : null}
            <View style={styles.row}>
              <View style={[styles.disc, {backgroundColor: discTone[tone]}]}>
                <Icon name={EVENT_ICON[e.kind] ?? 'info'} size={20} color={glyph[tone]} />
              </View>
              <View style={styles.text}>
                <T v="h3" numberOfLines={2}>
                  {eventSentence(e, users, skus)}
                </T>
              </View>
               <T v="caption" color="secondary" numberOfLines={2}>
                {atTime(e.createdAt)}
              </T>
            </View>
          </View>
        );
      })}
    </Card>
  );
};

const EVENT_ICON: Record<string, IconName> = {
  created: 'plus',
  line_added: 'package',
  line_removed: 'x',
  opened: 'clipboard-list',
  assigned: 'user',
  reassigned: 'undo-2',
  line_confirmed: 'circle-check',
  line_escalated: 'circle-alert',
  issue_resolved: 'badge-check',
  line_cancelled: 'x',
  picked: 'shopping-cart',
  completed: 'circle-check',
  cancelled: 'circle-x',
  line_backlogged: 'package',
  backlog_kept_at_desk: 'package',
  backlog_received: 'shopping-cart',
  line_from_backlog: 'package',
};

type Tone = 'red' | 'green' | 'blue' | 'amber' | 'grey';

/** Disc fill per tone, resolved from the palette (never a literal). */
const DISC_TONE = (color: {
  tint: {red: string; green: string; blue: string; amber: string; grey: string};
}): Record<Tone, string> => ({
  red: color.tint.red,
  green: color.tint.green,
  blue: color.tint.blue,
  amber: color.tint.amber,
  grey: color.tint.grey,
});

const makeStyles = (color: Colors) => ({
  gap: {gap: space.x3},
  hairline: {height: 1, backgroundColor: color.divider},
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingVertical: space.x3,
  },
  disc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  text: {flex: 1, minWidth: 0},
});
