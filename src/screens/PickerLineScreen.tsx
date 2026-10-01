import React, {useEffect, useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import {useCameraPermission} from 'react-native-vision-camera';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import type {RootStackParamList} from '../navigation/types';
import {isAlreadyDone} from '../lib/idempotent';
import {useAppData} from '../store/AppStore';
import {useScanSource} from '../scan/ScanSourceProvider';
import {useCloudRefresh} from '../store/useCloudRefresh';
import type {IssueKind, SheetLine} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Field} from '../ui/primitives';
import {SkuThumb} from '../ui/scan/CatalogPicker';
import {SkuPhoto} from '../ui/SkuPhoto';
import {ScanChrome} from '../ui/scan/ScanChrome';
import {ProblemPanel} from '../ui/picker/ProblemPanel';
import {makePickerType} from '../ui/picker/type';
import {vibrateError, vibrateLight, vibrateSuccess} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'PickerLine'>;

const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'];
const FILL_PCT = [0, 25, 50, 75, 100];

const stripToken = (code: string) => code.replace(/^ARR-RACK:/, '');

export const PickerLineScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const renderCount = useRef(0);
  useEffect(() => {
    if (__DEV__) {
      renderCount.current += 1;
      console.log(`[PickerLineScreen] render #${renderCount.current}`);
    }
  });
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const t = useThemedStyles(makePickerType);
  const insets = useSafeAreaInsets();
  useCloudRefresh(true, 'sheets');

  const appRef = useRef(app);
  appRef.current = app;
  const lineId = route.params.lineId;
  const doneRef = useRef(false);
  const scan = useScanSource();
  const {
    hasPermission: camPermission,
    requestPermission: requestCamPermission,
  } = useCameraPermission();

  useEffect(() => {
    if (!scan.useCamera || camPermission) {
      return;
    }
    requestCamPermission();
  }, [scan.useCamera, camPermission, requestCamPermission]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [verified, setVerified] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [fill, setFill] = useState(0);
  const [checkingItem, setCheckingItem] = useState(false);
  const [itemOk, setItemOk] = useState<boolean | null>(null);
  const [itemBarcode, setItemBarcode] = useState<string | null>(null);
  const [rackBanner, setRackBanner] = useState<{
    title: string;
    body: string;
  } | null>(null);
  const [rackFlash, setRackFlash] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{
    kind: IssueKind | null;
    counted: number | null;
  } | null>(null);
  const [devCode, setDevCode] = useState('');
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const found = (() => {
    const a = appRef.current;
    const act = a.myActiveSheet();
    const inActive = act?.lines.find(l => l.id === lineId);
    if (inActive && act) {
      return {line: inActive, sheetNumber: act.number, type: act.type};
    }
    for (const s of a.sheets) {
      const l = s.lines.find(x => x.id === lineId);
      if (l) {
        return {line: l, sheetNumber: s.number, type: s.type};
      }
    }
    return null;
  })();

  const activeId = app.myActiveSheet()?.id ?? null;

  useEffect(() => {
    if (activeId || doneRef.current) {
      return;
    }
    const a = appRef.current;
    const s = a.sheets.find(x => x.lines.some(l => l.id === lineId));
    if (s && (s.status === 'completed' || s.status === 'picked')) {
      navigation.goBack();
    } else {
      a.say('Sheet was taken back');
      navigation.popToTop();
    }
  }, [activeId, lineId, navigation]);

  useEffect(() => {
    return () => {
      if (flashTimer.current) {
        clearTimeout(flashTimer.current);
      }
    };
  }, []);

  if (!found) {
    return (
      <View style={[styles.root, styles.light, {paddingTop: insets.top}]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={t.label}>Back</Text>
        </Pressable>
        <Text style={[t.big, styles.pad]}>Line not found.</Text>
      </View>
    );
  }

  const line: SheetLine = found.line;
  const isOut = found.type === 'out';
  const accent = isOut ? color.ink : color.accent;
  const rack = app.racks.find(r => r.id === line.rackId);
  const expectedToken = rack?.qrToken ?? '';
  const packLine =
    line.packMode && line.boxCount
      ? `${line.boxCount} boxes × ${line.packQty} = ${line.qtyUnits}`
      : null;

  const handleRackToken = (payload: string) => {
    const token = stripToken(payload);
    if (checkingItem) {
      app.say('Scan the item, not the rack.');
      return;
    }
    if (!token) {
      return;
    }
    if (token === expectedToken && expectedToken) {
      vibrateSuccess();
      setRackBanner(null);
      setConfirmError(null);
      setVerified(true);
      setRackFlash(true);
      if (flashTimer.current) {
        clearTimeout(flashTimer.current);
      }
      flashTimer.current = setTimeout(() => setRackFlash(false), 800);
      setStep(2);
      return;
    }
    vibrateError();
    const other = appRef.current.racks.find(r => r.qrToken === token);
    if (other) {
      setRackBanner({
        title: 'Wrong rack',
        body: `This is ${other.code}. Go to ${line.rackCode}.`,
      });
    } else {
      setRackBanner({
        title: 'Wrong rack',
        body: 'That label is not from this godown.',
      });
    }
  };

  const handleCode = (code: string) => {
    if (checkingItem) {
      if (code === line.barcode) {
        vibrateSuccess();
        setItemOk(true);
        setItemBarcode(code);
      } else {
        vibrateError();
        setItemOk(false);
      }
      setCheckingItem(false);
      return;
    }
    app.say('Scan the rack label first.');
  };

  const setCountClamped = (n: number) => {
    setCount(Math.max(0, n));
    setConfirmError(null);
  };

  const goNext = () => {
    setFill(rack?.fillLevel ?? 0);
    setConfirmError(null);
    setStep(3);
  };

  const openProblem = () => {
    if (count == null) {
      return;
    }
    setProblem({
      kind: count < line.qtyUnits ? 'short_stock' : 'other',
      counted: count,
    });
  };

  const doConfirm = async () => {
    if (busy || count == null) {
      return;
    }
    setBusy(true);
    setConfirmError(null);
    const err = await appRef.current.confirmLine({
      line: line.id,
      rackToken: expectedToken,
      countedQty: count,
      fillLevel: fill,
      itemBarcode,
    });
    setBusy(false);
    if (!err) {
      vibrateSuccess();
      appRef.current.say(`${count} on ${line.rackCode} ✓`);
      doneRef.current = true;
      navigation.goBack();
      return;
    }
    if (isAlreadyDone(err)) {
      vibrateSuccess();
      void appRef.current.refreshSheets();
      appRef.current.say('Already recorded');
      doneRef.current = true;
      navigation.goBack();
      return;
    }
    vibrateError();
    if (/wrong rack/i.test(err)) {
      setConfirmError(err);
      setVerified(false);
      setStep(1);
    } else if (/count mismatch/i.test(err)) {
      setConfirmError(err);
      setStep(2);
    } else {
      setConfirmError(err);
    }
  };

  const back = () => {
    if (step === 1) {
      navigation.goBack();
    } else {
      setStep(step === 3 ? 2 : 1);
    }
  };

  const scanning = (step === 1 && !verified) || checkingItem;
  const paused = !scanning || problem != null;
  const dark = step === 1;
  const ink = dark ? color.white : color.ink;
  const sub = dark ? 'rgba(255,255,255,0.65)' : color.n700;

  const errorBanner = (msg: string) => (
    <View style={styles.errorBanner}>
      <Text style={styles.errorTxt}>{msg}</Text>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[
        styles.root,
        dark ? styles.dark : styles.light,
        {paddingTop: insets.top},
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable onPress={back} style={styles.back}>
        <Text style={[t.label, {color: ink}]}>Back</Text>
      </Pressable>
      <View style={styles.itemHead}>
        {(() => {
          const sku = app.skuByCode(line.skuCode);
          return sku ? (
            <SkuPhoto sku={sku} size={64} />
          ) : (
            <SkuThumb uri={null} name={line.skuName} size={64} />
          );
        })()}
        <View style={styles.itemMid}>
          <Text style={[t.big, {color: ink}]} numberOfLines={2}>
            {line.skuName}
          </Text>
          <Text style={t.barcode}>{line.barcode}</Text>
        </View>
      </View>
      <View style={styles.qtyHead}>
        <Text style={[t.huge, {color: ink}]}>{line.qtyUnits}</Text>
        <Text style={[t.label, {color: sub}]}>units</Text>
        <Text style={[t.huge, {color: ink}]}>→ {line.rackCode}</Text>
      </View>

      {step === 1 ? (
        <>
          {verified ? (
            <View style={styles.verified}>
              <View
                style={[
                  styles.verifiedStrip,
                  {backgroundColor: color.fill.green},
                ]}
              />
              <Text style={t.big}>Rack OK</Text>
              <Text style={t.huge}>{line.rackCode}</Text>
              <Pressable
                onPress={() => setStep(2)}
                style={[t.primaryBtn, {backgroundColor: accent}]}>
                <Text style={t.primaryTxt}>COUNT</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <ScanChrome
                bare
                title=""
                sub=""
                paused={paused}
                hint="SCAN THE RACK LABEL"
                onClose={() => navigation.goBack()}
                onCode={handleCode}
                onRackLabel={handleRackToken}
              />
              <Text style={[t.huge, {color: ink}, styles.bigRack]}>
                {line.rackCode}
              </Text>
              {rackFlash ? <View style={styles.flash} /> : null}
              {__DEV__ ? (
                <View style={styles.devRow}>
                  <View style={styles.devInput}>
                    <Field
                      label="Type rack code"
                      value={devCode}
                      onChangeText={setDevCode}
                      autoCapitalize="characters"
                      placeholder="B-12"
                    />
                  </View>
                  <Pressable
                    onPress={() => {
                      const code = devCode.trim().toUpperCase();
                      const r = appRef.current.racks.find(
                        x => x.code === code,
                      );
                      if (r) {
                        handleRackToken(r.qrToken);
                      } else {
                        appRef.current.say('Unknown rack code');
                      }
                    }}
                    style={styles.devGo}>
                    <Text style={t.label}>Go</Text>
                  </Pressable>
                </View>
              ) : null}
            </>
          )}
          {rackBanner && !verified ? (
            <View style={styles.errorBanner}>
              <Text style={t.huge}>{rackBanner.title}</Text>
              <Text style={[t.big, styles.errBody]}>{rackBanner.body}</Text>
            </View>
          ) : null}
        </>
      ) : null}

      {step === 2 ? (
        <View style={styles.stepBody}>
          {confirmError ? errorBanner(confirmError) : null}
          <Text style={t.label}>Sheet says</Text>
          <Text style={t.huge}>{line.qtyUnits}</Text>
          <Text style={t.label}>{packLine || 'units'}</Text>
          <Text style={[t.label, styles.mt]}>You counted</Text>
          <View style={styles.counter}>
            <Pressable
              onPress={() => setCountClamped((count ?? 0) - 10)}
              style={styles.stepBtnWide}>
              <Text style={styles.stepTxt}>−10</Text>
            </Pressable>
            <Pressable
              onPress={() => setCountClamped((count ?? 0) - 1)}
              style={styles.stepBtn}>
              <Text style={styles.stepTxt}>−1</Text>
            </Pressable>
            <Text style={t.huge}>{count == null ? '—' : count}</Text>
            <Pressable
              onPress={() => setCountClamped((count ?? 0) + 1)}
              style={styles.stepBtn}>
              <Text style={styles.stepTxt}>+1</Text>
            </Pressable>
            <Pressable
              onPress={() => setCountClamped((count ?? 0) + 10)}
              style={styles.stepBtnWide}>
              <Text style={styles.stepTxt}>+10</Text>
            </Pressable>
          </View>
          <Pressable
            onPress={() => {
              setCountClamped(line.qtyUnits);
              vibrateLight();
            }}
            style={t.outlineBtn}>
            <Text style={t.outlineTxt}>SAME AS SHEET · {line.qtyUnits}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setCheckingItem(v => !v);
              vibrateLight();
            }}
            style={t.outlineBtn}>
            <Text style={t.outlineTxt}>CHECK THE ITEM</Text>
          </Pressable>
          {checkingItem ? (
            <ScanChrome
              bare
              title=""
              sub=""
              paused={problem != null}
              hint="SCAN THE ITEM"
              onClose={() => setCheckingItem(false)}
              onCode={handleCode}
              onRackLabel={() => app.say('Scan the item, not the rack.')}
            />
          ) : null}
          {itemOk === true ? (
            <Text style={styles.okTxt}>✓ Right item</Text>
          ) : null}
          {itemOk === false ? (
            <Text style={styles.wrongTxt}>
              Wrong item — this is not {line.skuName}
            </Text>
          ) : null}
          <View style={styles.primaryWrap}>
            {count == null ? (
              <View style={[t.primaryBtn, styles.primaryOff]}>
                <Text style={t.primaryTxt}>ENTER YOUR COUNT</Text>
              </View>
            ) : count === line.qtyUnits ? (
              <Pressable
                onPress={goNext}
                style={[t.primaryBtn, {backgroundColor: accent}]}>
                <Text style={t.primaryTxt}>NEXT</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={openProblem}
                style={styles.reportBtn}>
                <Text style={styles.reportTxt}>
                  REPORT PROBLEM · COUNTED {count}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      ) : null}

      {step === 3 ? (
        <View style={styles.stepBody}>
          {confirmError ? errorBanner(confirmError) : null}
          <Text style={t.label}>How full is {line.rackCode} now?</Text>
          <View style={styles.fills}>
            {FILL_LABELS.map((label, level) => {
              const on = fill === level;
              return (
                <Pressable
                  key={label}
                  onPress={() => {
                    setFill(level);
                    vibrateLight();
                  }}
                  style={[
                    styles.fillBlock,
                    on && styles.fillOn,
                  ]}>
                  <View
                    style={[
                      styles.fillRect,
                      {
                        height: `${FILL_PCT[level]}%`,
                        backgroundColor: on ? color.ink : color.n400,
                      },
                    ]}
                  />
                  <Text style={styles.fillLabel}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.primaryWrap}>
            <Pressable
              onPress={doConfirm}
              disabled={busy}
              style={[
                t.primaryBtn,
                styles.confirmBtn,
                {backgroundColor: busy ? color.n400 : accent},
              ]}>
              <Text style={t.primaryTxt} numberOfLines={1}>
                {busy
                  ? 'WORKING…'
                  : isOut
                    ? `CONFIRM TAKE ${count} FROM ${line.rackCode}`
                    : `CONFIRM ${count} → ${line.rackCode}`}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {problem ? (
        <ProblemPanel
          sheetNumber={found.sheetNumber}
          lines={[line]}
          initialLineId={line.id}
          initialKind={problem.kind}
          initialCounted={problem.counted}
          onClose={() => setProblem(null)}
          onSent={() => {
            setProblem(null);
            navigation.goBack();
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1},
  dark: {backgroundColor: color.scanBg},
  light: {backgroundColor: color.ground},
  back: {
    minHeight: 64,
    justifyContent: 'center' as const,
    paddingHorizontal: 18,
  },
  pad: {paddingHorizontal: 18},
  itemHead: {
    flexDirection: 'row' as const,
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
    alignItems: 'center' as const,
  },
  itemMid: {flex: 1, minWidth: 0},
  qtyHead: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  bigRack: {textAlign: 'center' as const, paddingVertical: 12},
  flash: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: `${color.fill.green}40`,
  },
  verified: {paddingHorizontal: 18, paddingVertical: 12, gap: 12},
  verifiedStrip: {height: 8},
  devRow: {
    flexDirection: 'row' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 8,
    alignItems: 'flex-end' as const,
  },
  devInput: {flex: 1},
  devGo: {
    minHeight: 64,
    minWidth: 64,
    borderWidth: 1,
    borderColor: color.white,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 12,
  },
  errorBanner: {
    backgroundColor: color.accent,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginTop: 8,
    gap: 6,
  },
  errorTxt: {
    fontFamily: font.extraBold,
    fontSize: 28,
    lineHeight: 30,
    color: color.white,
  },
  errBody: {color: color.white},
  stepBody: {flex: 1, paddingHorizontal: 18, paddingTop: 8, gap: 10},
  mt: {marginTop: 12},
  counter: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    borderWidth: 1,
    borderColor: color.divider,
    minHeight: 88,
    paddingHorizontal: 4,
  },
  stepBtn: {
    minHeight: 80,
    minWidth: 56,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 6,
  },
  stepBtnWide: {
    minHeight: 80,
    minWidth: 72,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 6,
  },
  stepTxt: {
    fontFamily: font.extraBold,
    fontSize: 28,
    color: color.ink,
  },
  okTxt: {
    fontFamily: font.extraBold,
    fontSize: 20,
    color: color.fill.green,
  },
  wrongTxt: {
    fontFamily: font.extraBold,
    fontSize: 20,
    color: color.accent,
  },
  primaryWrap: {marginTop: 'auto' as const, paddingBottom: 18},
  primaryOff: {backgroundColor: color.n400},
  reportBtn: {
    minHeight: 64,
    borderWidth: 2,
    borderColor: color.accent,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  reportTxt: {
    fontFamily: font.extraBold,
    fontSize: 22,
    lineHeight: 26,
    color: color.accent,
    textAlign: 'center' as const,
  },
  fills: {flexDirection: 'row' as const, gap: 8, marginTop: 12},
  fillBlock: {
    flex: 1,
    height: 88,
    borderWidth: 1,
    borderColor: color.divider,
    justifyContent: 'flex-end' as const,
    alignItems: 'stretch' as const,
  },
  fillOn: {borderWidth: 2, borderColor: color.ink},
  fillRect: {width: '100%' as const},
  fillLabel: {
    fontFamily: font.regular,
    fontSize: 14,
    color: color.ink,
    textAlign: 'center' as const,
    paddingVertical: 4,
  },
  confirmBtn: {minHeight: 72},
});
