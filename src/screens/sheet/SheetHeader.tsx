import React from 'react';
import {StyleSheet, View} from 'react-native';

import {
  ageLabel,
  draftAgeMinutes,
  isStaleDraft,
} from '../../store/selectors';
import type {Sheet, SheetDerived} from '../../store/types';
import {space} from '../../theme/tokens';
import {Banner, Card, Pill, Row, Stack, Stat} from '../../ui/primitives';
import {T} from '../../ui/T';
import {atTime, statusLabel, statusTone} from './shared';

export const SheetHeader = ({
  sheet,
  derived,
  banner,
}: {
  sheet: Sheet;
  derived: SheetDerived;
  banner: {title: string; text: string} | null;
}) => {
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
      'Completed',
      `${sheet.completedByName || 'Someone'} · ${atTime(sheet.completedAt)}`,
    ]);
  }
  if (sheet.cancelledAt) {
    meta.push([
      'Cancelled',
      `${sheet.cancelledByName || 'Someone'} · ${atTime(sheet.cancelledAt)}${
        sheet.cancelReason ? ` · ${sheet.cancelReason}` : ''
      }`,
    ]);
  }
  if (sheet.note) meta.push(['Note', sheet.note]);

  return (
    <View>
      {banner ? (
        <Banner tone="bad" text={`${banner.title} · ${banner.text}`} />
      ) : null}
      <Card>
        <Stack gap="x3">
          <Stack gap="x2" direction="row">
            <Pill text={sheet.type === 'out' ? 'OUT' : 'IN'} tone={sheet.type === 'out' ? 'out' : 'in'} />
            <Pill text={statusLabel(sheet.status)} tone={statusTone(sheet.status)} />
          </Stack>
          {sheet.status === 'draft' ||
          (sheet.status === 'open' && sheet.assignedTo == null) ? (
            <T v="caption" color="secondary">
              {`started ${ageLabel(draftAgeMinutes(sheet))}${
                isStaleDraft(sheet) ? ' · STALE' : ''
              }`}
            </T>
          ) : null}
          <View style={{gap: space.x2}}>
            {meta.map(([k, v]) => (
              <Row key={k} title={k} sub={v} />
            ))}
          </View>
          <View style={styles.stats}>
            <View style={styles.statCell}>
              <Stat
                label="Lines"
                value={String(derived.totalLines)}
                unit="lines"
              />
            </View>
            <View style={styles.statCell}>
              <Stat label="Done" value={String(derived.doneLines)} unit="lines" />
            </View>
            <View style={styles.statCell}>
              <Stat
                label="Units"
                value={derived.totalUnits.toLocaleString('en-IN')}
                unit="units"
              />
            </View>
          </View>
        </Stack>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  stats: {flexDirection: 'row', gap: space.x3},
  statCell: {flex: 1, minWidth: 0},
});