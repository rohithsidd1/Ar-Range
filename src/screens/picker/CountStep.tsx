import React from 'react';
import {Pressable, Text, View} from 'react-native';
import {ScanChrome} from '../../ui/scan/ScanChrome';
import {useStrings} from '../../i18n/useStrings';
import {makePickerType} from '../../ui/picker/type';
import {font, useThemedStyles, type Colors} from '../../theme';
import type {SheetLine} from '../../store/types';
import {ErrorBanner} from './shared';

export type CountStepProps = {
  line: SheetLine;
  count: number | null;
  packLine: string | null;
  confirmError: string | null;
  checkingItem: boolean;
  itemOk: boolean | null;
  pausedForProblem: boolean;
  accent: string;
  onCount: (n: number) => void;
  onSameAsSheet: () => void;
  onToggleChecking: () => void;
  onCloseChecking: () => void;
  onCode: (code: string) => void;
  onRackLabelDuringCheck: () => void;
  onNext: () => void;
  onProblem: () => void;
};

export const CountStep = ({
  line,
  count,
  packLine,
  confirmError,
  checkingItem,
  itemOk,
  pausedForProblem,
  accent,
  onCount,
  onSameAsSheet,
  onToggleChecking,
  onCloseChecking,
  onCode,
  onRackLabelDuringCheck,
  onNext,
  onProblem,
}: CountStepProps) => {
  const styles = useThemedStyles(makeStyles);
  const t = useThemedStyles(makePickerType);
  const tr = useStrings();
  return (
    <View style={styles.stepBody}>
      {confirmError ? <ErrorBanner msg={confirmError} /> : null}
      <Text style={t.label}>{tr('sheetSays')}</Text>
      <Text style={t.huge}>{line.qtyUnits}</Text>
      <Text style={t.label}>{packLine || tr('units')}</Text>
      <Text style={[t.label, styles.mt]}>{tr('youCounted')}</Text>
      <View style={styles.counter}>
        <Pressable
          onPress={() => onCount((count ?? 0) - 10)}
          style={styles.stepBtnWide}>
          <Text style={styles.stepTxt}>−10</Text>
        </Pressable>
        <Pressable
          onPress={() => onCount((count ?? 0) - 1)}
          style={styles.stepBtn}>
          <Text style={styles.stepTxt}>−1</Text>
        </Pressable>
        <Text style={t.huge}>{count == null ? '—' : count}</Text>
        <Pressable
          onPress={() => onCount((count ?? 0) + 1)}
          style={styles.stepBtn}>
          <Text style={styles.stepTxt}>+1</Text>
        </Pressable>
        <Pressable
          onPress={() => onCount((count ?? 0) + 10)}
          style={styles.stepBtnWide}>
          <Text style={styles.stepTxt}>+10</Text>
        </Pressable>
      </View>
      <Pressable onPress={onSameAsSheet} style={t.outlineBtn}>
        <Text style={t.outlineTxt}>{tr('sameAsSheet')} · {line.qtyUnits}</Text>
      </Pressable>
      <Pressable onPress={onToggleChecking} style={t.outlineBtn}>
        <Text style={t.outlineTxt}>{tr('checkItem')}</Text>
      </Pressable>
      {checkingItem ? (
        <ScanChrome
          bare
          title=""
          sub=""
          paused={pausedForProblem}
          hint={tr('scanItem')}
          onClose={onCloseChecking}
          onCode={onCode}
          onRackLabel={onRackLabelDuringCheck}
        />
      ) : null}
      {itemOk === true ? <Text style={styles.okTxt}>{tr('rightItem')}</Text> : null}
      {itemOk === false ? (
        <Text style={styles.wrongTxt}>
          {tr('wrongItemNamed')} {line.skuName}
        </Text>
      ) : null}
      <View style={styles.primaryWrap}>
        {count == null ? (
          <View style={[t.primaryBtn, styles.primaryOff]}>
            <Text style={t.primaryTxt}>{tr('enterCount')}</Text>
          </View>
        ) : count === line.qtyUnits ? (
          <Pressable
            onPress={onNext}
            style={[t.primaryBtn, {backgroundColor: accent}]}>
            <Text style={t.primaryTxt}>{tr('next')}</Text>
          </Pressable>
        ) : (
          <Pressable onPress={onProblem} style={styles.reportBtn}>
            <Text style={styles.reportTxt}>
              {tr('reportProblem')} · {count}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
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
});
