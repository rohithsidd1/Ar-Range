import React from 'react';
import {View} from 'react-native';
import type {SheetLine} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {useStrings} from '../../i18n/useStrings';
import {RackTag} from '../../ui/primitives';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {T} from '../../ui/T';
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
  const tr = useStrings();
  return (
    <View style={styles.root}>
      <View style={styles.itemHead}>
        {p.skuPhotoSku ? (
          <SkuPhoto sku={p.skuPhotoSku as never} size={64} />
        ) : (
          <SkuThumb uri={null} name={p.skuName} size={64} />
        )}
        <View style={styles.itemMid}>
          <T v="h3" scale="picker" numberOfLines={2}>
            {p.skuName}
          </T>
          <T v="mono" scale="picker" color="secondary" numeric numberOfLines={1}>
            {p.barcode}
          </T>
        </View>
        <RackTag code={p.rackCode} picker />
      </View>
      <View style={styles.qtyHead}>
        <T v="hero" scale="picker" numeric numberOfLines={1}>
          {String(p.qtyUnits)}
        </T>
        <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
          {tr('units')}
        </T>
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
          isOut={p.isOut}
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
    </View>
  );
};

const makeStyles = (_color: Colors) => ({
  root: {flex: 1},
  itemHead: {
    flexDirection: 'row' as const,
    gap: space.x3,
    paddingHorizontal: space.x5,
    paddingVertical: space.x2,
    alignItems: 'center' as const,
  },
  itemMid: {flex: 1, minWidth: 0},
  qtyHead: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: space.x2,
    paddingHorizontal: space.x5,
    paddingBottom: space.x2,
  },
});
