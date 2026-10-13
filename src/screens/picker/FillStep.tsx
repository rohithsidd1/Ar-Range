import React from 'react';
import {Pressable, View} from 'react-native';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {pressFeedback} from '../../platform/press';
import {tapLight} from '../../platform/haptics';
import {PrimaryButton, TertiaryButton} from '../../ui/primitives';
import {Icon} from '../../ui/Icon';
import {T} from '../../ui/T';
import type {SheetLine} from '../../store/types';
import {ErrorBanner, FILL_LABELS} from './shared';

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

const levelColor = (color: Colors, level: number): string =>
  level === 0
    ? color.n400
    : level === 1
      ? color.statusIcon.amber
      : level === 4
        ? color.statusText.red
        : color.statusText.green;

const Segments: React.FC<{level: number; color: string; track: string}> = ({level, color, track}) => {
  const filled = [0, 1, 3, 4, 5][level] ?? 0;
  return (
    <View style={segStyles.row}>
      {[0, 1, 2, 3, 4].map(i => (
        <View
          key={i}
          style={[
            segStyles.seg,
            {backgroundColor: i < filled ? color : track},
          ]}
        />
      ))}
    </View>
  );
};

const segStyles = {
  row: {flexDirection: 'row' as const, gap: 3},
  seg: {width: 12, height: 12, borderRadius: 3},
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
  const press = pressFeedback('pill', color.divider);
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
      <View style={styles.rows}>
        {FILL_LABELS.map((_label, level) => {
          const on = fill === level;
          const seg = levelColor(color, level);
          return (
            <Pressable
              key={level}
              onPress={() => {
                setFill(level);
                tapLight();
              }}
              accessibilityRole="button"
              accessibilityLabel={fillWords[level]}
              accessibilityState={{selected: on}}
              android_ripple={press.android_ripple}
              style={s => [
                styles.row,
                on && {backgroundColor: color.ink, borderColor: color.ink},
                press.style(s),
              ]}>
              <Segments level={level} color={on ? color.onInk : seg} track={on ? color.n700 : color.n200} />
              <T
                v="h3"
                scale="picker"
                color={on ? 'inverse' : 'primary'}
                 numberOfLines={2}
                style={styles.word}>
                {fillWords[level]}
              </T>
              {level === currentLevel && !on ? (
                <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                  {tr('nowWord')}
                </T>
              ) : null}
              {on ? <Icon name="check" size={20} color={color.onInk} /> : null}
            </Pressable>
          );
        })}
      </View>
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
  rows: {gap: space.x2},
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 999,
    backgroundColor: color.paper,
    minHeight: 64,
    paddingHorizontal: space.x4,
    paddingVertical: space.x2,
  },
  word: {flex: 1},
  primaryWrap: {marginTop: space.x2},
});
