import React, {useRef, useState} from 'react';
import {Alert, Pressable, Text, View} from 'react-native';

import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData, useAppUi} from '../../store/AppStore';
import {lineById} from '../../store/selectors';
import type {IssueResolution, Rack, SheetIssue} from '../../store/types';
import {useTheme, useThemedStyles} from '../../theme';
import {EmptyWarn, Field} from '../../ui/primitives';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {vibrateSuccess} from '../../utils/haptics';
import {atTime, BackRow, FILL_LABELS, KIND_LABEL, makeStyles, RES_LABEL} from './shared';

export const ResolvePanel = ({
  issue,
  onClose,
}: {
  issue: SheetIssue;
  onClose: () => void;
}) => {
  const app = useAppData();
  const ui = useAppUi();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [newRackId, setNewRackId] = useState<string | null>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const sheet = app.sheets.find(s => s.id === issue.sheetId);
  const line = lineById(app.sheets, issue.lineId);
  const rack = line
    ? (app.racks.find(r => r.id === line.rackId) ?? null)
    : null;
  const [fillLevel, setFillLevel] = useState<number>(rack?.fillLevel ?? 0);

  if (sheet == null || line == null) {
    return (
      <>
        <BackRow onBack={onClose} />
        <EmptyWarn text="That line is no longer on this sheet." />
      </>
    );
  }

  const isOut = sheet.type === 'out';
  const counted = issue.countedQty;
  const shortfall = counted != null ? line.qtyUnits - counted : 0;

  const acceptVisible =
    counted != null && !(isOut && counted > line.qtyUnits);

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
    ? (app.racks.find(r => r.id === newRackId) ?? null)
    : null;

  const run = async (
    resolution: IssueResolution,
    consequence: string,
    opts?: {rackId?: string | null; fill?: number | null},
  ) => {
    Alert.alert(
      {accepted_count: 'Accept count?', rack_changed: 'Change rack?', sent_back: 'Send back?', dismissed: 'Dismiss line?'}[
        resolution
      ],
      consequence,
      [
        {text: 'CANCEL', style: 'cancel'},
        {
          text: 'CONFIRM',
          onPress: async () => {
            if (busyRef.current) return;
            setBusy(true);
            const err = await app.resolveIssue({
              issue: issue.id,
              resolution,
              newRack: opts?.rackId ?? null,
              note,
              fillLevel: opts?.fill ?? null,
            });
            setBusy(false);
            if (err) {
              if (isAlreadyDone(err)) {
                vibrateSuccess();
                app.say('Already recorded');
                onClose();
                return;
              }
              app.setBanner({title: 'Not resolved', text: err});
              return;
            }
            app.say(`${RES_LABEL[resolution]}.`);
            onClose();
          },
        },
      ],
    );
  };

  const card = (
    title: string,
    consequence: string,
    onPress: () => void,
    disabled?: boolean,
  ) => (
    <Pressable
      key={title}
      onPress={busy || disabled ? undefined : onPress}
      disabled={busy || disabled}
      style={[styles.card, (busy || disabled) && styles.cardOff]}>
      <Text style={[styles.cardTitle, (busy || disabled) && styles.cardOffTxt]}>
        {busy ? 'WORKING…' : title}
      </Text>
      <Text style={styles.cardSub}>{consequence}</Text>
    </Pressable>
  );

  return (
    <>
      <BackRow onBack={onClose} />
      {ui.banner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{ui.banner.title}</Text>
          <Text style={styles.bannerText}>{ui.banner.text}</Text>
        </View>
      ) : null}
      <View style={styles.panelHead}>
        <Text style={styles.kicker}>
          {sheet.number} · line {line.position}
        </Text>
        <Text style={styles.name}>{line.skuName}</Text>
        <Text style={styles.meta}>
          {line.qtyUnits} → {line.rackCode} ·{' '}
          {KIND_LABEL[issue.kind] ?? issue.kind}
        </Text>
        <Text style={[styles.meta, counted != null && counted !== line.qtyUnits && styles.diff]}>
          Sheet says {line.qtyUnits}
          {counted != null ? ` · picker counted ${counted}` : ' · no count given'}
        </Text>
        {issue.note ? <Text style={styles.note}>{issue.note}</Text> : null}
        <Text style={styles.meta}>
          by {issue.raisedByName} · {atTime(issue.createdAt)}
          {issue.voicePath ? ' · voice note' : ''}
        </Text>
        {issue.voicePath ? (
          <VoiceNotePlayer path={issue.voicePath} />
        ) : null}
      </View>
      {acceptVisible && counted != null ? (
        <>
          {card(`ACCEPT COUNT ${counted}`, acceptConsequence, () =>
            void run('accepted_count', acceptConsequence, {fill: fillLevel}),
          )}
          {counted > 0 ? (
            <>
              <Text style={styles.fillLabel}>
                Fill of {line.rackCode} after this
              </Text>
              <View style={styles.fills}>
                {FILL_LABELS.map((label, level) => (
                  <Pressable
                    key={label}
                    onPress={() => setFillLevel(level)}
                    style={[
                      styles.fill,
                      fillLevel === level && styles.fillOn,
                    ]}>
                    <Text
                      style={[
                        styles.fillTxt,
                        fillLevel === level && styles.fillOnTxt,
                      ]}>
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </>
      ) : null}
      {card(
        'CHANGE RACK',
        newRack
          ? `Cancels this line and creates a new one on ${newRack.code} for the same picker.`
          : 'Pick a rack below first.',
        () => {
          if (newRack == null) {
            return;
          }
          void run(
            'rack_changed',
            `Cancels this line and creates a new one on ${newRack.code} for the same picker.`,
            {rackId: newRack.id},
          );
        },
        newRack == null,
      )}
      <View style={styles.rackList}>
        {rackOptions.map(r => {
          const selected = r.id === newRackId;
          const stat = isOut
            ? `available ${app.availableOn(r.code, line.skuCode)}`
            : `on hand ${app.rackUnits(r.code)}`;
          return (
            <Pressable
              key={r.id}
              onPress={() => setNewRackId(selected ? null : r.id)}
              style={[styles.rackRow, selected && styles.rackRowOn]}>
              <View
                style={[
                  styles.dot,
                  {backgroundColor: color.fill[app.rackFillColor(r.fillLevel)]},
                ]}
              />
              <Text style={styles.rackCode}>{r.code}</Text>
              <Text style={styles.meta}>{stat}</Text>
            </Pressable>
          );
        })}
        {rackOptions.length === 0 ? (
          <Text style={styles.empty}>
            {isOut
              ? 'No other rack holds enough available stock.'
              : 'No other rack to move to.'}
          </Text>
        ) : null}
      </View>
      {card('SEND BACK', 'Picker retries the same line.', () =>
        void run('sent_back', 'Picker retries the same line.'),
      )}
      {card(
        'DISMISS LINE',
        isOut
          ? 'Cancels the line. Nothing moves. Reservation released.'
          : 'Cancels the line. Nothing moves.',
        () =>
          void run(
            'dismissed',
            isOut
              ? 'Cancels the line. Nothing moves. Reservation released.'
              : 'Cancels the line. Nothing moves.',
          ),
      )}
      <View style={styles.noteWrap}>
        <Field
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          placeholder="Told the picker…"
        />
      </View>
    </>
  );
};
