import React from 'react';
import {Pressable, View} from 'react-native';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {pressFeedback} from '../../platform/press';
import {tapLight} from '../../platform/haptics';
import {Card, PrimaryButton, TertiaryButton} from '../../ui/primitives';
import {Icon} from '../../ui/Icon';
import {T} from '../../ui/T';
import type {SheetLine} from '../../store/types';
import {ErrorBanner} from './shared';
import {PickerFinder} from './RackStep';

export type CountStepProps = {
  line: SheetLine;
  count: number | null;
  packLine: string | null;
  confirmError: string | null;
  checkingItem: boolean;
  itemOk: boolean | null;
  itemName: string | null;
  onCount: (n: number) => void;
  onSameAsSheet: () => void;
  onToggleChecking: () => void;
  onCode: (code: string) => void;
  onRackLabelDuringCheck: () => void;
  onNext: () => void;
  onProblem: () => void;
};

const StepKey: React.FC<{label: string; onPress: () => void}> = ({label, onPress}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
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
      style={s => [styles.key, press.style(s)]}>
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
  itemName,
  onCount,
  onSameAsSheet,
  onToggleChecking,
  onCode,
  onRackLabelDuringCheck,
  onNext,
  onProblem,
}: CountStepProps) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tr = useStrings();
  const matches = count != null && count === line.qtyUnits;
  const differs = count != null && count !== line.qtyUnits;
  const delta = count == null ? 0 : line.qtyUnits - count;
  return (
    <View style={styles.stepBody}>
      {confirmError ? <ErrorBanner msg={confirmError} /> : null}
      {/* No rack card here: `PickerBody` already draws the single
          rack + sheet-says card above this step. A second copy here
          showed the rack twice. */}
      <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
        {packLine || tr('units')}
      </T>
      <T v="label" scale="picker" color="primary" numberOfLines={2}>
        {tr('youCounted')}
      </T>
      <Card scale="picker" gapless>
        <View style={styles.countBox}>
          <T v="hero" scale="picker" numeric align="center" numberOfLines={1}>
            {count == null ? '—' : String(count)}
          </T>
          {count == null ? (
            <T v="caption" scale="picker" color="secondary" align="center" numberOfLines={2}>
              {tr('tapToCount')}
            </T>
          ) : (
            <View style={styles.verdictRow}>
              <Icon
                name={matches ? 'check' : 'alert-triangle'}
                size={20}
                color={matches ? color.statusText.green : color.statusText.red}
              />
              <T
                v="bodyStrong"
                scale="picker"
                color={matches ? 'ok' : 'bad'}
                align="center"
                 numberOfLines={2}>
                {matches
                  ? tr('matchesSheet')
                  : delta > 0
                    ? tr('shortFmt', {n: delta})
                    : tr('extraFmt', {n: -delta})}
              </T>
            </View>
          )}
        </View>
      </Card>
      <View style={styles.keys}>
        <StepKey label="−10" onPress={() => onCount((count ?? 0) - 10)} />
        <StepKey label="−1" onPress={() => onCount((count ?? 0) - 1)} />
        <StepKey label="+1" onPress={() => onCount((count ?? 0) + 1)} />
        <StepKey label="+10" onPress={() => onCount((count ?? 0) + 10)} />
      </View>
      <PrimaryButton
        label={`${tr('sameAsSheet')} (${line.qtyUnits})`}
        onPress={onSameAsSheet}
        variant="outline"
        picker
      />
      {itemOk == null && !checkingItem ? (
        <TertiaryButton
          label={tr('checkItem')}
          icon="scan-line"
          onPress={() => {
            tapLight();
            onToggleChecking();
          }}
        />
      ) : null}
      {checkingItem ? (
        <PickerFinder
          hint={tr('scanItem')}
          paused={false}
          pausedLabel={tr('pausedWord')}
          onRackToken={onRackLabelDuringCheck}
          onCode={onCode}
        />
      ) : null}
      {itemOk === true ? (
        <Card scale="picker" gapless onPress={onToggleChecking}>
          <View style={styles.resultRow}>
            <View style={[styles.resultDisc, {backgroundColor: color.tint.green}]}>
              <Icon name="check" size={20} color={color.statusText.green} />
            </View>
            <T v="h3" scale="picker" numberOfLines={2}>
              {tr('rightItem')}
            </T>
          </View>
        </Card>
      ) : null}
      {itemOk === false ? (
        <Card scale="picker" gapless onPress={onToggleChecking}>
          <View style={styles.resultRow}>
            <View style={[styles.resultDisc, {backgroundColor: color.tint.red}]}>
              <Icon name="alert-triangle" size={20} color={color.statusText.red} />
            </View>
            <View style={styles.resultMid}>
              <T v="h3" scale="picker" numberOfLines={2}>
                {tr('wrongItem')}
              </T>
              {itemName ? (
                <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                  {itemName}
                </T>
              ) : null}
            </View>
          </View>
        </Card>
      ) : null}
      <View style={styles.primaryWrap}>
        {count == null ? (
          <PrimaryButton label={tr('confirmCount')} onPress={() => {}} disabled picker />
        ) : matches ? (
          <PrimaryButton
            label={tr('checkFill')}
            onPress={() => {
              tapLight();
              onNext();
            }}
            picker
          />
        ) : differs ? (
          <PrimaryButton
            label={tr('reportProblem')}
            icon="flag"
            onPress={() => {
              tapLight();
              onProblem();
            }}
            picker
          />
        ) : null}
      </View>
      {!differs ? (
        <TertiaryButton
          label={tr('reportProblem')}
          icon="flag"
          destructive
          onPress={() => {
            tapLight();
            onProblem();
          }}
        />
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  stepBody: {gap: space.x3, paddingBottom: space.x2},
  countBox: {alignItems: 'center' as const, gap: space.x2, paddingVertical: space.x2},
  verdictRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
  keys: {flexDirection: 'row' as const, gap: space.x2},
  key: {
    flex: 1,
    minWidth: 0,
    minHeight: 60,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 999,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: color.paper,
  },
  resultRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  resultDisc: {width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, justifyContent: 'center' as const},
  resultMid: {flex: 1, minWidth: 0, gap: 2},
  primaryWrap: {marginTop: space.x2},
});
