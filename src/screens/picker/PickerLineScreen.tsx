import React, {useEffect, useRef, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import {useCloudRefresh} from '../../store/useCloudRefresh';
import type {SheetLine} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {tapLight} from '../../platform/haptics';
import {KeyboardShell, scrollDefaults} from '../../platform';
import {RoundButton} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {PickerBody} from './PickerBody';
import {makeScanHandlers} from './ScanHandlers';
import {makeDoConfirm} from './ConfirmHandler';
import {type PickerLineProps, type RackBannerState} from './shared';

type Props = PickerLineProps;

export const PickerLineScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const {isWideLandscape} = useLayout();
  useCloudRefresh(true, 'sheets');

  const appRef = useRef(app);
  appRef.current = app;
  const lineId = route.params.lineId;
  const doneRef = useRef(false);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [count, setCount] = useState<number | null>(null);
  const [fill, setFill] = useState(0);
  const [checkingItem, setCheckingItem] = useState(false);
  const [itemOk, setItemOk] = useState<boolean | null>(null);
  const [itemBarcode, setItemBarcode] = useState<string | null>(null);
  const [rackBanner, setRackBanner] = useState<RackBannerState>(null);
  const [scannedToken, setScannedToken] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [alreadyRecorded, setAlreadyRecorded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [devCode, setDevCode] = useState('');

  const stepRef = useRef(step);
  stepRef.current = step;

  // Leaving the rack step invalidates the proof of presence: the confirm
  // call must carry the token that was scanned, never a stored one.
  const setStepAndClear = (n: 1 | 2 | 3) => {
    if (n === 1) {
      setScannedToken(null);
    }
    setStep(n);
  };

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
        setStepAndClear(s === 3 ? 2 : 1);
      }),
    [navigation],
  );

  const found = (() => {
    const a = appRef.current;
    const act = a.myActiveSheet();
    const inActive = act?.lines.find(l => l.id === lineId);
    if (inActive && act) {
      const ordered = [...act.lines].sort((x, y) => x.position - y.position);
      return {
        line: inActive,
        sheetNumber: act.number,
        type: act.type,
        linePos: ordered.findIndex(l => l.id === lineId) + 1,
        lineTotal: ordered.length,
      };
    }
    for (const s of a.sheets) {
      const l = s.lines.find(x => x.id === lineId);
      if (l) {
        return {line: l, sheetNumber: s.number, type: s.type, linePos: 0, lineTotal: 0};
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

  if (!found) {
    return (
      <View style={[styles.root, {paddingTop: insets.top}]}>
        <View style={styles.header}>
          <RoundButton icon="chevron-left" onPress={() => navigation.goBack()} label={tr('back')} />
        </View>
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
  const lineToken = rack?.qrToken ?? '';
  const packLine =
    line.packMode && line.boxCount
      ? `${line.boxCount} ${tr('boxesWord')} × ${line.packQty}`
      : null;
  const verbLine = `${isOut ? tr('takeVerb') : tr('putVerb')} ${line.qtyUnits} ${tr('units')}`;
  const itemName = itemBarcode
    ? (app.skuByBar(itemBarcode)?.name ?? itemBarcode)
    : null;

  const {handleRackToken, handleCode} = makeScanHandlers({
    checkingItem,
    lineToken,
    line,
    racks: appRef.current.racks,
    say: app.say,
    tr,
    setRackBanner,
    setConfirmError,
    setScannedToken,
    setStep: setStepAndClear,
    setItemOk,
    setItemBarcode,
    setCheckingItem,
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
    navigation.navigate(
      'PickerProblem',
      count == null ? {lineId: line.id} : {lineId: line.id, counted: count},
    );
  };

  const doConfirm = makeDoConfirm({
    busy,
    count,
    line,
    scannedToken,
    fill,
    isOut,
    itemBarcode,
    confirmLine: a => appRef.current.confirmLineResult(a),
    refreshSheets: () => void appRef.current.refreshSheets(),
    say: app.say,
    tr,
    setBusy,
    setConfirmError,
    setStep: setStepAndClear,
    markDone: () => {
      doneRef.current = true;
    },
    goBack: () => navigation.goBack(),
    onAlready: () => {
      setAlreadyRecorded(true);
      setTimeout(() => {
        if (!doneRef.current) {
          doneRef.current = true;
          navigation.goBack();
        }
      }, 1500);
    },
  });

  const back = () => {
    if (step === 1) {
      navigation.goBack();
    } else {
      tapLight();
      setStepAndClear(step === 3 ? 2 : 1);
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

  return (
    <KeyboardShell style={[styles.root, {paddingTop: insets.top}]}>
      <View style={styles.header}>
        <RoundButton icon="chevron-left" onPress={back} label={tr('back')} />
        <View style={styles.headerMid}>
          {step === 2 ? (
            <T v="label" scale="picker" align="center" numberOfLines={2}>
              {tr('countTitle')}
            </T>
          ) : (
            <T v="code" scale="picker" align="center" numberOfLines={1}>
              {line.rackCode}
            </T>
          )}
        </View>
        <T v="caption" scale="picker" color="secondary" align="right" numberOfLines={1}>
          {`${step} / 3`}
        </T>
      </View>
      {step !== 1 && found.lineTotal > 0 ? (
        <View style={styles.subRow}>
          <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
            {found.sheetNumber}
          </T>
          <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
            {`${found.linePos} / ${found.lineTotal}`}
          </T>
        </View>
      ) : null}
      <ScrollView
        style={styles.body}
        contentContainerStyle={[
          styles.bodyGrow,
          // `30 — Scan rack, landscape` closes its body 16 under the plate; the
          // phone frames close it 20.
          isWideLandscape ? styles.bodyWide : null,
        ]}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled">
        <PickerBody
          line={line}
          sheetNumber={found.sheetNumber}
          qtyUnits={line.qtyUnits}
          step={step}
          rackBanner={rackBanner}
          devCode={devCode}
          setDevCode={setDevCode}
          count={count}
          packLine={packLine}
          verbLine={verbLine}
          confirmError={confirmError}
          alreadyRecorded={alreadyRecorded}
          checkingItem={checkingItem}
          itemOk={itemOk}
          itemName={itemName}
          fill={fill}
          currentLevel={rack?.fillLevel ?? 0}
          setFill={setFill}
          busy={busy}
          isOut={isOut}
          photoSku={app.skuByCode(line.skuCode)}
          onRackToken={handleRackToken}
          onCode={handleCode}
          onDevGo={handleDevGo}
          onClearBanner={() => setRackBanner(null)}
          onCount={setCountClamped}
          onSameAsSheet={() => {
            setCountClamped(line.qtyUnits);
            tapLight();
          }}
          onToggleChecking={() => {
            setCheckingItem(v => !v);
            tapLight();
          }}
          onRackLabelDuringCheck={() => app.say(tr('scanItemNotRack'))}
          onNext={goNext}
          onProblem={openProblem}
          onConfirm={doConfirm}
        />
      </ScrollView>
    </KeyboardShell>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  header: {
    minHeight: 60,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: space.x5,
    gap: space.x3,
  },
  headerMid: {flex: 1, minWidth: 0, alignItems: 'center' as const},
  subRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: space.x5,
    paddingBottom: space.x2,
  },
  body: {flex: 1},
  bodyGrow: {paddingHorizontal: space.x5, paddingBottom: space.x5, gap: space.x3},
  bodyWide: {paddingBottom: space.x4},
  pad: {paddingHorizontal: space.x5},
});
