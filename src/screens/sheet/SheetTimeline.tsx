import React from 'react';

import type {SheetEvent, Sku, User} from '../../store/types';
import {Row, Stack} from '../../ui/primitives';
import {atTime, eventSentence} from './shared';

/** Append-only sheet history timeline. */
export const SheetTimeline = ({
  events,
  users,
  skus,
}: {
  events: SheetEvent[] | null;
  users: User[];
  skus: Sku[];
}) => {
  if (events == null) {
    return <SkeletonRows />;
  }
  if (events.length === 0) {
    return <SkeletonRows empty />;
  }
  return (
    <Stack gap="x3">
      {events.map(e => (
        <Row
          key={e.id}
          title={`${atTime(e.createdAt)} · ${e.actorName}`}
          sub={eventSentence(e, users, skus)}
        />
      ))}
    </Stack>
  );
};

const SkeletonRows = ({empty}: {empty?: boolean} = {}) =>
  empty ? (
    <Row title="No events yet." />
  ) : (
    <Row title="Loading history…" />
  );