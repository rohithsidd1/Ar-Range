import React from 'react';
import {Text, View} from 'react-native';
import type {SheetLine} from '../../store/types';
import {useThemedStyles} from '../../theme';
import {useStrings} from '../../i18n/useStrings';
import {makePickerType} from '../../ui/picker/type';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {ProblemPanel} from '../../ui/picker/ProblemPanel';
import type {ProblemState, RackBannerState} from './shared';
import {RackStep} from './RackStep';
import {CountStep} from './CountStep';
import {FillStep} from './FillStep';

export type PickerBodyProps = {
  line: SheetLine;
  sheetNumber: string;
  skuCode: string;
  skuName: string;
  barcode: string;
  qtyUnits: number;
  rackCode: string;
  step: 1 | 2 | 3;
  verified: boolean;
  rackFlash: boolean;
  rackBanner: RackBannerState;
  devCode: string;
  setDevCode: (s: string) => void;
  paused: boolean;
  accent: string;
  ink: string;
  sub: string;
  count: number | null;
  packLine: string | null;
  confirmError: string | null;
  checkingItem: boolean;
  itemOk: boolean | null;
  problem: ProblemState;
  fill: number;
  setFill: (n: number) => void;
  busy: boolean;
  isOut: boolean;
  skuPhotoSku: {id: string; barcode: string; code: string; name: string; pack: number; imagePath: string | null} | undefined;
  onRackToken: (p: string) => void;
  onCode: (c: string) => void;
  onCloseScan: () => void;
  onDevGo: () => void;
  onGotoCount: () => void;
  onCount: (n: number) => void;
  onSameAsSheet: () => void;
  onToggleChecking: () => void;
  onCloseChecking: () => void;
  onRackLabelDuringCheck: () => void;
  onNext: () => void;
  onProblem: () => void;
  onConfirm: () => void;
  onCloseProblem: () => void;
  onSentProblem: () => void;
};

export const PickerBody: React.FC<PickerBodyProps> = p => {
  const styles = useThemedStyles(makeStyles);
  const t = useThemedStyles(makePickerType);
  const tr = useStrings();
  return (
    <>
      <View style={styles.itemHead}>
        {p.skuPhotoSku ? (
          <SkuPhoto sku={p.skuPhotoSku as never} size={64} />
        ) : (
          <SkuThumb uri={null} name={p.skuName} size={64} />
        )}
        <View style={styles.itemMid}>
          <Text style={[t.big, {color: p.ink}]} numberOfLines={2}>
            {p.skuName}
          </Text>
          <Text style={t.barcode}>{p.barcode}</Text>
        </View>
      </View>
      <View style={styles.qtyHead}>
        <Text style={[t.huge, {color: p.ink}]}>{p.qtyUnits}</Text>
        <Text style={[t.label, {color: p.sub}]}>{tr('units')}</Text>
        <Text style={[t.huge, {color: p.ink}]}>→ {p.rackCode}</Text>
      </View>
      {p.step === 1 ? (
        <RackStep
          line={p.line}
          verified={p.verified}
          rackFlash={p.rackFlash}
          rackBanner={p.rackBanner}
          devCode={p.devCode}
          setDevCode={p.setDevCode}
          paused={p.paused}
          accent={p.accent}
          ink={p.ink}
          onRackToken={p.onRackToken}
          onCode={p.onCode}
          onCloseScan={p.onCloseScan}
          onDevGo={p.onDevGo}
          onGotoCount={p.onGotoCount}
        />
      ) : null}
      {p.step === 2 ? (
        <CountStep
          line={p.line}
          count={p.count}
          packLine={p.packLine}
          confirmError={p.confirmError}
          checkingItem={p.checkingItem}
          itemOk={p.itemOk}
          pausedForProblem={p.problem != null}
          accent={p.accent}
          onCount={p.onCount}
          onSameAsSheet={p.onSameAsSheet}
          onToggleChecking={p.onToggleChecking}
          onCloseChecking={p.onCloseChecking}
          onCode={p.onCode}
          onRackLabelDuringCheck={p.onRackLabelDuringCheck}
          onNext={p.onNext}
          onProblem={p.onProblem}
        />
      ) : null}
      {p.step === 3 ? (
        <FillStep
          line={p.line}
          fill={p.fill}
          setFill={p.setFill}
          confirmError={p.confirmError}
          busy={p.busy}
          isOut={p.isOut}
          accent={p.accent}
          count={p.count}
          onConfirm={p.onConfirm}
        />
      ) : null}
      {p.problem ? (
        <ProblemPanel
          sheetNumber={p.sheetNumber}
          lines={[p.line]}
          initialLineId={p.line.id}
          initialKind={p.problem.kind}
          initialCounted={p.problem.counted}
          onClose={p.onCloseProblem}
          onSent={p.onSentProblem}
        />
      ) : null}
    </>
  );
};

const makeStyles = () => ({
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
});
