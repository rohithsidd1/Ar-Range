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
import {makeScanHandlers, type ScanStep} from './ScanHandlers';
import {makeDoConfirm} from './ConfirmHandler';
import {type PickerLineProps, type RackBannerState} from './shared';

type Props = PickerLineProps;

/**
 * The pick sandwich — 4 gates, one per proof:
 *   1. scan the rack (open), 2. scan the item (mandatory),
 *   3. count (+ fill), 4. scan the rack again (close) → CONFIRM.
 */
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

  const [step, setStep] = useState<ScanStep>(1);
  const [count, setCount] = useState<number | null>(null);
  const [fill, setFill] = useState(0);
  const [itemOk, setItemOk] = useState<boolean | null>(null);
  const [itemBarcode, setItemBarcode] = useState<string | null>(null);
  const [rackBanner, setRackBanner] = useState<RackBannerState>(null);
  const [openToken, setOpenToken] = useState<string | null>(null);
  const [closeToken, setCloseToken] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [alreadyRecorded, setAlreadyRecorded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [devCode, setDevCode] = useState('');

  const stepRef = useRef(step);
  stepRef.current = step;

  // Stepping back invalidates every downstream proof: the confirm call must
  // carry proofs scanned on the way forward, never survivors of a detour.
  const setStepAndClear = (n: ScanStep) => {
    if (n === 1) {
      setOpenToken(null);
      setItemOk(null);
      setItemBarcode(null);
      setCloseToken(null);
    } else if (n === 2) {
      setItemOk(null);
      setItemBarcode(null);
      setCloseToken(null);
    } else if (n === 3) {
      setCloseToken(null);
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
        setStepAndClear((s - 1) as ScanStep);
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

  const {
    handleOpenRackToken,
    handleItemCode,
    handleCloseRackToken,
    handleStrayRackToken,
    handleStrayItemCode,
  } = makeScanHandlers({
    lineToken,
    line,
    racks: appRef.current.racks,
    say: app.say,
    tr,
    setRackBanner,
    setConfirmError,
    setOpenToken,
    setCloseToken,
    setStep: setStepAndClear,
    setItemOk,
    setItemBarcode,
  });

  // The finder callbacks are routed by step: proofs only land on their own
  // gate, everything else is words, never state.
  const onRackToken =
    step === 1
      ? handleOpenRackToken
      : step === 4
        ? (p: string) => handleCloseRackToken(p, openToken)
        : (p: string) => handleStrayRackToken(p, step);
  const onCode =
    step === 1
      ? () => app.say(tr('scanRackFirst'))
      : step === 2
        ? handleItemCode
        : handleStrayItemCode;

  const setCountClamped = (n: number) => {
    setCount(Math.max(0, n));
    setConfirmError(null);
  };

  const goNext = () => {
    setFill(rack?.fillLevel ?? 0);
    setConfirmError(null);
    setStepAndClear(4);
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
    openToken,
    closeToken,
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
      setStepAndClear((step - 1) as ScanStep);
    }
  };

  const handleDevGo = () => {
    const code = devCode.trim().toUpperCase();
    const r = appRef.current.racks.find(x => x.code === code);
    if (r) {
      handleOpenRackToken(r.qrToken);
    } else {
      appRef.current.say(tr('unknownRack'));
    }
  };

  const headTitle =
    step === 1 ? (
      <T v="code" scale="picker" align="center" numberOfLines={1}>
        {line.rackCode}
      </T>
    ) : step === 2 ? (
      <T v="label" scale="picker" align="center" numberOfLines={2}>
        {tr('scanItem')}
      </T>
    ) : step === 3 ? (
      <T v="label" scale="picker" align="center" numberOfLines={2}>
        {tr('countTitle')}
      </T>
    ) : (
      <T v="label" scale="picker" align="center" numberOfLines={2}>
        {tr('closeTitle')}
      </T>
    );

  return (
    <KeyboardShell style={[styles.root, {paddingTop: insets.top}]}>
      <View style={styles.header}>
        <RoundButton icon="chevron-left" onPress={back} label={tr('back')} />
        <View style={styles.headerMid}>{headTitle}</View>
        <T v="caption" scale="picker" color="secondary" align="right" numberOfLines={1}>
          {`${step} / 4`}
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
          itemOk={itemOk}
          itemBarcode={itemBarcode}
          itemName={itemName}
          fill={fill}
          currentLevel={rack?.fillLevel ?? 0}
          setFill={setFill}
          busy={busy}
          isOut={isOut}
          closeToken={closeToken}
          photoSku={app.skuByCode(line.skuCode)}
          onRackToken={onRackToken}
          onCode={onCode}
          onDevGo={handleDevGo}
          onClearBanner={() => setRackBanner(null)}
          onCount={setCountClamped}
          onSameAsSheet={() => {
            setCountClamped(line.qtyUnits);
            tapLight();
          }}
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
