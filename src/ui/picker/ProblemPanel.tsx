import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import {formatVoiceSeconds, useVoiceNote} from '../../media/useVoiceNote';
import {isAlreadyDone} from '../../lib/idempotent';
import {useStrings} from '../../i18n/useStrings';
import {useAppData, useAppUi} from '../../store/AppStore';
import type {IssueKind, SheetLine} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';
import {Field} from '../primitives';
import {vibrateLight, vibrateSuccess} from '../../utils/haptics';
import {makePickerType} from './type';

const KIND_KEYS: Array<{kind: IssueKind; glyph: string; key: string}> = [
  {kind: 'rack_full', glyph: '▣', key: 'rackFull'},
  {kind: 'short_stock', glyph: '↓', key: 'lessStock'},
  {kind: 'wrong_item', glyph: '✕', key: 'wrongItem'},
  {kind: 'damaged', glyph: '⚠', key: 'damaged'},
  {kind: 'other', glyph: '…', key: 'other'},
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
  const styles = useThemedStyles(makeStyles);
  const t = useThemedStyles(makePickerType);
  const voice = useVoiceNote();
  const [lineId, setLineId] = useState<string | null>(
    initialLineId || (lines.length === 1 ? lines[0].id : null),
  );
  const [kind, setKind] = useState<IssueKind | null>(initialKind || null);
  const [counted, setCounted] = useState(initialCounted ?? 0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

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
      vibrateSuccess();
      app.say(tr('sentNext'));
      onSent();
      return;
    }
    if (isAlreadyDone(err)) {
      vibrateSuccess();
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
    vibrateLight();
  };

  return (
    <View style={styles.root}>
      <Pressable style={styles.dim} onPress={onClose} />
      <View style={styles.card}>
        <Text style={t.label}>{tr('whatWrong')} · {sheetNumber}</Text>
        {line == null ? (
          <>
            <Text style={t.big}>{tr('whichOne')}</Text>
            {lines.map(l => (
              <Pressable
                key={l.id}
                onPress={() => {
                  setLineId(l.id);
                  vibrateLight();
                }}
                style={styles.pickRow}>
                <Text style={t.big} numberOfLines={1}>
                  {l.skuName}
                </Text>
                <Text style={t.label}>
                  {l.qtyUnits} {tr('units')} → {l.rackCode}
                </Text>
              </Pressable>
            ))}
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={t.outlineTxt}>{tr('cancel')}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={t.big} numberOfLines={1}>
              {line.skuName} → {line.rackCode}
            </Text>
            <View style={styles.kinds}>
              {KIND_KEYS.map(k => {
                const on = kind === k.kind;
                return (
                  <Pressable
                    key={k.kind}
                    onPress={() => {
                      setKind(k.kind);
                      vibrateLight();
                    }}
                    style={[styles.kindBtn, on && styles.kindOn]}>
                    <Text style={[styles.glyph, on && styles.kindOnTxt]}>
                      {k.glyph}
                    </Text>
                    <Text style={[styles.word, on && styles.kindOnTxt]}>
                      {tr(k.key)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {showCount ? (
              <>
                <Text style={t.label}>{tr('howMany')}</Text>
                <View style={styles.counter}>
                  <Pressable
                    onPress={() => bump(-1)}
                    style={styles.stepBtn}>
                    <Text style={styles.stepTxt}>−</Text>
                  </Pressable>
                  <Text style={t.huge}>{counted}</Text>
                  <Pressable
                    onPress={() => bump(1)}
                    style={styles.stepBtn}>
                    <Text style={styles.stepTxt}>+</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
            {voice.state === 'recording' ? (
              <Pressable
                onPressOut={() => void voice.stop()}
                style={[styles.voiceBtn, styles.voiceLive]}>
                <Text style={[styles.voiceTxt, styles.voiceLiveTxt]}>
                  {tr('recording')} · {formatVoiceSeconds(voice.seconds)}
                </Text>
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
                  style={styles.playBtn}>
                  <Text style={styles.voiceTxt}>
                    {voice.playing
                      ? `■ ${tr('stopBtn')}`
                      : `▶ ${tr('playBtn')} ${formatVoiceSeconds(voice.seconds)}`}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => voice.discard()}
                  accessibilityLabel="Discard recording"
                  style={styles.discardBtn}>
                  <Text style={styles.voiceTxt}>✕</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPressIn={() => void voice.start()}
                onPressOut={() => void voice.stop()}
                style={styles.voiceBtn}>
                <Text style={styles.voiceTxt}>{tr('holdRecord')}</Text>
              </Pressable>
            )}
            <Field
              label={tr('noteOptional')}
              value={note}
              onChangeText={setNote}
              placeholder={tr('noteHint')}
            />
            <Pressable
              onPress={send}
              disabled={!ready}
              style={[
                t.primaryBtn,
                styles.send,
                !ready && styles.sendOff,
              ]}>
              <Text style={t.primaryTxt}>
                {busy ? tr('sending') : tr('sendManager')}
              </Text>
            </Pressable>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={t.outlineTxt}>{tr('cancel')}</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    justifyContent: 'flex-end' as const,
  },
  dim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20,18,18,0.5)',
  },
  card: {
    backgroundColor: color.ground,
    borderTopWidth: 2,
    borderTopColor: color.accent,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 12,
  },
  pickRow: {
    minHeight: 64,
    borderWidth: 1,
    borderColor: color.divider,
    justifyContent: 'center' as const,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  kinds: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  kindBtn: {
    minHeight: 64,
    minWidth: '48%' as const,
    flexGrow: 1,
    borderWidth: 2,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 8,
    flexDirection: 'row' as const,
    gap: 10,
  },
  kindOn: {backgroundColor: color.ink},
  kindOnTxt: {color: color.onInk},
  glyph: {
    fontFamily: font.extraBold,
    fontSize: 24,
    color: color.ink,
  },
  word: {
    fontFamily: font.semibold,
    fontSize: 18,
    color: color.ink,
  },
  counter: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    borderWidth: 1,
    borderColor: color.divider,
    minHeight: 64,
    paddingHorizontal: 8,
  },
  stepBtn: {
    width: 72,
    minHeight: 64,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stepTxt: {
    fontFamily: font.extraBold,
    fontSize: 32,
    color: color.ink,
  },
  voiceBtn: {
    minHeight: 64,
    borderWidth: 2,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  voiceLive: {backgroundColor: color.accent, borderColor: color.accent},
  voiceLiveTxt: {color: color.white},
  previewRow: {flexDirection: 'row' as const, gap: 8},
  playBtn: {
    flex: 1,
    minHeight: 64,
    borderWidth: 2,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  discardBtn: {
    width: 64,
    minHeight: 64,
    borderWidth: 2,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  voiceTxt: {
    fontFamily: font.extraBold,
    fontSize: 20,
    color: color.ink,
  },
  send: {backgroundColor: color.accent, marginTop: 4},
  sendOff: {backgroundColor: color.n400},
  cancelBtn: {
    minHeight: 64,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
