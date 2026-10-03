import React, {useRef, useState} from 'react';
import {ScrollView} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData} from '../../store/AppStore';
import {lineById} from '../../store/selectors';
import type {IssueResolution, SheetIssue} from '../../store/types';
import {space} from '../../theme/tokens';
import {type IconName} from '../../ui/Icon';
import {
  BottomSheet,
  Card,
  Field,
  Pill,
  PrimaryButton,
  RackTag,
  Segmented,
  Stack,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {confirm, success as hapticSuccess} from '../../platform';
import {ChoiceRow} from './ResolveChoices';
import {RackChooser, type RackCandidate} from './ResolveRack';
import {atTime, KIND_WORD, RES_WORD} from './shared';
import {inboxStrings as s} from './strings';

const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'] as const;

/** One resolution as the frame words it: glyph, word, and what it does. */
type Choice = {
  resolution: IssueResolution;
  word: string;
  icon: IconName;
  consequence: string;
};

/**
 * `24 — Resolve` — the full-height BottomSheet a manager clears a problem from.
 *
 * The card leads with what is in dispute: the item, the rack, and the counted
 * pair in red when the picker and the sheet disagree. Below it the four
 * resolutions the frame draws, each a row of glyph, word and consequence, and
 * each asked about through the platform confirm before it writes — the panel
 * stays open until the write lands, so a refusal never looks like a result.
 *
 * Accepting a count is the one resolution with its own button in the bar,
 * because it is the one a manager reaches for; with no count from the picker
 * there is nothing to accept, so the button is not drawn at all rather than
 * drawn disabled — a disabled accept would invite a guess.
 */
export const ResolvePanel = ({
  issue,
  onClose,
}: {
  issue: SheetIssue;
  onClose: () => void;
}) => {
  const app = useAppData();
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [rackId, setRackId] = useState<string | null>(null);
  const [fillLevel, setFillLevel] = useState(0);
  const [error, setError] = useState('');
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const sheet = app.sheets.find(sh => sh.id === issue.sheetId);
  const line = lineById(app.sheets, issue.lineId);

  if (!sheet || !line) {
    return (
      <BottomSheet title={s.resolveTitle} onClose={onClose}>
        <T v="body" color="secondary">
          {s.goneLine}
        </T>
      </BottomSheet>
    );
  }

  const isOut = sheet.type === 'out';
  const asked = line.qtyUnits;
  const counted = issue.countedQty;
  const canAccept = counted != null && !(isOut && counted > asked);
  const acceptWord = counted != null ? s.accept(counted) : '';
  const differs = counted != null && counted !== asked;

  const candidates: RackCandidate[] = (
    isOut
      ? app.racks.filter(
          r =>
            r.id !== line.rackId &&
            app.availableOn(r.code, line.skuCode) >= asked,
        )
      : app.racks.filter(r => r.id !== line.rackId)
  )
    .sort((a, b) => a.code.localeCompare(b.code))
    .map(r => ({
      rack: r,
      available: app.availableOn(r.code, line.skuCode),
      onHand: app.rackUnits(r.code),
    }));

  const run = async (resolution: IssueResolution) => {
    if (busyRef.current) {
      return;
    }
    const word = RES_WORD[resolution];
    const ok = await confirm({
      title: s.resolveAsks(word),
      body: s.resolveExplains,
      ok: word,
      cancel: s.cancel,
      destructive: resolution === 'dismissed',
    });
    if (!ok) {
      return;
    }
    setBusy(true);
    const err = await app.resolveIssue({
      issue: issue.id,
      resolution,
      newRack: rackId,
      note,
      fillLevel: resolution === 'accepted_count' ? fillLevel : null,
    });
    setBusy(false);
    if (err) {
      if (isAlreadyDone(err)) {
        hapticSuccess();
        app.say(s.alreadyDone);
        onClose();
        return;
      }
      setError(err);
      return;
    }
    app.say(word);
    onClose();
  };

  const choices: Choice[] = [];
  if (canAccept && counted != null) {
    choices.push({
      resolution: 'accepted_count',
      word: acceptWord,
      icon: 'check',
      consequence:
        counted === 0
          ? s.nothingMoves
          : isOut
            ? s.acceptTakes(counted, line.rackCode)
            : s.acceptWrites(counted, line.rackCode),
    });
  }
  const chosen = candidates.find(c => c.rack.id === rackId);
  choices.push(
    {
      resolution: 'rack_changed',
      word: s.changeRack,
      icon: 'warehouse',
      consequence: chosen ? s.acceptWrites(asked, chosen.rack.code) : s.pickRack,
    },
    {resolution: 'sent_back', word: s.sendBack, icon: 'undo-2', consequence: s.retryLine},
    {resolution: 'dismissed', word: s.dismissLine, icon: 'circle-x', consequence: s.nothingMoves},
  );

  return (
    <BottomSheet title={s.resolveTitle} onClose={onClose}>
      <ScrollView
        style={sheetBody}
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
              <Stack gap="x2" direction="row" style={tags}>
                <Pill text={KIND_WORD[issue.kind]} tone="bad" />
                <RackTag code={line.rackCode} />
              </Stack>
              {differs ? (
                <T v="caption" color="bad" numeric>
                  {s.of(counted ?? 0, asked)}
                </T>
              ) : (
                <T v="caption" color="secondary" numeric>
                  {s.of(counted ?? 0, asked)}
                </T>
              )}
              {issue.note ? <T v="body">{issue.note}</T> : null}
              <T v="caption" color="secondary" numberOfLines={1}>
                {`${issue.raisedByName} · ${atTime(issue.createdAt)}`}
              </T>
              {issue.voicePath ? <VoiceNotePlayer path={issue.voicePath} /> : null}
            </Stack>
          </Card>

          <Stack gap="x2">
            {choices.map(c => (
              <ChoiceRow
                key={c.resolution}
                word={c.word}
                icon={c.icon}
                consequence={c.consequence}
                on={false}
                disabled={busy || (c.resolution === 'rack_changed' && !chosen)}
                onPress={() => {
                  void run(c.resolution);
                }}
              />
            ))}
          </Stack>

          {candidates.length > 0 ? (
            <Stack gap="x2">
              <T v="label" color="secondary">
                {s.pickRack}
              </T>
              <RackChooser
                candidates={candidates}
                selected={rackId}
                isOut={isOut}
                onPick={setRackId}
              />
            </Stack>
          ) : null}

          {canAccept && counted != null && counted > 0 ? (
            <Stack gap="x2">
              <T v="label" color="secondary">
                {s.fillAfter(line.rackCode)}
              </T>
              <Segmented
                options={FILL_LABELS.map((label, l) => ({label, value: String(l)}))}
                value={String(fillLevel)}
                onChange={v => setFillLevel(Number(v))}
              />
            </Stack>
          ) : null}

          <Field
            label={s.note}
            value={note}
            onChange={t => {
              setNote(t);
              setError('');
            }}
            placeholder={s.notePlaceholder}
            error={error || undefined}
          />

          {canAccept && counted != null ? (
            <PrimaryButton
              label={acceptWord}
              onPress={() => {
                void run('accepted_count');
              }}
              busy={busy}
            />
          ) : (
            <T v="caption" color="secondary" align="center">
              {s.pickAResolution}
            </T>
          )}
        </Stack>
      </ScrollView>
    </BottomSheet>
  );
};

const sheetBody = {maxHeight: 620};
const tags = {flexWrap: 'wrap' as const};
