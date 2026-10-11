import React, {useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {formatVoiceSeconds, useVoiceNote} from '../../media/useVoiceNote';
import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData, useAppUi} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import type {IssueKind, SheetLine} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {pressFeedback} from '../../platform/press';
import {success as hapticSuccess, tapLight} from '../../platform/haptics';
import {scrollDefaults} from '../../platform';
import {Card, ChildHeader, PrimaryButton, RackTag} from '../../ui/primitives';
import {Icon, type IconName} from '../../ui/Icon';
import {T} from '../../ui/T';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {LineItemCard, type PickerProblemProps} from './shared';

type Props = PickerProblemProps;

const KIND_KEYS: Array<{kind: IssueKind; icon: IconName; key: string}> = [
  {kind: 'rack_full', icon: 'package', key: 'rackFull'},
  {kind: 'short_stock', icon: 'arrow-down-to-line', key: 'lessStock'},
  {kind: 'wrong_item', icon: 'scan-line', key: 'wrongItem'},
  {kind: 'damaged', icon: 'archive', key: 'damaged'},
  {kind: 'other', icon: 'more-horizontal', key: 'other'},
];

const NEEDS_COUNT: IssueKind[] = ['short_stock', 'wrong_item', 'damaged'];

const BARS = [5, 9, 4, 7, 11, 6, 3, 8, 12, 5, 7, 4, 10, 6, 8, 3, 9, 5, 7, 11, 4, 6, 8, 5];

const Waveform: React.FC<{progress: number; live: boolean}> = ({progress, live}) => {
  const {color} = useTheme();
  const n = Math.round(progress * BARS.length);
  return (
    <View style={waveStyles.row}>
      {BARS.map((h, i) => (
        <View
          key={i}
          style={[
            waveStyles.bar,
            {
              height: h,
              backgroundColor:
                i < n
                  ? live
                    ? color.statusText.red
                    : color.ink
                  : color.n200,
            },
          ]}
        />
      ))}
    </View>
  );
};

const waveStyles = {
  row: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: 2, flex: 1, minWidth: 0},
  bar: {width: 3, borderRadius: 2},
};

const RoundKey: React.FC<{label: string; onPress: () => void}> = ({label, onPress}) => {
  const {color} = useTheme();
  const press = pressFeedback('pill', color.divider);
  return (
    <Pressable
      onPress={() => {
        tapLight();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      android_ripple={press.android_ripple}
      style={s => [roundKeyStyles.key, {borderColor: color.divider, backgroundColor: color.paper}, press.style(s)]}>
      <T v="h2" scale="picker" align="center" numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
};

const roundKeyStyles = {
  key: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};

export const PickerProblemScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const voice = useVoiceNote();
  const press = pressFeedback('pill', color.divider);

  const active = app.myActiveSheet();
  const pending = active ? [...active.lines].sort((a, b) => a.position - b.position).filter(l => l.status === 'pending') : [];
  const params = route.params ?? {};
  const paramLineId = params.lineId ?? null;

  const [lineId, setLineId] = useState<string | null>(
    paramLineId || (pending.length === 1 ? pending[0].id : null),
  );
  const choosing = lineId == null && pending.length !== 1;
  const [kind, setKind] = useState<IssueKind | null>(null);
  const [counted, setCounted] = useState<number | null>(params.counted ?? null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const sentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (sentTimer.current) {
        clearTimeout(sentTimer.current);
      }
    };
  }, []);

  const line: SheetLine | null = pending.find(l => l.id === lineId) || null;
  const showCount = kind != null && NEEDS_COUNT.includes(kind);
  const ready = line != null && kind != null && !busy && !sent;

  const back = () => {
    if (!choosing && paramLineId == null && pending.length !== 1) {
      setLineId(null);
      setKind(null);
      return;
    }
    navigation.goBack();
  };

  const sendWithVoice = async (voicePath: string | null) => {
    if (!line || !kind) {
      setBusy(false);
      return;
    }
    setBusy(true);
    const result = await app.raiseIssueResult({
      line: line.id,
      kind,
      note: '',
      voicePath,
      countedQty: showCount ? counted : null,
    });
    setBusy(false);
    if (!result.error) {
      hapticSuccess();
      app.say(tr('sentManager'));
      setSent(true);
      sentTimer.current = setTimeout(() => navigation.goBack(), 1200);
      return;
    }
    if (isAlreadyDone(result)) {
      hapticSuccess();
      void app.refreshSheets();
      app.say(tr('alreadyRecorded'));
      navigation.goBack();
      return;
    }
    app.say(result.error);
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
    setCounted(c => Math.max(0, (c ?? 0) + delta));
    tapLight();
  };

  const packLine =
    line?.packMode && line?.boxCount
      ? `${line.boxCount} ${tr('boxesWord')} × ${line.packQty}`
      : null;
  const verbLine =
    line && active
      ? `${active.type === 'in' ? tr('putVerb') : tr('takeVerb')} ${line.qtyUnits} ${tr('units')}`
      : null;
  const photoSku = line ? app.skuByCode(line.skuCode) : undefined;

  if (!active) {
    return (
      // Same rule as the branch below: the inset belongs to the header, so the
      // header's own background fills the top of the screen.
      <View style={styles.root}>
        <ChildHeader
          label={tr('problem')}
          onClose={() => navigation.goBack()}
          topInset={insets.top}
        />
        <View style={styles.bodyGrow}>
          <T v="h2" scale="picker" numberOfLines={2}>
            {tr('lineNotFound')}
          </T>
        </View>
      </View>
    );
  }

  return (
    /*
     * THE INSET BELONGS TO THE HEADER, NOT TO THE PAGE.
     *
     * `paddingTop: insets.top` on the root left the header's own background
     * starting BELOW the status bar, with the page's `ground` showing above it.
     * That is invisible in the light palette — `ground` and `paper` are both white
     * there — and obvious on the picker, which runs on the dark palette where
     * `ground` is #0E0E0E and `paper` is #161616: a dark band across the very top
     * of the screen, above a lighter header. `AppHeader` already takes the inset
     * itself for exactly this reason, and `ChildHeader` has the same `topInset`
     * prop — this screen was the one place that hand-rolled around it.
     */
    <View style={styles.root}>
      <ChildHeader
        label={choosing ? tr('whichOne') : tr('problem')}
        onClose={back}
        topInset={insets.top}
      />
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyGrow}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled">
        {choosing ? (
          <View style={styles.col}>
            {pending.map(l => (
              <Card
                key={l.id}
                scale="picker"
                gapless
                onPress={() => {
                  setLineId(l.id);
                  setKind(null);
                  tapLight();
                }}>
                <View style={styles.lineRow}>
                  {(() => {
                    const sku = app.skuByCode(l.skuCode);
                    return sku ? (
                      <SkuPhoto sku={sku as never} size={64} />
                    ) : (
                      <SkuThumb uri={null} name={l.skuName} size={64} />
                    );
                  })()}
                  <View style={styles.lineMid}>
                    <T v="h3" scale="picker" numberOfLines={2}>
                      {l.skuName}
                    </T>
                    <RackTag code={l.rackCode} />
                  </View>
                  <T v="h2" scale="picker" numeric numberOfLines={1}>
                    {String(l.qtyUnits)}
                  </T>
                  <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                    {tr('units')}
                  </T>
                </View>
              </Card>
            ))}
          </View>
        ) : line ? (
          <View style={styles.col}>
            <LineItemCard line={line} packLine={packLine} verbLine={verbLine} photoSku={photoSku} />
             <T v="h3" scale="picker" color="primary" numberOfLines={2}>
              {tr('whatWrong')}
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
                    style={s => [
                      styles.kindBtn,
                      on && {backgroundColor: color.ink, borderColor: color.ink},
                      press.style(s),
                    ]}>
                    <Icon
                      name={k.icon}
                      size={20}
                      color={on ? color.onInk : color.statusText.red}
                    />
                    <T
                      v="h3"
                      scale="picker"
                      color={on ? 'inverse' : 'primary'}
                      numberOfLines={2}
                      style={styles.kindWord}>
                      {tr(k.key)}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            {kind === 'rack_full' ? (
              <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
                {tr('rackFullHint')}
              </T>
            ) : null}
            {showCount ? (
              <View style={styles.stepper}>
                <T v="h3" scale="picker" numberOfLines={2} style={styles.stepperLabel}>
                  {tr('howMany')}
                </T>
                <RoundKey label="−" onPress={() => bump(-1)} />
                <T v="h2" scale="picker" numeric align="center" numberOfLines={1}>
                  {`${counted ?? 0} ${tr('units')}`}
                </T>
                <RoundKey label="+" onPress={() => bump(1)} />
              </View>
            ) : null}
            {voice.state === 'recording' ? (
              <View style={styles.voiceRow}>
                <View style={[styles.voiceDisc, {backgroundColor: color.tint.red}]}>
                  <Icon name="mic" size={20} color={color.statusText.red} />
                </View>
                <Waveform progress={Math.min(1, voice.seconds / 30)} live />
                <T v="bodyStrong" scale="picker" color="bad" numeric numberOfLines={1}>
                  {formatVoiceSeconds(voice.seconds)}
                </T>
                <Pressable
                  onPressOut={() => void voice.stop()}
                  accessibilityRole="button"
                  accessibilityLabel={tr('recording')}
                  android_ripple={press.android_ripple}
                  style={s => [styles.stopHit, press.style(s)]}>
                  <Icon name="square" size={20} color={color.statusText.red} />
                </Pressable>
              </View>
            ) : voice.localUri ? (
              <View style={styles.voiceRowWrap}>
                <View style={styles.voiceRow}>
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
                    style={s => [styles.playDisc, press.style(s)]}>
                    <Icon
                      name={voice.playing ? 'square' : 'play'}
                      size={20}
                      color={color.onInk}
                    />
                  </Pressable>
                  <Waveform progress={0.4} live={false} />
                  <T v="bodyStrong" scale="picker" numeric numberOfLines={1}>
                    {formatVoiceSeconds(voice.seconds)}
                  </T>
                </View>
                <Pressable
                  onPress={() => voice.discard()}
                  accessibilityRole="button"
                   accessibilityLabel={tr('discardRecording')}
                  android_ripple={press.android_ripple}
                  style={s => [styles.trashBtn, press.style(s)]}>
                  <Icon name="trash-2" size={20} color={color.ink} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPressIn={() => void voice.start()}
                onPressOut={() => void voice.stop()}
                accessibilityRole="button"
                accessibilityLabel={tr('holdRecord')}
                android_ripple={press.android_ripple}
                style={s => [styles.holdRow, press.style(s)]}>
                <Icon name="mic" size={20} color={color.statusText.red} />
                <T v="h3" scale="picker" align="center" numberOfLines={2}>
                  {tr('holdRecord')}
                </T>
              </Pressable>
            )}
            {sent ? (
              <View style={[styles.sentPill, {backgroundColor: color.ink}]}>
                <Icon name="send" size={20} color={color.onInk} />
                 <T v="btn" scale="picker" color="inverse" numberOfLines={2}>
                  {tr('sentManager')}
                </T>
              </View>
            ) : null}
            <View style={styles.sendWrap}>
              <PrimaryButton
                label={tr('sendProblem')}
                icon="send"
                onPress={send}
                disabled={!ready}
                busy={busy}
                picker
              />
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  /**
   * The body's own inset, and it is 20 on all four sides.
   *
   * `paddingTop` was missing: this screen does not render through `Screen`, so
   * nothing supplied the shell's 16 under the header hairline, and the first card
   * sat against it — while carrying 20 at the sides and 20 at the bottom. 20 at
   * the top matches the sides, which is the number the rest of this screen is set
   * in.
   */
  bodyGrow: {
    paddingHorizontal: space.x5,
    paddingTop: space.x5,
    paddingBottom: space.x5,
    gap: space.x3,
  },
  col: {gap: space.x3},
  lineRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  lineMid: {flex: 1, minWidth: 0, gap: space.x1},
  kinds: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x2},
  kindBtn: {
    flexGrow: 1,
    flexBasis: '48%' as const,
    minHeight: 60,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 999,
    backgroundColor: color.paper,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x2,
    paddingHorizontal: space.x3,
    paddingVertical: space.x2,
  },
  kindWord: {flexShrink: 1},
  stepper: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 20,
    backgroundColor: color.paper,
    minHeight: 88,
    paddingHorizontal: space.x4,
    paddingVertical: space.x2,
  },
  stepperLabel: {flex: 1},
  voiceRowWrap: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
  voiceRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 999,
    backgroundColor: color.paper,
    minHeight: 64,
    paddingHorizontal: space.x3,
  },
  voiceDisc: {width: 40, height: 40, borderRadius: 20, alignItems: 'center' as const, justifyContent: 'center' as const},
  playDisc: {width: 48, height: 48, borderRadius: 24, backgroundColor: color.ink, alignItems: 'center' as const, justifyContent: 'center' as const},
  trashBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: color.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stopHit: {minWidth: 48, minHeight: 48, alignItems: 'center' as const, justifyContent: 'center' as const},
  holdRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x2,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 999,
    backgroundColor: color.paper,
    minHeight: 64,
    paddingHorizontal: space.x4,
  },
  sentPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x2,
    borderRadius: 999,
    minHeight: 60,
    paddingHorizontal: space.x4,
  },
  sendWrap: {marginTop: space.x2},
});
