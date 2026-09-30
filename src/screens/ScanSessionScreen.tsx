import React, {useEffect, useRef} from 'react';
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';
import {useIsFocused} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import type {RootStackParamList} from '../navigation/types';
import {HardwarePlate} from '../scan/HardwarePlate';
import {useScanIngress} from '../scan/useScanIngress';
import {useApp} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {vibrateError, vibrateLight} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Scan'>;

export const ScanSessionScreen = ({navigation}: Props) => {
  const app = useApp();
  const {onReload, busy, failed} = useLiveReload(true);
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const lastAt = useRef(0);
  const lastCode = useRef('');
  const sweep = useRef(new Animated.Value(0)).current;
  const sess = app.session;
  const draft = sess?.draft || null;
  const accent = sess?.type === 'out' ? color.scanOut : color.scanIn;
  const paused = !!draft || !!app.sheet;

  useEffect(() => {
    if (!app.pendingCreate) return;
    const pending = app.pendingCreate;
    app.clearPendingCreate();
    navigation.navigate('CreateSku', {
      barcode: pending.barcode,
      rack: pending.rack,
      applyScan: true,
    });
  }, [app.pendingCreate, navigation]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: true,
        }),
        Animated.timing(sweep, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);

  const accept = (barcode: string) => {
    if (paused) return;
    const now = Date.now();
    if (barcode === lastCode.current && now - lastAt.current < 800) return;
    lastCode.current = barcode;
    lastAt.current = now;
    vibrateLight();
    app.scan(barcode);
  };

  const ingress = useScanIngress(accept, focused);

  useEffect(() => {
    if (!ingress.useCamera || hasPermission) return;
    requestPermission();
  }, [hasPermission, ingress.useCamera, requestPermission]);

  const scanner = useCodeScanner({
    codeTypes: [
      'ean-13',
      'ean-8',
      'upc-a',
      'upc-e',
      'code-128',
      'code-39',
      'qr',
    ],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) accept(value);
    },
  });

  if (!sess) {
    return (
      <View style={[styles.root, {paddingTop: insets.top}]}>
        <Text style={styles.closeTxt}>No session</Text>
      </View>
    );
  }

  const units = sess.lines.reduce((n, l) => n + l.qty, 0);
  const translateY = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-66, 66],
  });
  const rackLabel = draft?.rack || sess.rack || '—';

  const askLeave = (go: () => void) => {
    if (!draft) {
      go();
      return;
    }
    Alert.alert(
      'Unconfirmed scan',
      `${draft.name} has not been written. Discard it?`,
      [
        {text: 'STAY', style: 'cancel'},
        {
          text: 'DISCARD',
          style: 'destructive',
          onPress: () => {
            app.discardDraft();
            go();
          },
        },
      ],
    );
  };

  const isBox = app.mode === 'box';
  const unitsOut =
    draft && isBox ? Math.max(0, draft.qty) * Math.max(0, draft.pack) : draft?.qty || 0;
  const packReady = !isBox || (draft != null && draft.pack >= 1);
  const boxLabel = draft
    ? `${draft.qty} ${draft.qty === 1 ? 'box' : 'boxes'}`
    : '';

  const confirm = () => {
    if (!draft) return;
    if (isBox && draft.pack < 1) {
      vibrateError();
      Alert.alert(
        'Units in each box?',
        'Box mode needs how many units are inside one box. Then we multiply boxes × units.',
      );
      return;
    }
    if (draft.qty < 1) {
      vibrateError();
      Alert.alert(
        isBox ? 'How many boxes?' : 'How many units?',
        'Quantity must be at least 1.',
      );
      return;
    }
    const body = isBox
      ? `${boxLabel} of ${draft.name}\nEach box = ${draft.pack} units\nTotal = ${unitsOut} units\n${rackLabel}`
      : `${draft.qty} ${draft.qty === 1 ? 'unit' : 'units'} of ${draft.name}\n${rackLabel}`;
    Alert.alert(sess.type === 'out' ? 'Take from rack?' : 'Add to rack?', body, [
      {text: 'CANCEL', style: 'cancel'},
      {
        text: sess.type === 'out' ? 'TAKE' : 'ADD',
        onPress: async () => {
          const err = await app.confirmDraft();
          if (err) {
            vibrateError();
            Alert.alert('Not written', err);
          }
        },
      },
    ]);
  };

  const undo = () => {
    if (!sess.lines.length) {
      void app.undoLast();
      return;
    }
    Alert.alert(
      'Undo last write?',
      'A reversing row is written. The original stays in history.',
      [
        {text: 'CANCEL', style: 'cancel'},
        {text: 'UNDO', style: 'destructive', onPress: () => void app.undoLast()},
      ],
    );
  };

  const bump = (delta: number) => {
    if (!draft) return;
    const next = Math.max(1, draft.qty + delta);
    app.updateDraft({qty: next});
    vibrateLight();
  };

  const bumpPack = (delta: number) => {
    if (!draft) return;
    const next = Math.max(0, draft.pack + delta);
    app.updateDraft({pack: next});
    vibrateLight();
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, {paddingTop: insets.top}]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, {borderBottomColor: accent}]}>
        <Text style={styles.title} numberOfLines={1}>
          {sess.type === 'out' ? 'OUT · ' : 'IN · '}
          {sess.rack || 'pick rack'}
        </Text>
        <Pressable
          onPress={busy ? undefined : onReload}
          disabled={busy}
          style={[
            styles.scanReload,
            busy && styles.scanReloadBusy,
            failed && !busy && styles.scanReloadFail,
          ]}>
          <Text
            style={[
              styles.scanReloadTxt,
              busy && styles.scanReloadTxtBusy,
            ]}>
            {busy ? 'WAIT' : failed ? 'RETRY' : 'RELOAD'}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => askLeave(() => navigation.goBack())}
          style={styles.close}>
          <Text style={styles.closeTxt}>Close</Text>
        </Pressable>
      </View>

      <View style={[styles.finder, draft ? styles.finderSmall : null]}>
        {ingress.useCamera && device && hasPermission && focused ? (
          <Camera
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={focused && !paused}
            codeScanner={scanner}
            torch={app.torch ? 'on' : 'off'}
          />
        ) : ingress.useCamera ? (
          <View style={styles.finderFallback} />
        ) : (
          <HardwarePlate
            kind={ingress.kind}
            accent={accent}
            hint={
              paused
                ? isBox
                  ? 'Paused · set boxes and units per box'
                  : 'Paused · set how many units'
                : sess.rack
                  ? `${isBox ? 'BOX' : 'UNIT'} · locked to ${sess.rack}`
                  : `${isBox ? 'BOX' : 'UNIT'} · rack on first scan`
            }
          />
        )}
        {ingress.useCamera ? (
          <>
            <View style={styles.vignette} />
            <View style={[styles.reticle, {borderColor: accent}]}>
              <Animated.View
                style={[
                  styles.sweep,
                  {backgroundColor: accent, transform: [{translateY}]},
                ]}
              />
            </View>
            <Text style={styles.hint}>
              {paused
                ? isBox
                  ? 'Paused · set boxes and units per box'
                  : 'Paused · set how many units'
                : sess.rack
                  ? `${isBox ? 'BOX' : 'UNIT'} · locked to ${sess.rack}`
                  : `${isBox ? 'BOX' : 'UNIT'} · rack on first scan`}
            </Text>
            {app.torch ? <Text style={styles.torchOn}>Torch on</Text> : null}
          </>
        ) : null}
      </View>

      <View style={styles.sheet}>
        {app.banner ? (
          <View style={styles.banner}>
            <Text style={styles.bannerTitle}>{app.banner.title}</Text>
            <Text style={styles.bannerText}>{app.banner.text}</Text>
          </View>
        ) : null}

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {draft ? (
            <View style={styles.form}>
              <Text style={styles.formKicker}>Waiting for your confirm</Text>
              <Text style={styles.bar}>{draft.barcode}</Text>
              <Text style={styles.fieldLabel}>Counting</Text>
              <View style={styles.countToggle}>
                <Pressable
                  onPress={() => app.setMode('unit')}
                  style={[styles.countBtn, !isBox && styles.countBtnOn]}>
                  <Text style={[styles.countBtnTxt, !isBox && styles.countBtnTxtOn]}>
                    UNITS
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => app.setMode('box')}
                  style={[styles.countBtn, isBox && styles.countBtnOn]}>
                  <Text style={[styles.countBtnTxt, isBox && styles.countBtnTxtOn]}>
                    BOXES
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.modeHelp}>
                {isBox
                  ? 'You must say how many units are in each box. Stock written = boxes × units.'
                  : 'Enter pieces only. Pack size is not used.'}
              </Text>
              <Text style={styles.fieldLabel}>Name</Text>
              <TextInput
                value={draft.name}
                onChangeText={t => app.updateDraft({name: t})}
                style={styles.input}
                placeholder="Item name"
                placeholderTextColor={color.n600}
              />
              {isBox ? (
                <>
                  <Text style={styles.fieldLabel}>How many boxes?</Text>
                  <View style={styles.stepper}>
                    <Pressable onPress={() => bump(-1)} style={styles.stepBtn}>
                      <Text style={styles.stepTxt}>−</Text>
                    </Pressable>
                    <TextInput
                      value={draft.qty ? String(draft.qty) : ''}
                      onChangeText={t => {
                        const n = parseInt(t.replace(/[^0-9]/g, ''), 10);
                        app.updateDraft({qty: Number.isFinite(n) ? n : 0});
                      }}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={color.n600}
                      style={styles.qtyInput}
                    />
                    <Pressable onPress={() => bump(1)} style={styles.stepBtn}>
                      <Text style={styles.stepTxt}>+</Text>
                    </Pressable>
                  </View>
                  <Text style={[styles.fieldLabel, styles.required]}>
                    Units in each box — required
                  </Text>
                  <View style={[styles.stepper, draft.pack < 1 && styles.stepperWarn]}>
                    <Pressable onPress={() => bumpPack(-1)} style={styles.stepBtn}>
                      <Text style={styles.stepTxt}>−</Text>
                    </Pressable>
                    <TextInput
                      value={draft.pack ? String(draft.pack) : ''}
                      onChangeText={t => {
                        const n = parseInt(t.replace(/[^0-9]/g, ''), 10);
                        app.updateDraft({pack: Number.isFinite(n) ? n : 0});
                      }}
                      keyboardType="number-pad"
                      placeholder="e.g. 12"
                      placeholderTextColor={color.n600}
                      style={styles.qtyInput}
                    />
                    <Pressable onPress={() => bumpPack(1)} style={styles.stepBtn}>
                      <Text style={styles.stepTxt}>+</Text>
                    </Pressable>
                  </View>
                  <Text style={[styles.math, packReady ? null : styles.mathWait]}>
                    {packReady
                      ? `${boxLabel} × ${draft.pack} units = ${unitsOut} units will ${
                          sess.type === 'out' ? 'leave' : 'land on'
                        } ${rackLabel}`
                      : 'Type how many units are inside one box.'}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.fieldLabel}>How many units?</Text>
                  <View style={styles.stepper}>
                    <Pressable onPress={() => bump(-1)} style={styles.stepBtn}>
                      <Text style={styles.stepTxt}>−</Text>
                    </Pressable>
                    <TextInput
                      value={draft.qty ? String(draft.qty) : ''}
                      onChangeText={t => {
                        const n = parseInt(t.replace(/[^0-9]/g, ''), 10);
                        app.updateDraft({qty: Number.isFinite(n) ? n : 0});
                      }}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={color.n600}
                      style={styles.qtyInput}
                    />
                    <Pressable onPress={() => bump(1)} style={styles.stepBtn}>
                      <Text style={styles.stepTxt}>+</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.math}>
                    {draft.qty} {draft.qty === 1 ? 'unit' : 'units'} will{' '}
                    {sess.type === 'out' ? 'leave' : 'land on'} {rackLabel}
                  </Text>
                </>
              )}
              <Text style={styles.onHand}>
                {draft.onHand} on {rackLabel} now
              </Text>
              <Pressable
                onPress={confirm}
                style={({pressed}) => [
                  styles.addBtn,
                  sess.type === 'out' && styles.addBtnOut,
                  !packReady && styles.addBtnWait,
                  pressed && {opacity: 0.88},
                ]}>
                <Text
                  style={[
                    styles.addTxt,
                    (sess.type === 'out' || !packReady) && {
                      color: color.onInk,
                    },
                  ]}>
                  {sess.type === 'out'
                    ? isBox
                      ? packReady
                        ? `TAKE ${boxLabel.toUpperCase()} · ${unitsOut} UNITS FROM ${rackLabel}`
                        : 'SET UNITS PER BOX FIRST'
                      : `TAKE ${draft.qty} UNITS FROM ${rackLabel}`
                    : isBox
                      ? packReady
                        ? `ADD ${boxLabel.toUpperCase()} · ${unitsOut} UNITS TO ${rackLabel}`
                        : 'SET UNITS PER BOX FIRST'
                      : `ADD ${draft.qty} UNITS TO ${rackLabel}`}
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  Alert.alert('Discard this scan?', 'Scanner will go live again.', [
                    {text: 'KEEP', style: 'cancel'},
                    {text: 'DISCARD', style: 'destructive', onPress: app.discardDraft},
                  ])
                }
                style={styles.discard}>
                <Text style={styles.discardTxt}>DISCARD</Text>
              </Pressable>
            </View>
          ) : sess.last ? (
            <View style={styles.last}>
              <View style={{flex: 1, minWidth: 0}}>
                <Text style={styles.lastName} numberOfLines={1}>
                  {sess.last.name}
                </Text>
                <Text style={styles.lastBar}>{sess.last.barcode}</Text>
              </View>
              <View style={{alignItems: 'flex-end'}}>
                <Text style={styles.lastDelta}>{sess.last.delta}</Text>
                <Text style={styles.lastOn}>{sess.last.onRack}</Text>
              </View>
            </View>
          ) : (
            <Text style={styles.emptyLine}>
              {isBox
                ? 'Scan a barcode. Then you must enter boxes and units in each box. Nothing is written until you confirm.'
                : 'Scan a barcode. Then enter how many units. Nothing is written until you confirm.'}
            </Text>
          )}
        </ScrollView>

        <View style={styles.modeRow}>
          <View style={{flex: 1}}>
            <Text style={styles.count}>
              {sess.lines.length} lines · {units} units
            </Text>
            <Text style={styles.modeCaption}>
              {isBox ? 'BOX = cartons × units inside' : 'UNIT = pieces'}
            </Text>
          </View>
          <View style={styles.modeBtns}>
            <Pressable
              onPress={() => app.setMode('unit')}
              style={[styles.mode, !isBox && styles.modeOn]}>
                  <Text style={[styles.modeTxt, !isBox && {color: color.onInk}]}>
                UNIT
              </Text>
            </Pressable>
            <Pressable
              onPress={() => app.setMode('box')}
              style={[
                styles.mode,
                styles.modeBox,
                isBox && styles.modeOn,
              ]}>
                  <Text style={[styles.modeTxt, isBox && {color: color.onInk}]}>
                BOX
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.controls}>
          {ingress.useCamera ? (
            <Pressable onPress={app.toggleTorch} style={styles.ctrl}>
              <Text style={styles.ctrlTxt}>TORCH</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={undo} style={styles.ctrl}>
            <Text style={styles.ctrlTxt}>UNDO</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              askLeave(() => navigation.navigate('Done'))
            }
            style={[styles.ctrl, styles.ctrlDone]}>
            <Text style={[styles.ctrlTxt, {color: color.onInk}]}>DONE</Text>
          </Pressable>
        </View>
        <View style={{height: Math.max(insets.bottom, 8)}} />
      </View>
    </KeyboardAvoidingView>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.scanBg},
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 2,
  },
  title: {
    flex: 1,
    fontFamily: font.extraBold,
    fontSize: 20,
    letterSpacing: -0.2,
    color: color.white,
  },
  scanReload: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  scanReloadBusy: {
    borderColor: color.white,
    backgroundColor: color.white,
  },
  scanReloadFail: {
    borderColor: color.scanOut,
    backgroundColor: color.scanOut,
  },
  scanReloadTxt: {
    fontFamily: font.extraBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: color.white,
  },
  scanReloadTxtBusy: {color: color.scanBg},
  close: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  closeTxt: {fontFamily: font.regular, fontSize: 12, color: color.white},
  finder: {
    height: 250,
    backgroundColor: color.scanField,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  finderSmall: {height: 168},
  finderFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: color.scanField,
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  reticle: {
    width: 216,
    height: 132,
    borderWidth: 2,
    overflow: 'hidden',
  },
  sweep: {position: 'absolute', left: 0, right: 0, height: 2, top: 65},
  hint: {
    position: 'absolute',
    left: 16,
    bottom: 12,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.6)',
  },
  torchOn: {
    position: 'absolute',
    right: 16,
    bottom: 12,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: '#ffd7a0',
  },
  sheet: {flex: 1, backgroundColor: color.ground},
  banner: {
    backgroundColor: color.accent,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  bannerTitle: {
    fontFamily: font.extraBold,
    fontSize: 14,
    letterSpacing: 0.28,
    color: color.white,
  },
  bannerText: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.white,
    marginTop: 2,
  },
  form: {paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8},
  formKicker: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.99,
    textTransform: 'uppercase',
    color: color.accent700,
    marginBottom: 4,
  },
  bar: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.ink,
    fontVariant: ['tabular-nums'],
    marginBottom: 10,
  },
  fieldLabel: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.99,
    textTransform: 'uppercase',
    color: color.n700,
    marginBottom: 4,
    marginTop: 8,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    paddingHorizontal: 12,
    fontFamily: font.regular,
    fontSize: 15,
    color: color.ink,
  },
  countToggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: color.ink,
    height: 44,
  },
  countBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.paper,
  },
  countBtnOn: {backgroundColor: color.ink},
  countBtnTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.4,
    color: color.ink,
  },
  countBtnTxtOn: {color: color.onInk},
  modeHelp: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 8,
    marginBottom: 4,
  },
  required: {color: color.accent700},
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    height: 44,
  },
  stepBtn: {width: 40, alignItems: 'center', justifyContent: 'center'},
  stepTxt: {fontFamily: font.extraBold, fontSize: 20, color: color.ink},
  qtyInput: {
    flex: 1,
    textAlign: 'center',
    fontFamily: font.extraBold,
    fontSize: 18,
    color: color.ink,
    padding: 0,
  },
  stepperWarn: {borderColor: color.accent},
  math: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.ink,
    marginTop: 10,
  },
  mathWait: {color: color.accent700, fontFamily: font.regular},
  onHand: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 10,
  },
  addBtn: {
    marginTop: 12,
    backgroundColor: color.accent,
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  addBtnOut: {backgroundColor: color.ink},
  addBtnWait: {backgroundColor: color.n700},
  addTxt: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.white,
    letterSpacing: -0.2,
  },
  discard: {paddingVertical: 12},
  discardTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: color.accent700,
  },
  last: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  lastName: {
    fontFamily: font.extraBold,
    fontSize: 17,
    letterSpacing: -0.17,
    color: color.ink,
  },
  lastBar: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums'],
  },
  lastDelta: {
    fontFamily: font.extraBold,
    fontSize: 22,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  lastOn: {fontFamily: font.regular, fontSize: 11, color: color.n700},
  emptyLine: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: color.divider,
  },
  count: {
    paddingTop: 8,
    paddingHorizontal: 16,
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.88,
    textTransform: 'uppercase',
    color: color.n700,
  },
  modeCaption: {
    paddingBottom: 8,
    paddingHorizontal: 16,
    fontFamily: font.regular,
    fontSize: 10,
    color: color.n600,
  },
  modeBtns: {
    marginLeft: 'auto',
    flexDirection: 'row',
    borderLeftWidth: 1,
    borderLeftColor: color.divider,
  },
  mode: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    backgroundColor: color.ground,
  },
  modeBox: {borderLeftWidth: 1, borderLeftColor: color.divider},
  modeOn: {backgroundColor: color.ink},
  modeTxt: {fontFamily: font.extraBold, fontSize: 13, color: color.ink},
  controls: {flexDirection: 'row', backgroundColor: color.divider},
  ctrl: {
    flex: 1,
    backgroundColor: color.ground,
    paddingVertical: 18,
    paddingHorizontal: 12,
    marginRight: 1,
  },
  ctrlDone: {flex: 1.2, backgroundColor: color.ink, marginRight: 0},
  ctrlTxt: {fontFamily: font.extraBold, fontSize: 13, color: color.ink},
});
