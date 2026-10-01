import React, {useEffect, useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import {useCameraPermission} from 'react-native-vision-camera';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import {useScanSource} from '../../scan/ScanSourceProvider';
import {useCloudRefresh} from '../../store/useCloudRefresh';
import type {SheetLine} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {makePickerType} from '../../ui/picker/type';
import {vibrateLight} from '../../utils/haptics';
import {PickerBody} from './PickerBody';
import {makeScanHandlers} from './ScanHandlers';
import {makeDoConfirm} from './ConfirmHandler';
import type {
  PickerLineProps,
  ProblemState,
  RackBannerState,
} from './shared';

type Props = PickerLineProps;

export const PickerLineScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const tr = useStrings();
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
  const [rackBanner, setRackBanner] = useState<RackBannerState>(null);
  const [rackFlash, setRackFlash] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ProblemState>(null);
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

  if (!found) {
    return (
      <View style={[styles.root, styles.light, {paddingTop: insets.top}]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={t.label}>{tr('back')}</Text>
        </Pressable>
        <Text style={[t.big, styles.pad]}>{tr('lineNotFound')}</Text>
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
  const ink = dark ? color.white : color.ink;
  const sub = dark ? 'rgba(255,255,255,0.65)' : color.n700;

  return (
    <KeyboardAvoidingView
      style={[
        styles.root,
        dark ? styles.dark : styles.light,
        {paddingTop: insets.top},
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable onPress={back} style={styles.back}>
        <Text style={[t.label, {color: ink}]}>{tr('back')}</Text>
      </Pressable>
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
        accent={accent}
        ink={ink}
        sub={sub}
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
          vibrateLight();
        }}
        onToggleChecking={() => {
          setCheckingItem(v => !v);
          vibrateLight();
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
});
