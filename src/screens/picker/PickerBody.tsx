import React from 'react';
import {View} from 'react-native';
import type {SheetLine} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {useStrings} from '../../i18n/useStrings';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {RackTag} from '../../ui/primitives';
import {LineItemCard, RackSheetCard, type RackBannerState} from './shared';
import {RackStep} from './RackStep';
import {CountStep} from './CountStep';
import {FillStep} from './FillStep';
import {ItemStep} from './ItemStep';
import {CloseStep} from './CloseStep';
import type {ScanStep} from './ScanHandlers';

export type PickerBodyProps = {
  line: SheetLine;
  sheetNumber: string;
  qtyUnits: number;
  step: ScanStep;
  rackBanner: RackBannerState;
  devCode: string;
  setDevCode: (s: string) => void;
  count: number | null;
  packLine: string | null;
  verbLine: string | null;
  confirmError: string | null;
  alreadyRecorded: boolean;
  itemOk: boolean | null;
  itemBarcode: string | null;
  itemName: string | null;
  fill: number;
  currentLevel: number;
  setFill: (n: number) => void;
  busy: boolean;
  isOut: boolean;
  closeToken: string | null;
  photoSku: {id: string; barcode: string; code: string; name: string; pack: number; imagePath: string | null} | undefined;
  onRackToken: (p: string) => void;
  onCode: (c: string) => void;
  onDevGo: () => void;
  onClearBanner: () => void;
  onCount: (n: number) => void;
  onSameAsSheet: () => void;
  onNext: () => void;
  onProblem: () => void;
  onConfirm: () => void;
};

export const PickerBody: React.FC<PickerBodyProps> = p => {
  const styles = useThemedStyles(makeStyles);
  const tr = useStrings();
  const {isWideLandscape, paneGap} = useLayout();

  const itemCard = (
    <LineItemCard
      line={p.line}
      packLine={p.packLine}
      verbLine={p.step === 1 ? p.verbLine : null}
      photoSku={p.photoSku}
    />
  );

  if (p.step === 1) {
    const rackBlock = (
      <View style={styles.rackCol}>
        <T v="caption" scale="picker" color="secondary" align="center" numberOfLines={2}>
          {p.isOut ? tr('takeFrom') : tr('goToRack')}
        </T>
        <View style={styles.rackCenter}>
          <RackTag code={p.line.rackCode} picker />
        </View>
      </View>
    );
    const step = (
      <RackStep
        line={p.line}
        rackBanner={p.rackBanner}
        devCode={p.devCode}
        setDevCode={p.setDevCode}
        onRackToken={p.onRackToken}
        onCode={p.onCode}
        onDevGo={p.onDevGo}
        onClearBanner={p.onClearBanner}
        onProblem={p.onProblem}
      />
    );
    // Portrait stacks the item card above the rack step; landscape splits
    // the step (finder) from the context column.
    if (isWideLandscape) {
      return (
        <View style={[styles.twoPane, {gap: paneGap}]}>
          {/*
            `30 — Scan rack, landscape` measures the finder column at 390 and the
            context column at 354 of the 744 left after the gutter and the gap
            — a 1.1 : 1 split. The step column holds a 272-tall plate and the
            context column three short cards, so it gets the smaller share.
          */}
          <View style={styles.paneStep}>{step}</View>
          <View style={styles.pane}>
            {rackBlock}
            {itemCard}
          </View>
        </View>
      );
    }
    return (
      <View style={styles.col}>
        {itemCard}
        {step}
      </View>
    );
  }

  if (p.step === 2) {
    const step = (
      <ItemStep
        itemOk={p.itemOk}
        itemBarcode={p.itemBarcode}
        itemName={p.itemName}
        onCode={p.onCode}
        onRackToken={p.onRackToken}
        onProblem={p.onProblem}
      />
    );
    if (isWideLandscape) {
      return (
        <View style={[styles.twoPane, {gap: paneGap}]}>
          <View style={styles.paneStep}>{step}</View>
          <View style={styles.pane}>
            {itemCard}
            <RackSheetCard rackCode={p.line.rackCode} qtyUnits={p.qtyUnits} />
          </View>
        </View>
      );
    }
    return (
      <View style={styles.col}>
        {itemCard}
        <RackSheetCard rackCode={p.line.rackCode} qtyUnits={p.qtyUnits} />
        {step}
      </View>
    );
  }

  const contextCards = (
    <>
      {itemCard}
      {/* Single rack + sheet-says card for the count AND confirm steps.
          `CountStep` used to draw its own copy of this card, so step 2
          showed the rack twice. One source here, for both steps. */}
      <RackSheetCard rackCode={p.line.rackCode} qtyUnits={p.qtyUnits} />
    </>
  );

  const stepContent =
    p.step === 3 ? (
      <CountStep
        line={p.line}
        count={p.count}
        packLine={p.packLine}
        confirmError={p.confirmError}
        onCount={p.onCount}
        onSameAsSheet={p.onSameAsSheet}
        onNext={p.onNext}
        onProblem={p.onProblem}
      />
    ) : (
      <>
        <CloseStep
          rackCode={p.line.rackCode}
          qtyUnits={p.qtyUnits}
          count={p.count}
          itemName={p.itemName}
          closeToken={p.closeToken}
          rackBanner={p.rackBanner}
          onCloseRackToken={p.onRackToken}
          onCode={p.onCode}
          onClearBanner={p.onClearBanner}
          onProblem={p.onProblem}
        />
        <FillStep
          line={p.line}
          fill={p.fill}
          setFill={p.setFill}
          currentLevel={p.currentLevel}
          confirmError={p.confirmError}
          alreadyRecorded={p.alreadyRecorded}
          busy={p.busy}
          isOut={p.isOut}
          count={p.count}
          closeToken={p.closeToken}
          onConfirm={p.onConfirm}
          onProblem={p.onProblem}
        />
      </>
    );

  if (isWideLandscape) {
    return (
      <View style={[styles.twoPane, {gap: paneGap}]}>
        <View style={styles.pane}>{contextCards}</View>
        <View style={styles.pane}>{stepContent}</View>
      </View>
    );
  }
  return (
    <View style={styles.col}>
      {contextCards}
      {stepContent}
    </View>
  );
};

const makeStyles = (_color: Colors) => ({
  col: {gap: space.x3},
  twoPane: {flexDirection: 'row' as const, gap: space.x4, alignItems: 'flex-start' as const},
  pane: {flex: 1, minWidth: 0, gap: space.x3},
  /** The finder column: 1.1 shares, so 390 of the 744 the frame leaves. */
  paneStep: {flex: 1.1, minWidth: 0, gap: space.x3},
  rackCol: {gap: space.x1},
  rackCenter: {alignItems: 'center' as const},
});
