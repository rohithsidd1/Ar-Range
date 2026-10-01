import React from 'react';
import {Pressable, Text, View} from 'react-native';
import {makePickerType} from '../../ui/picker/type';
import {useStrings} from '../../i18n/useStrings';
import {font, useTheme, useThemedStyles, type Colors} from '../../theme';
import {vibrateLight} from '../../utils/haptics';
import type {SheetLine} from '../../store/types';
import {ErrorBanner, FILL_LABELS, FILL_PCT} from './shared';

export type FillStepProps = {
  line: SheetLine;
  fill: number;
  setFill: (n: number) => void;
  confirmError: string | null;
  busy: boolean;
  isOut: boolean;
  accent: string;
  count: number | null;
  onConfirm: () => void;
};

export const FillStep = ({
  line,
  fill,
  setFill,
  confirmError,
  busy,
  isOut: _isOut,
  accent,
  count,
  onConfirm,
}: FillStepProps) => {
  const {color} = useTheme();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  const t = useThemedStyles(makePickerType);
  const fillWords = [tr('fillEmpty'), tr('fillLow'), tr('fillHalf'), tr('fillHigh'), tr('fillFull')];
  return (
    <View style={styles.stepBody}>
      {confirmError ? <ErrorBanner msg={confirmError} /> : null}
      <Text style={t.label}>{tr('howFull')}</Text>
      <View style={styles.fills}>
        {FILL_LABELS.map((label, level) => {
          const on = fill === level;
          return (
            <Pressable
              key={label}
              onPress={() => {
                setFill(level);
                vibrateLight();
              }}
              style={[styles.fillBlock, on && styles.fillOn]}>
              <View
                style={[
                  styles.fillRect,
                  {
                    height: `${FILL_PCT[level]}%`,
                    backgroundColor: on ? color.ink : color.n400,
                  },
                ]}
              />
              <Text style={styles.fillLabel}>{fillWords[level]}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.primaryWrap}>
        <Pressable
          onPress={onConfirm}
          disabled={busy}
          style={[
            t.primaryBtn,
            styles.confirmBtn,
            {backgroundColor: busy ? color.n400 : accent},
          ]}>
          <Text style={t.primaryTxt} numberOfLines={1}>
            {busy ? tr('sending') : `${tr('confirm')} ${count} → ${line.rackCode}`}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  stepBody: {flex: 1, paddingHorizontal: 18, paddingTop: 8, gap: 10},
  primaryWrap: {marginTop: 'auto' as const, paddingBottom: 18},
  fills: {flexDirection: 'row' as const, gap: 8, marginTop: 12},
  fillBlock: {
    flex: 1,
    height: 88,
    borderWidth: 1,
    borderColor: color.divider,
    justifyContent: 'flex-end' as const,
    alignItems: 'stretch' as const,
  },
  fillOn: {borderWidth: 2, borderColor: color.ink},
  fillRect: {width: '100%' as const},
  fillLabel: {
    fontFamily: font.regular,
    fontSize: 14,
    color: color.ink,
    textAlign: 'center' as const,
    paddingVertical: 4,
  },
  confirmBtn: {minHeight: 72},
});
