import React, {useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, View} from 'react-native';
import {useCameraPermission} from 'react-native-vision-camera';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import {useScanSource} from '../../scan/ScanSourceProvider';
import {useCloudRefresh} from '../../store/useCloudRefresh';
import type {SheetLine} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {tapLight} from '../../platform/haptics';
import {pressFeedback} from '../../platform/press';
import {T} from '../../ui/T';
import {PickerBody} from './PickerBody';
import {makeScanHandlers} from './ScanHandlers';
import {makeDoConfirm} from './ConfirmHandler';
import {KeyboardShell, scrollDefaults} from '../../platform';
import type {
  PickerLineProps,
  ProblemState,
  RackBannerState,
} from './shared';

type Props = PickerLineProps;

export const PickerLineScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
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
  const [rackBanner, setRackBanner] = useState<RackBannerState>(null);
  const [rackFlash, setRackFlash] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ProblemState>(null);
  const [devCode, setDevCode] = useState('');
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stepRef = useRef(step);
  stepRef.current = step;

  // iOS swipe-back and Android back go back a step before leaving the screen.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', e => {
        const s = stepRef.current;
        if (s === 1 || doneRef.current) {
          return;
        }
        e.preventDefault();
        tapLight();
        setStep(s === 3 ? 2 : 1);
      }),
    [navigation],
  );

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
      a.say(tr('takenBack'));
      navigation.popToTop();
    }
  }, [activeId, lineId, navigation, tr]);

  useEffect(() => {
    const timer = flashTimer.current;
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, []);

  const backPress = pressFeedback('pill', color.divider);

  if (!found) {
    return (
      <View style={[styles.root, styles.light, {paddingTop: insets.top}]}>
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={tr('back')}
          android_ripple={backPress.android_ripple}
          style={s => [styles.back, backPress.style(s)]}>
          <T v="btn" scale="picker" numberOfLines={1}>
            {tr('back')}
          </T>
        </Pressable>
        <View style={styles.pad}>
          <T v="h2" scale="picker" numberOfLines={2}>
            {tr('lineNotFound')}
          </T>
        </View>
      </View>
    );
  }

  const line: SheetLine = found.line;
  const isOut = found.type === 'out';
  const rack = app.racks.find(r => r.id === line.rackId);
  const expectedToken = rack?.qrToken ?? '';
  const packLine =
    line.packMode && line.boxCount
      ? `${line.boxCount} ${tr('boxesWord')} × ${line.packQty} = ${line.qtyUnits}`
      : null;

  const {handleRackToken, handleCode} = makeScanHandlers({
    checkingItem,
    expectedToken,
    line,
    racks: appRef.current.racks,
    say: app.say,
    tr,
    setRackBanner,
    setConfirmError,
    setVerified,
    setRackFlash,
    setStep,
    setItemOk,
    setItemBarcode,
    setCheckingItem,
    flashTimer,
  });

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

  const doConfirm = makeDoConfirm({
    busy,
    count,
    line,
    expectedToken,
    fill,
    isOut,
    itemBarcode,
    confirmLine: a => appRef.current.confirmLine(a),
    refreshSheets: () => void appRef.current.refreshSheets(),
    say: app.say,
    tr,
    setBusy,
    setConfirmError,
    setVerified,
    setStep,
    markDone: () => {
      doneRef.current = true;
    },
    goBack: () => navigation.goBack(),
  });

  const back = () => {
    if (step === 1) {
      navigation.goBack();
    } else {
      tapLight();
      setStep(step === 3 ? 2 : 1);
    }
  };

  const handleDevGo = () => {
    const code = devCode.trim().toUpperCase();
    const r = appRef.current.racks.find(x => x.code === code);
    if (r) {
      handleRackToken(r.qrToken);
    } else {
      appRef.current.say(tr('unknownRack'));
    }
  };

  const scanning = (step === 1 && !verified) || checkingItem;
  const paused = !scanning || problem != null;
  const dark = step === 1;

  return (
    <KeyboardShell
      style={[
        styles.root,
        dark ? styles.dark : styles.light,
        {paddingTop: insets.top},
      ]}>
      <Pressable
        onPress={back}
        accessibilityRole="button"
        accessibilityLabel={tr('back')}
        android_ripple={backPress.android_ripple}
        style={s => [styles.back, backPress.style(s)]}>
        <T v="btn" scale="picker" color={dark ? 'inverse' : 'primary'} numberOfLines={1}>
          {tr('back')}
        </T>
      </Pressable>
      <ScrollView style={styles.body} {...scrollDefaults} keyboardShouldPersistTaps="handled">
        <PickerBody
          line={line}
          sheetNumber={found.sheetNumber}
          skuCode={line.skuCode}
          skuName={line.skuName}
          barcode={line.barcode}
          qtyUnits={line.qtyUnits}
          rackCode={line.rackCode}
          step={step}
          verified={verified}
          rackFlash={rackFlash}
          rackBanner={rackBanner}
          devCode={devCode}
          setDevCode={setDevCode}
          paused={paused}
          count={count}
          packLine={packLine}
          confirmError={confirmError}
          checkingItem={checkingItem}
          itemOk={itemOk}
          problem={problem}
          fill={fill}
          setFill={setFill}
          busy={busy}
          isOut={isOut}
          skuPhotoSku={app.skuByCode(line.skuCode)}
          onRackToken={handleRackToken}
          onCode={handleCode}
          onCloseScan={() => navigation.goBack()}
          onDevGo={handleDevGo}
          onGotoCount={() => setStep(2)}
          onCount={setCountClamped}
          onSameAsSheet={() => {
            setCountClamped(line.qtyUnits);
            tapLight();
          }}
          onToggleChecking={() => {
            setCheckingItem(v => !v);
            tapLight();
          }}
          onCloseChecking={() => setCheckingItem(false)}
          onRackLabelDuringCheck={() => app.say(tr('scanItemNotRack'))}
          onNext={goNext}
          onProblem={openProblem}
          onConfirm={doConfirm}
          onCloseProblem={() => setProblem(null)}
          onSentProblem={() => {
            setProblem(null);
            navigation.goBack();
          }}
        />
      </ScrollView>
    </KeyboardShell>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1},
  dark: {backgroundColor: color.scanBg},
  light: {backgroundColor: color.ground},
  body: {flex: 1},
  back: {
    minHeight: 60,
    justifyContent: 'center' as const,
    paddingHorizontal: space.x5,
  },
  pad: {paddingHorizontal: space.x5},
});
