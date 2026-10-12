import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData} from '../../store/AppStore';
import {lineById} from '../../store/selectors';
import type {IssueResolution, Rack, SheetIssue} from '../../store/types';
import {type IconName} from '../../ui/Icon';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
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
import {T} from '../../ui/T';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {confirm, success as hapticSuccess} from '../../platform';
import {ChoiceRow} from './ResolveChoices';
import {RackChooser, type RackCandidate} from './ResolveRack';
import {atTime, KIND_WORD, RES_WORD} from './shared';
import {useStrings} from '../../i18n/useStrings';

const FILL_KEYS = ['fillEmpty', 'fillLow', 'fillHalf', 'fillHigh', 'fillFull'] as const;

/**
 * An IN sheet's rack-change candidates (§20): the item's catalog links plus
 * the sheet's approved overrides, minus the rack the line is already on. The
 * server applies the same link-or-override rule to `resolve_issue`, so a pick
 * from this list is never refused.
 */
const boundChangeRacks = (
  app: ReturnType<typeof useAppData>,
  sheetId: string,
  skuId: string,
  currentRackId: string,
): Rack[] => {
  const byId = new Map<string, Rack>();
  app.racksFor(skuId).forEach(r => byId.set(r.id, r));
  (app.overridesFor(sheetId)[skuId] || []).forEach(r => byId.set(r.id, r));
  return [...byId.values()].filter(r => r.id !== currentRackId);
};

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
  const t = useStrings();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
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
       <BottomSheet title={t('inboxResolveTitle')} onClose={onClose} detents={['content', 'full']}>
        <T v="body" color="secondary">
           {t('inboxGoneLine')}
        </T>
      </BottomSheet>
    );
  }

  const isOut = sheet.type === 'out';
  const asked = line.qtyUnits;
  const counted = issue.countedQty;
  const canAccept = counted != null && !(isOut && counted > asked);
   const acceptWord = counted != null ? t('inboxAcceptFmt', {n: counted.toLocaleString('en-IN')}) : '';
  const differs = counted != null && counted !== asked;

  const candidates: RackCandidate[] = (
    isOut
      ? app.racks.filter(
          r =>
            r.id !== line.rackId &&
            app.availableOn(r.code, line.skuCode) >= asked,
        )
      : boundChangeRacks(app, sheet.id, line.skuId, line.rackId)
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
     const word = t(RES_WORD[resolution]);
    const ok = await confirm({
       title: t('inboxResolveAsksFmt', {word}),
       body: t('inboxResolveExplains'),
      ok: word,
       cancel: t('cancel'),
      destructive: resolution === 'dismissed',
    });
    if (!ok) {
      return;
    }
    setBusy(true);
    const result = await app.resolveIssueResult({
      issue: issue.id,
      resolution,
      newRack: rackId,
      note,
      fillLevel: resolution === 'accepted_count' ? fillLevel : null,
    });
    setBusy(false);
    if (result.error) {
      if (isAlreadyDone(result)) {
        hapticSuccess();
         app.say(t('inboxAlreadyDone'));
        onClose();
        return;
      }
      setError(result.error);
      return;
    }
    app.say(word);
    onClose();
  };

  const chosen = candidates.find(c => c.rack.id === rackId);
  const backlogQty = counted ?? asked;
  // OUT sheets have no backlog bucket: picked goods already travel to the desk
  // through the normal OUT flow (Desk tab → Received), so "to desk" is not an
  // answer to a problem on the way out and the option is never offered.
  const canBacklog = !isOut;
  const choices: Choice[] = [];
  if (canAccept && counted != null) {
    choices.push({
      resolution: 'accepted_count',
      word: acceptWord,
      icon: 'check',
      consequence:
        counted === 0
          ? t('inboxNothingMoves')
          : isOut
            ? t('inboxAcceptTakesFmt', {n: counted.toLocaleString('en-IN'), rack: line.rackCode})
            : t('inboxAcceptWritesFmt', {n: counted.toLocaleString('en-IN'), rack: line.rackCode}),
    });
  }
  choices.push(
    {
      resolution: 'rack_changed',
      word: t('inboxChangeRack'),
      icon: 'warehouse',
      // A rack change is only a decision once one is chosen. With no legal
      // rack at all there is nothing to decide, so the row says why rather
      // than sitting enabled and refusing the write with a server error.
      consequence: chosen
        ? t('inboxAcceptWritesFmt', {n: asked.toLocaleString('en-IN'), rack: chosen.rack.code})
        : candidates.length === 0
          ? isOut
            ? t('inboxNoRackWithStock')
            : t('inboxNoRackLinked')
          : t('inboxPickRack'),
    },
    {resolution: 'sent_back', word: t('inboxSendBack'), icon: 'undo-2', consequence: t('inboxRetryLine')},
    {resolution: 'dismissed', word: t('inboxDismissLine'), icon: 'circle-x', consequence: t('inboxNothingMoves')},
  );
  if (canBacklog) {
    choices.push({
      resolution: 'to_backlog',
      word: t('inboxResToBacklog'),
      icon: 'package',
      consequence: t('inboxToBacklogFmt', {
        qty: backlogQty.toLocaleString('en-IN'),
        item: line.skuName,
      }),
    });
  }
  const preselectBacklog = canBacklog && issue.kind === 'rack_full';

  return (
     <BottomSheet title={t('inboxResolveTitle')} onClose={onClose}>
      <Stack gap="x4">
        <Card>
          <Stack gap="x2">
            <T v="h2" numberOfLines={2}>
              {line.skuName}
            </T>
            <Stack gap="x2" direction="row" style={tags}>
               <Pill text={t(KIND_WORD[issue.kind])} tone="bad" />
              <RackTag code={line.rackCode} />
            </Stack>
            {differs ? (
              <T v="caption" color="bad" numeric>
                 {t('inboxOfFmt', {a: counted ?? 0, b: asked})}
              </T>
            ) : (
              <T v="caption" color="secondary" numeric>
                 {t('inboxOfFmt', {a: counted ?? 0, b: asked})}
              </T>
            )}
            {issue.note ? <T v="body">{issue.note}</T> : null}
             <T v="caption" color="secondary" numberOfLines={2}>
               {`${issue.raisedByName}, ${atTime(issue.createdAt)}`}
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
              on={preselectBacklog && c.resolution === 'to_backlog'}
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
               {t('inboxPickRack')}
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
               {t('inboxFillAfterFmt', {rack: line.rackCode})}
            </T>
            <Segmented
               options={FILL_KEYS.map((key, l) => ({label: t(key), value: String(l)}))}
              value={String(fillLevel)}
              onChange={v => setFillLevel(Number(v))}
            />
          </Stack>
        ) : null}

        <Field
           label={t('inboxNote')}
          value={note}
          onChange={t => {
            setNote(t);
            setError('');
          }}
           placeholder={t('inboxNotePlaceholder')}
          error={error || undefined}
        />

        {canAccept && counted != null ? (
          <View style={styles.sheetFooter}>
            <PrimaryButton
              label={acceptWord}
              onPress={() => {
                void run('accepted_count');
              }}
              busy={busy}
            />
          </View>
        ) : (
          <T v="caption" color="secondary" align="center">
             {t('inboxPickAResolution')}
          </T>
        )}
      </Stack>
    </BottomSheet>
  );
};

const makeStyles = (color: Colors) => ({
  /** Sheet footer: divider above the commit action. */
  sheetFooter: {
    borderTopWidth: 1,
    borderTopColor: color.divider,
    paddingTop: space.x3,
  },
});

const tags = {flexWrap: 'wrap' as const};
