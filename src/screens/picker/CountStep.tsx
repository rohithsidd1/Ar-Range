import React from 'react';
import {Pressable, View} from 'react-native';
import {ScanChrome} from '../../ui/scan/ScanChrome';
import {PrimaryButton} from '../../ui/primitives';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {pressFeedback} from '../../platform/press';
import {tapLight} from '../../platform/haptics';
import {T} from '../../ui/T';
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
  onCount: (n: number) => void;
  onSameAsSheet: () => void;
  onToggleChecking: () => void;
  onCloseChecking: () => void;
  onCode: (code: string) => void;
  onRackLabelDuringCheck: () => void;
  onNext: () => void;
  onProblem: () => void;
};

const StepKey: React.FC<{label: string; wide?: boolean; onPress: () => void}> = ({
  label,
  wide,
  onPress,
}) => {
  const {color} = useTheme();
  const press = pressFeedback('pill', color.divider);
  return (
    <Pressable
      onPress={() => {
        tapLight();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      android_ripple={press.android_ripple}
      style={s => [
        wide ? {minWidth: 72} : {minWidth: 56},
        {minHeight: 60, justifyContent: 'center' as const},
        press.style(s),
      ]}>
      <T v="h2" scale="picker" align="center" numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
};

export const CountStep = ({
  line,
  count,
  packLine,
  confirmError,
  checkingItem,
  itemOk,
  pausedForProblem,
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
  const tr = useStrings();
  const matches = count != null && count === line.qtyUnits;
  const differs = count != null && count !== line.qtyUnits;
  return (
    <View style={styles.stepBody}>
      {confirmError ? <ErrorBanner msg={confirmError} /> : null}
      <T v="label" scale="picker" color="secondary" numberOfLines={1}>
        {tr('sheetSays')}
      </T>
      <T v="hero" scale="picker" numeric numberOfLines={1}>
        {String(line.qtyUnits)}
      </T>
      <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
        {packLine || tr('units')}
      </T>
      <T v="label" scale="picker" color="secondary" numberOfLines={1}>
        {tr('youCounted')}
      </T>
      <View style={styles.counter}>
        <StepKey label="−10" wide onPress={() => onCount((count ?? 0) - 10)} />
        <StepKey label="−1" onPress={() => onCount((count ?? 0) - 1)} />
        <T v="hero" scale="picker" numeric align="center" numberOfLines={1}>
          {count == null ? '—' : String(count)}
        </T>
        <StepKey label="+1" onPress={() => onCount((count ?? 0) + 1)} />
        <StepKey label="+10" wide onPress={() => onCount((count ?? 0) + 10)} />
      </View>
      <PrimaryButton
        label={`${tr('sameAsSheet')} · ${line.qtyUnits}`}
        onPress={() => {
          onSameAsSheet();
        }}
        variant="outline"
        picker
      />
      <PrimaryButton
        label={tr('checkItem')}
        onPress={() => {
          tapLight();
          onToggleChecking();
        }}
        variant="outline"
        picker
      />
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
      {itemOk === true ? (
        <T v="h3" scale="picker" color="ok" numberOfLines={2}>
          {tr('rightItem')}
        </T>
      ) : null}
      {itemOk === false ? (
        <T v="h3" scale="picker" color="bad" numberOfLines={2}>
          {`${tr('wrongItemNamed')} ${line.skuName}`}
        </T>
      ) : null}
      <View style={styles.primaryWrap}>
        {count == null ? (
          <PrimaryButton label={tr('enterCount')} onPress={() => {}} disabled picker />
        ) : matches ? (
          <PrimaryButton
            label={tr('next')}
            onPress={() => {
              tapLight();
              onNext();
            }}
            picker
          />
        ) : differs ? (
          <PrimaryButton
            label={`${tr('reportProblem')} · ${count}`}
            onPress={() => {
              tapLight();
              onProblem();
            }}
            variant="destructive"
            picker
          />
        ) : null}
      </View>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  stepBody: {flex: 1, paddingHorizontal: space.x5, paddingTop: space.x2, gap: space.x3},
  counter: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    borderWidth: 1,
    borderColor: color.divider,
    minHeight: 88,
    paddingHorizontal: space.x1,
  },
  primaryWrap: {marginTop: 'auto' as const, paddingBottom: space.x5},
});
