import React, {useRef, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData} from '../../store/AppStore';
import {lineById} from '../../store/selectors';
import type {IssueResolution, Rack, SheetIssue} from '../../store/types';
import {useTheme, useThemedStyles} from '../../theme';
import {space} from '../../theme/tokens';
import {
  BottomSheet,
  BottomSheetAction,
  Card,
  Field,
  PrimaryButton,
  Row,
  Segmented,
  Stack,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {success as hapticSuccess} from '../../platform';
import {atTime, FILL_LABELS, KIND_LABEL, RES_LABEL} from './shared';

type Pending = {
  title?: string;
  body?: string;
  resolution: IssueResolution;
  rackId?: string | null;
  fill?: number | null;
};

/** Resolve a raised problem — full-height BottomSheet. */
export const ResolvePanel = ({
  issue,
  onClose,
}: {
  issue: SheetIssue;
  onClose: () => void;
}) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [newRackId, setNewRackId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState('');
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const sheet = app.sheets.find(s => s.id === issue.sheetId);
  const line = lineById(app.sheets, issue.lineId);
  const rack = line ? app.racks.find(r => r.id === line.rackId) ?? null : null;
  const [fillLevel, setFillLevel] = useState<number>(rack?.fillLevel ?? 0);

  if (sheet == null || line == null) {
    return (
      <BottomSheet title="Problem" onClose={onClose}>
        <T v="body" color="secondary">
          That line is no longer on this sheet.
        </T>
      </BottomSheet>
    );
  }

  const isOut = sheet.type === 'out';
  const counted = issue.countedQty;
  const shortfall = counted != null ? line.qtyUnits - counted : 0;
  const acceptVisible = counted != null && !(isOut && counted > line.qtyUnits);
  const acceptConsequence =
    counted == null
      ? ''
      : counted === 0
        ? 'Cancels this line. Nothing moves.'
        : isOut
          ? `Takes ${counted} from ${line.rackCode} and releases the rest of the reservation.`
          : `Writes ${counted} onto ${line.rackCode}. Shortfall ${shortfall} is recorded.`;

  const rackOptions: Rack[] = (
    isOut
      ? app.racks.filter(
          r =>
            r.id !== line.rackId &&
            app.availableOn(r.code, line.skuCode) >= line.qtyUnits,
        )
      : app.racks.filter(r => r.id !== line.rackId)
  ).sort((a, b) => a.code.localeCompare(b.code));
  const newRack = newRackId
    ? app.racks.find(r => r.id === newRackId) ?? null
    : null;

  const run = async (p: Pending) => {
    setPending(null);
    if (busyRef.current) return;
    setBusy(true);
    const err = await app.resolveIssue({
      issue: issue.id,
      resolution: p.resolution,
      newRack: p.rackId ?? null,
      note,
      fillLevel: p.fill ?? null,
    });
    setBusy(false);
    if (err) {
      if (isAlreadyDone(err)) {
        hapticSuccess();
        app.say('Already recorded');
        onClose();
        return;
      }
      setError(err);
      return;
    }
    app.say(`${RES_LABEL[p.resolution]}.`);
    onClose();
  };

  const actionCard = (
    title: string,
    consequence: string,
    p: Pending,
    disabled?: boolean,
  ) => (
    <Card
      gapless
      emphasis={disabled ? 'none' : 'in'}
      onPress={busy || disabled ? undefined : () => setPending(p)}>
      <Row title={busy ? 'Working…' : title} sub={consequence} />
    </Card>
  );

  return (
    <BottomSheet title={`${sheet.number} · line ${line.position}`} onClose={onClose}>
      <ScrollView
        style={{maxHeight: 620}}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: Math.max(insets.bottom, space.x4),
        }}>
        <Stack gap="x4">
          <Card>
            <Stack gap="x2">
              <T v="h2" numberOfLines={2}>
                {line.skuName}
              </T>
              <T v="caption" color="secondary">
                {`${line.qtyUnits} → ${line.rackCode} · ${
                  KIND_LABEL[issue.kind] ?? issue.kind
                }`}
              </T>
              <T
                v="caption"
                color={
                  counted != null && counted !== line.qtyUnits ? 'accent' : 'secondary'
                }
                numeric>
                {counted != null
                  ? `Sheet says ${line.qtyUnits} · counted ${counted}`
                  : `Sheet says ${line.qtyUnits} · no count given`}
              </T>
              {issue.note ? <T v="body">{issue.note}</T> : null}
              <T v="caption" color="secondary">
                {`by ${issue.raisedByName} · ${atTime(issue.createdAt)}`}
              </T>
              {issue.voicePath ? (
                <VoiceNotePlayer path={issue.voicePath} />
              ) : null}
            </Stack>
          </Card>

          {acceptVisible && counted != null ? (
            <>
              {actionCard(
                `Accept count ${counted}`,
                acceptConsequence,
                {resolution: 'accepted_count', fill: fillLevel},
              )}
              {counted > 0 ? (
                <Stack gap="x2">
                  <T v="label" color="secondary">
                    Fill of {line.rackCode} after this
                  </T>
                  <Segmented
                    options={FILL_LABELS.map((label, level) => ({
                      label,
                      value: String(level),
                    }))}
                    value={String(fillLevel)}
                    onChange={v => setFillLevel(Number(v))}
                  />
                </Stack>
              ) : null}
            </>
          ) : null}

          {actionCard(
            'Change rack',
            newRack
              ? `Cancels this line and creates a new one on ${newRack.code} for the same picker.`
              : 'Pick a rack below first.',
            {resolution: 'rack_changed', rackId: newRack?.id ?? null},
            newRack == null,
          )}
          <Stack gap="x2">
            {rackOptions.map(r => {
              const selected = r.id === newRackId;
              return (
                <Card
                  key={r.id}
                  gapless
                  emphasis={selected ? 'in' : 'none'}
                  onPress={() => setNewRackId(selected ? null : r.id)}>
                  <Row
                    title={r.code}
                    sub={
                      isOut
                        ? `available ${app.availableOn(r.code, line.skuCode)}`
                        : `on hand ${app.rackUnits(r.code)}`
                    }
                    leading={
                      <View
                        style={[
                          styles.dot,
                          {backgroundColor: color.fill[app.rackFillColor(r.fillLevel)]},
                        ]}
                      />
                    }
                  />
                </Card>
              );
            })}
            {rackOptions.length === 0 ? (
              <T v="body" color="secondary">
                {isOut
                  ? 'No other rack holds enough available stock.'
                  : 'No other rack to move to.'}
              </T>
            ) : null}
          </Stack>

          {actionCard('Send back', 'Picker retries the same line.', {
            resolution: 'sent_back',
          })}
          {actionCard(
            'Dismiss line',
            isOut
              ? 'Cancels the line. Nothing moves. Reservation released.'
              : 'Cancels the line. Nothing moves.',
            {resolution: 'dismissed'},
          )}

          <Field
            label="Note (optional)"
            value={note}
            onChange={t => {
              setNote(t);
              setError('');
            }}
            placeholder="Told the picker…"
            error={error || undefined}
          />
        </Stack>
      </ScrollView>

      {pending ? (
        <BottomSheet
          title={pending.title ?? 'Confirm'}
          onClose={() => setPending(null)}>
          <T v="body" color="secondary">
            {pending.body ?? 'This writes to the sheet and the ledger.'}
          </T>
          <PrimaryButton
            label="CONFIRM"
            onPress={() => void run(pending)}
            busy={busy}
          />
          <BottomSheetAction label="Cancel" onPress={() => setPending(null)} />
        </BottomSheet>
      ) : null}
    </BottomSheet>
  );
};

const makeStyles = () => ({
  dot: {width: 8, height: 8},
});