import React from 'react';
import {View} from 'react-native';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {tapLight} from '../../platform/haptics';
import {PrimaryButton, TertiaryButton} from '../../ui/primitives';
import {FillLevelRows} from '../../ui/fillLevels';
import {Icon} from '../../ui/Icon';
import {T} from '../../ui/T';
import type {SheetLine} from '../../store/types';
import {ErrorBanner} from './shared';

export type FillStepProps = {
  line: SheetLine;
  fill: number;
  setFill: (n: number) => void;
  /** Current rack level, tagged `Now`. */
  currentLevel: number;
  confirmError: string | null;
  alreadyRecorded: boolean;
  busy: boolean;
  isOut: boolean;
  count: number | null;
  /** Gate-4 proof: CONFIRM stays disabled until the rack is re-scanned. */
  closeToken: string | null;
  onConfirm: () => void;
  onProblem: () => void;
};

export const FillStep = ({
  line,
  fill,
  setFill,
  currentLevel,
  confirmError,
  alreadyRecorded,
  busy,
  isOut,
  count,
  closeToken,
  onConfirm,
  onProblem,
}: FillStepProps) => {
  const {color} = useTheme();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  const fillWords = [tr('fillEmpty'), tr('fillLow'), tr('fillHalf'), tr('fillHigh'), tr('fillFull')];
  const confirmLabel =
    count == null
      ? tr('confirm')
      : isOut
        ? tr('confirmTakeFmt', {count})
        : tr('confirmPutFmt', {count, rack: line.rackCode});
  return (
    <View style={styles.stepBody}>
      {confirmError ? <ErrorBanner msg={confirmError} /> : null}
      {alreadyRecorded ? (
        <View style={styles.recordedPill}>
          <Icon name="check" size={20} color={color.onInk} />
           <T v="btn" scale="picker" color="inverse" numberOfLines={2}>
            {tr('alreadyRecorded')}
          </T>
        </View>
      ) : null}
       <T v="h3" scale="picker" color="primary" numberOfLines={2}>
        {tr('howFull')}
      </T>
      {/* The rows live in `ui/fillLevels` now — same rows the manager's
          Resolve panel draws, so the two decisions can never drift apart. */}
      <FillLevelRows
        scale="picker"
        fill={fill}
        currentLevel={currentLevel}
        onPick={setFill}
        words={fillWords}
        nowWord={tr('nowWord')}
      />
      <View style={styles.primaryWrap}>
        {closeToken == null ? (
          <T v="caption" scale="picker" color="secondary" align="center" numberOfLines={2}>
            {tr('closeToConfirm')}
          </T>
        ) : null}
        <PrimaryButton
          label={busy ? tr('sending') : confirmLabel}
          icon={busy ? undefined : 'check'}
          onPress={onConfirm}
          disabled={busy || closeToken == null}
          busy={busy}
          picker
        />
      </View>
      <TertiaryButton
        label={tr('reportProblem')}
        icon="flag"
        destructive
        onPress={() => {
          tapLight();
          onProblem();
        }}
      />
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  stepBody: {gap: space.x3, paddingBottom: space.x2},
  recordedPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x2,
    backgroundColor: color.ink,
    borderRadius: 999,
    minHeight: 60,
    paddingHorizontal: space.x4,
  },
  primaryWrap: {marginTop: space.x2},
});
