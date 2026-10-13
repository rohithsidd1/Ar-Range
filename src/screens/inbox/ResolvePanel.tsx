import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData} from '../../store/AppStore';
import {lineById} from '../../store/selectors';
import type {IssueResolution, Rack, SheetIssue} from '../../store/types';
import {Icon, type IconName} from '../../ui/Icon';
import {useThemedStyles, useTheme, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  BottomSheet,
  Card,
  Field,
  PrimaryButton,
  RackTag,
  Stack,
} from '../../ui/primitives';
import {FillLevelRows} from '../../ui/fillLevels';
import {T} from '../../ui/T';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {confirm, success as hapticSuccess} from '../../platform';
import {ChoiceRow} from './ResolveChoices';
import {RackChooser, type RackCandidate} from './ResolveRack';
import {FILL_LABELS} from '../picker/shared';
import {atTime, KIND_WORD, RES_WORD} from './shared';
import {useStrings} from '../../i18n/useStrings';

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

/** One resolution as the frame words it: glyph, word, what it does, and the
 *  full story behind it — the popup and the (i) sheet both speak `details`. */
type Choice = {
  resolution: IssueResolution;
  word: string;
  icon: IconName;
  consequence: string;
  details: string;
};

/** The problem box's glyph per kind — the picker's own five, mirrored here. */
const PROBLEM_ICON: Record<SheetIssue['kind'], IconName> = {
  rack_full: 'package',
  short_stock: 'arrow-down-to-line',
  wrong_item: 'scan-line',
  damaged: 'archive',
  other: 'more-horizontal',
};

/**
 * `24 — Resolve` — the full-height BottomSheet a manager clears a problem from.
 *
 * Two cards lead. The first is identity: the item and its rack. The second is
 * the problem itself, IN A BOX — never a tag. A status pill says what
 * something is ("RACK FULL" as a label); it does not say what is wrong, how
 * much, or what the picker said, and the manager decides from the story. So
 * the story gets its own box: the kind as a title, one plain sentence with
 * the numbers, the counted pair, the picker's words and voice, and who
 * raised it when.
 *
 * Below it the resolutions, each a row of glyph, word and consequence, and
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
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [rackId, setRackId] = useState<string | null>(null);
  const [fillLevel, setFillLevel] = useState(0);
  const [error, setError] = useState('');
  const [infoChoice, setInfoChoice] = useState<Choice | null>(null);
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

  // The problem box's one plain sentence, with the numbers in it. Each kind
  // says what is actually wrong — never the kind word alone, never a tag.
  const problemSentence =
    issue.kind === 'rack_full'
      ? t('inboxProblemRackFullFmt', {
          rack: line.rackCode,
          qty: asked.toLocaleString('en-IN'),
          item: line.skuName,
        })
      : issue.kind === 'short_stock'
        ? counted != null
          ? t('inboxProblemShortFmt', {a: counted, b: asked, rack: line.rackCode})
          : t('inboxProblemShortNoCountFmt', {b: asked, rack: line.rackCode})
        : issue.kind === 'wrong_item'
          ? t('inboxProblemWrongFmt', {rack: line.rackCode, item: line.skuName})
          : issue.kind === 'damaged'
            ? t('inboxProblemDamagedFmt', {rack: line.rackCode})
            : t('inboxProblemOtherFmt', {rack: line.rackCode});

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

  const chosen = candidates.find(c => c.rack.id === rackId);
  const backlogQty = counted ?? asked;
  // OUT sheets have no backlog bucket: picked goods already travel to the desk
  // through the normal OUT flow (Desk tab → Received), so "to desk" is not an
  // answer to a problem on the way out and the option is never offered.
  const canBacklog = !isOut;
  const countedWord = (counted ?? 0).toLocaleString('en-IN');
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
      details:
        counted === 0
          ? t('inboxAcceptZeroDetails')
          : isOut
            ? t('inboxAcceptOutDetailsFmt', {n: countedWord, rack: line.rackCode})
            : t('inboxAcceptInDetailsFmt', {n: countedWord, rack: line.rackCode}),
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
      details: chosen
        ? t('inboxRackChangeDetailsFmt', {
            n: asked.toLocaleString('en-IN'),
            rack: chosen.rack.code,
          })
        : candidates.length === 0
          ? isOut
            ? t('inboxNoRackWithStock')
            : t('inboxNoRackLinked')
          : t('inboxRackChangeIdle'),
    },
    {
      resolution: 'sent_back',
      word: t('inboxSendBack'),
      icon: 'undo-2',
      consequence: t('inboxRetryLine'),
      details: t('inboxSendBackDetails'),
    },
    {
      resolution: 'dismissed',
      word: t('inboxDismissLine'),
      icon: 'circle-x',
      consequence: t('inboxNothingMoves'),
      details: t('inboxDismissDetails'),
    },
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
      details: t('inboxBacklogDetailsFmt', {
        qty: backlogQty.toLocaleString('en-IN'),
        item: line.skuName,
      }),
    });
  }
  const preselectBacklog = canBacklog && issue.kind === 'rack_full';

  const run = async (resolution: IssueResolution) => {
    if (busyRef.current) {
      return;
    }
    // The popup speaks the choice's full story — what happens after accept —
    // never the generic line. The (i) disc opens the same story without
    // acting, so both paths always agree.
    const choice = choices.find(c => c.resolution === resolution);
    const word = choice?.word ?? t(RES_WORD[resolution]);
    const ok = await confirm({
      title: t('inboxResolveAsksFmt', {word}),
      body: choice?.details ?? t('inboxResolveExplains'),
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

  return (
     <BottomSheet title={t('inboxResolveTitle')} onClose={onClose}>
      <Stack gap="x4">
        {/*
          Identity first: what and where. The problem itself lives in the box
          below — the kind never sits in a tag beside the rack.
        */}
        <Card>
          <Stack gap="x2">
            <T v="h2" numberOfLines={2}>
              {line.skuName}
            </T>
            <View style={styles.rackRow}>
              <RackTag code={line.rackCode} />
              <T v="caption" color="secondary" numberOfLines={1}>
                {`${asked.toLocaleString('en-IN')} ${t('units')}`}
              </T>
            </View>
          </Stack>
        </Card>

        <Card emphasis="out">
          <Stack gap="x2">
            <View style={styles.problemHead}>
              <View style={[styles.problemDisc, {backgroundColor: color.tint.red}]}>
                <Icon name={PROBLEM_ICON[issue.kind]} size={20} color={color.statusText.red} />
              </View>
              <T v="h3" numberOfLines={2} style={styles.problemTitle}>
                {t(KIND_WORD[issue.kind])}
              </T>
            </View>
            <T v="body" numberOfLines={4}>
              {problemSentence}
            </T>
            {counted != null ? (
              <T v="caption" color={differs ? 'bad' : 'secondary'} numeric numberOfLines={1}>
                 {t('inboxOfFmt', {a: counted, b: asked})}
              </T>
            ) : null}
            {issue.note ? (
              <T v="body" color="secondary" numberOfLines={4}>
                {`“${issue.note}”`}
              </T>
            ) : null}
            {issue.voicePath ? <VoiceNotePlayer path={issue.voicePath} /> : null}
            <T v="caption" color="secondary" numberOfLines={2}>
              {`${issue.raisedByName}, ${atTime(issue.createdAt)}`}
            </T>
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
              infoLabel={t('inboxAboutFmt', {word: c.word})}
              onInfo={() => setInfoChoice(c)}
            />
          ))}
        </Stack>

        {/*
          The (i) sheet: the row's full story — what happens after accept —
          without acting. Same sentences the confirm popup speaks, so the two
          paths can never disagree. Nested like the reject sheet: the resolve
          sheet stays open underneath.
        */}
        {infoChoice ? (
          <BottomSheet title={infoChoice.word} onClose={() => setInfoChoice(null)}>
            <Stack gap="x3">
              <T v="body">{infoChoice.details}</T>
              <PrimaryButton label={t('inboxGotIt')} onPress={() => setInfoChoice(null)} />
            </Stack>
          </BottomSheet>
        ) : null}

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
            {/*
              Full-width rows, not the squeezed five-segment strip: the strip
              gave each word ~60 px with single-line text, so every non-English
              word truncated to an ellipsis. These are the same rows the picker
              answers on, at staff scale with the staff words.
            */}
            <FillLevelRows
              fill={fillLevel}
              currentLevel={app.racks.find(r => r.id === line.rackId)?.fillLevel ?? 0}
              onPick={setFillLevel}
              words={FILL_LABELS.map(key => t(key))}
              nowWord={t('nowWord')}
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
  /** Identity row: the rack and the ask, on one line. */
  rackRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
  },
  /** Problem head: the 36 tinted disc and the kind as a title. */
  problemHead: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  problemDisc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  problemTitle: {flex: 1, minWidth: 0},
});
