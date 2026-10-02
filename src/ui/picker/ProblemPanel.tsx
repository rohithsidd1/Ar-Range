import React, {useState} from 'react';
import {Pressable, View} from 'react-native';

import {formatVoiceSeconds, useVoiceNote} from '../../media/useVoiceNote';
import {isAlreadyDone} from '../../lib/idempotent';
import {useStrings} from '../../i18n/useStrings';
import {useAppData, useAppUi} from '../../store/AppStore';
import type {IssueKind, SheetLine} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {BottomSheet, Field, PrimaryButton} from '../primitives';
import {pressFeedback} from '../../platform/press';
import {success as hapticSuccess, tapLight} from '../../platform/haptics';
import {T} from '../T';

const KIND_KEYS: Array<{kind: IssueKind; key: string}> = [
  {kind: 'rack_full', key: 'rackFull'},
  {kind: 'short_stock', key: 'lessStock'},
  {kind: 'wrong_item', key: 'wrongItem'},
  {kind: 'damaged', key: 'damaged'},
  {kind: 'other', key: 'other'},
];

const NEEDS_COUNT: IssueKind[] = ['short_stock', 'wrong_item'];

export const ProblemPanel: React.FC<{
  sheetNumber: string;
  lines: SheetLine[];
  initialLineId?: string | null;
  initialKind?: IssueKind | null;
  initialCounted?: number | null;
  onClose: () => void;
  onSent: () => void;
}> = ({
  sheetNumber,
  lines,
  initialLineId,
  initialKind,
  initialCounted,
  onClose,
  onSent,
}) => {
  const app = useAppData();
  const ui = useAppUi();
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const press = pressFeedback('pill', color.divider);
  const voice = useVoiceNote();
  const [lineId, setLineId] = useState<string | null>(
    initialLineId || (lines.length === 1 ? lines[0].id : null),
  );
  const [kind, setKind] = useState<IssueKind | null>(initialKind || null);
  const [counted, setCounted] = useState(initialCounted ?? 0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const line = lines.find(l => l.id === lineId) || null;
  const showCount = kind != null && NEEDS_COUNT.includes(kind);
  const ready = line != null && kind != null && !busy;

  const sendWithVoice = async (voicePath: string | null) => {
    if (!line || !kind) {
      setBusy(false);
      return;
    }
    setBusy(true);
    const err = await app.raiseIssue({
      line: line.id,
      kind,
      note,
      voicePath,
      countedQty: showCount ? Math.max(0, counted) : null,
    });
    setBusy(false);
    if (!err) {
      hapticSuccess();
      app.say(tr('sentNext'));
      setSent(true);
      onSent();
      return;
    }
    if (isAlreadyDone(err)) {
      hapticSuccess();
      void app.refreshSheets();
      app.say(tr('alreadyRecorded'));
      onSent();
      return;
    }
    app.say(err);
  };

  const send = async () => {
    if (!line || !kind || busy) {
      return;
    }
    setBusy(true);
    if (voice.localUri) {
      const path = await voice.upload(line.id);
      if (!path) {
        setBusy(false);
        ui.setActionSheet({
          title: tr('voiceFailed'),
          body: tr('voiceFailedBody'),
          actions: [
            {
              label: tr('sendWithoutVoice'),
              kind: 'accent',
              onPress: () => {
                ui.setActionSheet(null);
                void sendWithVoice(null);
              },
            },
            {
              label: tr('tryAgain'),
              kind: 'plain',
              onPress: () => {
                ui.setActionSheet(null);
                void send();
              },
            },
            {
              label: tr('cancel'),
              kind: 'plain',
              onPress: () => ui.setActionSheet(null),
            },
          ],
        });
        return;
      }
      await sendWithVoice(path);
      return;
    }
    await sendWithVoice(null);
  };

  const bump = (delta: number) => {
    setCounted(c => Math.max(0, c + delta));
    tapLight();
  };

  return (
    <BottomSheet title={`${tr('whatWrong')} · ${sheetNumber}`} onClose={onClose}>
      {sent ? (
        <T v="h2" scale="picker" align="center" numberOfLines={3}>
          {tr('sentNext')}
        </T>
      ) : line == null ? (
        <View style={styles.stack}>
          <T v="h2" scale="picker" numberOfLines={2}>
            {tr('whichOne')}
          </T>
          {lines.map(l => (
            <Pressable
              key={l.id}
              onPress={() => {
                setLineId(l.id);
                tapLight();
              }}
              accessibilityRole="button"
              accessibilityLabel={l.skuName}
              android_ripple={press.android_ripple}
              style={s => [styles.pickRow, press.style(s)]}>
              <T v="h3" scale="picker" numberOfLines={1}>
                {l.skuName}
              </T>
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {`${l.qtyUnits} ${tr('units')} → ${l.rackCode}`}
              </T>
            </Pressable>
          ))}
          <PrimaryButton label={tr('cancel')} onPress={onClose} variant="outline" picker />
        </View>
      ) : (
        <View style={styles.stack}>
          <T v="h3" scale="picker" numberOfLines={1}>
            {`${line.skuName} → ${line.rackCode}`}
          </T>
          <View style={styles.kinds}>
            {KIND_KEYS.map(k => {
              const on = kind === k.kind;
              return (
                <Pressable
                  key={k.kind}
                  onPress={() => {
                    setKind(k.kind);
                    tapLight();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={tr(k.key)}
                  accessibilityState={{selected: on}}
                  android_ripple={press.android_ripple}
                  style={s => [styles.kindBtn, on && styles.kindOn, press.style(s)]}>
                  <T
                    v="h3"
                    scale="picker"
                    color={on ? 'inverse' : 'primary'}
                    align="center"
                    numberOfLines={2}>
                    {tr(k.key)}
                  </T>
                </Pressable>
              );
            })}
          </View>
          {showCount ? (
            <View style={styles.stack}>
              <T v="label" scale="picker" color="secondary" numberOfLines={1}>
                {tr('howMany')}
              </T>
              <View style={styles.counter}>
                <Pressable
                  onPress={() => bump(-1)}
                  accessibilityRole="button"
                  accessibilityLabel="-1"
                  android_ripple={press.android_ripple}
                  style={s => [styles.stepBtn, press.style(s)]}>
                  <T v="h2" scale="picker" align="center" numberOfLines={1}>
                    −1
                  </T>
                </Pressable>
                <T v="hero" scale="picker" numeric align="center" numberOfLines={1}>
                  {String(counted)}
                </T>
                <Pressable
                  onPress={() => bump(1)}
                  accessibilityRole="button"
                  accessibilityLabel="+1"
                  android_ripple={press.android_ripple}
                  style={s => [styles.stepBtn, press.style(s)]}>
                  <T v="h2" scale="picker" align="center" numberOfLines={1}>
                    +1
                  </T>
                </Pressable>
              </View>
            </View>
          ) : null}
          {voice.state === 'recording' ? (
            <Pressable
              onPressOut={() => void voice.stop()}
              accessibilityRole="button"
              accessibilityLabel={tr('recording')}
              android_ripple={press.android_ripple}
              style={s => [styles.voiceBtn, styles.voiceLive, press.style(s)]}>
              <T v="btn" scale="picker" color="inverse" align="center" numberOfLines={1}>
                {`${tr('recording')} · ${formatVoiceSeconds(voice.seconds)}`}
              </T>
            </Pressable>
          ) : voice.localUri ? (
            <View style={styles.previewRow}>
              <Pressable
                onPress={() => {
                  if (voice.playing) {
                    void voice.stopPlay();
                  } else if (voice.localUri) {
                    void voice.play(voice.localUri);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel={voice.playing ? tr('stopBtn') : tr('playBtn')}
                android_ripple={press.android_ripple}
                style={s => [styles.playBtn, press.style(s)]}>
                <T v="btn" scale="picker" align="center" numberOfLines={1}>
                  {voice.playing
                    ? `■ ${tr('stopBtn')}`
                    : `▶ ${tr('playBtn')} ${formatVoiceSeconds(voice.seconds)}`}
                </T>
              </Pressable>
              <Pressable
                onPress={() => voice.discard()}
                accessibilityRole="button"
                accessibilityLabel="Discard recording"
                android_ripple={press.android_ripple}
                style={s => [styles.discardBtn, press.style(s)]}>
                <T v="btn" scale="picker" align="center" numberOfLines={1}>
                  ✕
                </T>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPressIn={() => void voice.start()}
              onPressOut={() => void voice.stop()}
              accessibilityRole="button"
              accessibilityLabel={tr('holdRecord')}
              android_ripple={press.android_ripple}
              style={s => [styles.voiceBtn, press.style(s)]}>
              <T v="btn" scale="picker" align="center" numberOfLines={2}>
                {tr('holdRecord')}
              </T>
            </Pressable>
          )}
          <Field
            label={tr('noteOptional')}
            value={note}
            onChangeText={setNote}
            placeholder={tr('noteHint')}
          />
          <PrimaryButton
            label={busy ? tr('sending') : tr('sendManager')}
            onPress={send}
            disabled={!ready}
            busy={busy}
            picker
          />
          <PrimaryButton label={tr('cancel')} onPress={onClose} variant="outline" picker />
          {counted === 0 && showCount ? (
            <T v="caption" scale="picker" color="secondary" align="center" numberOfLines={2}>
              {tr('nothingPicked')}
            </T>
          ) : null}
        </View>
      )}
    </BottomSheet>
  );
};

const makeStyles = (color: Colors) => ({
  stack: {gap: space.x3},
  pickRow: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: color.divider,
    justifyContent: 'center' as const,
    paddingHorizontal: space.x4,
    paddingVertical: space.x2,
  },
  kinds: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: space.x2,
  },
  kindBtn: {
    minHeight: 60,
    minWidth: '48%' as const,
    flexGrow: 1,
    borderWidth: 2,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: space.x2,
    paddingHorizontal: space.x2,
  },
  kindOn: {backgroundColor: color.ink},
  counter: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    borderWidth: 1,
    borderColor: color.divider,
    minHeight: 72,
    paddingHorizontal: space.x2,
  },
  stepBtn: {
    width: 72,
    minHeight: 60,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  voiceBtn: {
    minHeight: 60,
    borderWidth: 2,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: space.x4,
  },
  voiceLive: {backgroundColor: color.statusText.red, borderColor: color.statusText.red},
  previewRow: {flexDirection: 'row' as const, gap: space.x2},
  playBtn: {
    flex: 1,
    minHeight: 60,
    borderWidth: 2,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  discardBtn: {
    width: 60,
    minHeight: 60,
    borderWidth: 2,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
