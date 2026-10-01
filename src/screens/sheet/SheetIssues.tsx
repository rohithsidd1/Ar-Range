import React from 'react';
import type {SheetIssue} from '../../store/types';
import {Icon} from '../../ui/Icon';
import {Card, Row, Stack} from '../../ui/primitives';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {atTime, ISSUE_KIND_LABEL} from './shared';

/** Open problems on this sheet — Card emphasis out, jumps to the Inbox. */
export const SheetIssues = ({
  issues,
  onOpenIssue,
}: {
  issues: SheetIssue[];
  onOpenIssue: (id: string) => void;
}) => {
  if (issues.length === 0) return null;
  return (
    <Stack gap="x3">
      {issues.map(i => (
        <Card key={i.id} emphasis="out" gapless onPress={() => onOpenIssue(i.id)}>
          <Row
            leading={<Icon name="alert-triangle" size={20} />}
            title={
              ISSUE_KIND_LABEL[i.kind] || i.kind
            }
            sub={[
              i.countedQty != null ? `counted ${i.countedQty}` : null,
              `${i.raisedByName} · ${atTime(i.createdAt)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
            trailing={i.voicePath ? <VoiceNotePlayer path={i.voicePath} /> : undefined}
          />
        </Card>
      ))}
    </Stack>
  );
};
