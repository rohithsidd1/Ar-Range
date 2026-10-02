import React from 'react';
import {Pressable, View} from 'react-native';
import {PrimaryButton} from '../../ui/primitives';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {pressFeedback} from '../../platform/press';
import {tapLight} from '../../platform/haptics';
import {T} from '../../ui/T';
import type {SheetLine} from '../../store/types';
import {ErrorBanner, FILL_PCT} from './shared';

export type FillStepProps = {
  line: SheetLine;
  fill: number;
  setFill: (n: number) => void;
  confirmError: string | null;
  busy: boolean;
  isOut: boolean;
  count: number | null;
  onConfirm: () => void;
};

export const FillStep = ({
  line,
  fill,
  setFill,
  confirmError,
  busy,
  isOut,
  count,
  onConfirm,
}: FillStepProps) => {
  const {color} = useTheme();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  const press = pressFeedback('card', color.divider);
  const fillWords = [tr('fillEmpty'), tr('fillLow'), tr('fillHalf'), tr('fillHigh'), tr('fillFull')];
  const effect =
    count == null
      ? ''
      : isOut
        ? tr('confirmTake').replace('{count}', String(count)).replace('{rack}', line.rackCode)
        : tr('confirmShelve').replace('{count}', String(count)).replace('{rack}', line.rackCode);
  return (
    <View style={styles.stepBody}>
      {confirmError ? <ErrorBanner msg={confirmError} /> : null}
      <T v="label" scale="picker" color="secondary" numberOfLines={2}>
        {tr('howFull')}
      </T>
      <View style={styles.fills}>
        {fillWords.map((word, level) => {
          const on = fill === level;
          return (
            <Pressable
              key={word}
              onPress={() => {
                setFill(level);
                tapLight();
              }}
              accessibilityRole="button"
              accessibilityLabel={word}
              accessibilityState={{selected: on}}
              android_ripple={press.android_ripple}
              style={s => [styles.fillBlock, on && styles.fillOn, press.style(s)]}>
              <View
                style={[
                  styles.fillRect,
                  {
                    height: `${FILL_PCT[level]}%`,
                    backgroundColor: on ? color.ink : color.n400,
                  },
                ]}
              />
              <T v="caption" scale="picker" align="center" numberOfLines={2}>
                {word}
              </T>
            </Pressable>
          );
        })}
      </View>
      {effect ? (
        <T v="body" scale="picker" align="center" numberOfLines={2}>
          {effect}
        </T>
      ) : null}
      <View style={styles.primaryWrap}>
        <PrimaryButton
          label={busy ? tr('sending') : `${tr('confirm')} · ${effect}`}
          onPress={onConfirm}
          disabled={busy}
          busy={busy}
          picker
        />
      </View>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  stepBody: {flex: 1, paddingHorizontal: space.x5, paddingTop: space.x2, gap: space.x3},
  primaryWrap: {marginTop: 'auto' as const, paddingBottom: space.x5},
  fills: {flexDirection: 'row' as const, gap: space.x2, marginTop: space.x3},
  fillBlock: {
    flex: 1,
    minWidth: 0,
    height: 88,
    borderWidth: 1,
    borderColor: color.divider,
    justifyContent: 'flex-end' as const,
    alignItems: 'stretch' as const,
  },
  fillOn: {borderWidth: 2, borderColor: color.ink},
  fillRect: {width: '100%' as const},
});
