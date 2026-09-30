import React from 'react';
import {Pressable, Text, TextInput, View} from 'react-native';

import type {CountMode} from '../../store/persist';
import type {Sku} from '../../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../../theme';
import {vibrateLight} from '../../utils/haptics';

export const Stepper: React.FC<{
  value: number;
  min: number;
  max?: number;
  onChange: (n: number) => void;
  warn?: boolean;
  placeholder?: string;
}> = ({value, min, max, onChange, warn, placeholder}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const bump = (delta: number) => {
    const next = value + delta;
    if (max != null && next > max) {
      return;
    }
    onChange(Math.max(min, next));
    vibrateLight();
  };
  return (
    <View style={[styles.stepper, warn && styles.stepperWarn]}>
      <Pressable onPress={() => bump(-1)} style={styles.stepBtn} hitSlop={4}>
        <Text style={styles.stepTxt}>−</Text>
      </Pressable>
      <TextInput
        value={value ? String(value) : ''}
        onChangeText={t => {
          const n = parseInt(t.replace(/[^0-9]/g, ''), 10);
          const parsed = Number.isFinite(n) ? n : 0;
          onChange(max != null ? Math.min(max, parsed) : parsed);
        }}
        keyboardType="number-pad"
        placeholder={placeholder || '0'}
        placeholderTextColor={color.n600}
        style={styles.qtyInput}
      />
      <Pressable onPress={() => bump(1)} style={styles.stepBtn} hitSlop={4}>
        <Text style={styles.stepTxt}>+</Text>
      </Pressable>
    </View>
  );
};

export const QtyEditor: React.FC<{
  mode: CountMode;
  onMode: (mode: CountMode) => void;
  sku: Sku;
  qty: number;
  onQty: (n: number) => void;
  pack: number;
  onPack: (n: number) => void;
  boxes: number;
  onBoxes: (n: number) => void;
  max?: number;
}> = ({mode, onMode, sku, qty, onQty, pack, onPack, boxes, onBoxes, max}) => {
  const styles = useThemedStyles(makeStyles);
  const isBox = mode === 'box';
  const total = isBox ? boxes * pack : qty;
  const boxCap = max != null && pack >= 1 ? Math.floor(max / pack) : null;
  const clamped = max != null && total >= max && max > 0;
  const left = max != null ? max - total : 0;

  const unitMath =
    max == null ? (
      <Text style={styles.math}>
        {qty} {qty === 1 ? 'unit' : 'units'}
      </Text>
    ) : clamped ? (
      <Text style={[styles.math, styles.mathClamped]}>
        Only {max} available
      </Text>
    ) : (
      <Text style={styles.math}>
        {qty} {qty === 1 ? 'unit' : 'units'}
        <Text style={styles.mathLeft}> · {left} left after this</Text>
      </Text>
    );

  const boxMath =
    max == null ? (
      <Text style={[styles.math, pack < 1 && styles.mathWait]}>
        {pack >= 1
          ? `${boxes} ${boxes === 1 ? 'box' : 'boxes'} × ${pack} = ${total} units`
          : 'Type how many units are inside one box.'}
      </Text>
    ) : pack < 1 ? (
      <Text style={[styles.math, styles.mathWait]}>
        Type how many units are inside one box.
      </Text>
    ) : clamped ? (
      <Text style={[styles.math, styles.mathClamped]}>
        Only {max} available
      </Text>
    ) : (
      <Text style={styles.math}>
        {boxes} {boxes === 1 ? 'box' : 'boxes'} × {pack} = {total} units
        <Text style={styles.mathLeft}> · {left} left after this</Text>
      </Text>
    );

  return (
    <>
      <Text style={styles.fieldLabel}>Counting</Text>
      <View style={styles.countToggle}>
        <Pressable
          onPress={() => onMode('unit')}
          style={[styles.countBtn, !isBox && styles.countBtnOn]}>
          <Text style={[styles.countBtnTxt, !isBox && styles.countBtnTxtOn]}>
            UNITS
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onMode('box')}
          style={[styles.countBtn, isBox && styles.countBtnOn]}>
          <Text style={[styles.countBtnTxt, isBox && styles.countBtnTxtOn]}>
            BOXES
          </Text>
        </Pressable>
      </View>
      {isBox ? (
        <>
          <Text style={styles.fieldLabel}>How many boxes?</Text>
          <Stepper
            value={boxes}
            min={1}
            max={boxCap ?? undefined}
            onChange={onBoxes}
          />
          <Text style={[styles.fieldLabel, styles.required]}>
            Units in each box — required
          </Text>
          <Stepper
            value={pack}
            min={0}
            warn={pack < 1}
            placeholder={`e.g. ${sku.pack}`}
            onChange={onPack}
          />
          {boxMath}
        </>
      ) : (
        <>
          <Text style={styles.fieldLabel}>How many units?</Text>
          <Stepper value={qty} min={1} max={max} onChange={onQty} />
          {unitMath}
        </>
      )}
    </>
  );
};

const makeStyles = (color: Colors) => ({
  fieldLabel: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.99,
    textTransform: 'uppercase' as const,
    color: color.n700,
    marginBottom: 4,
    marginTop: 14,
    paddingHorizontal: 18,
  },
  required: {color: color.accent700},
  countToggle: {
    flexDirection: 'row' as const,
    borderWidth: 1,
    borderColor: color.ink,
    height: 52,
    marginHorizontal: 18,
  },
  countBtn: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: color.paper,
  },
  countBtnOn: {backgroundColor: color.ink},
  countBtnTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.4,
    color: color.ink,
  },
  countBtnTxtOn: {color: color.onInk},
  stepper: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    height: 56,
    marginHorizontal: 18,
  },
  stepperWarn: {borderColor: color.accent},
  stepBtn: {
    width: 56,
    height: 56,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stepTxt: {fontFamily: font.extraBold, fontSize: 24, color: color.ink},
  qtyInput: {
    flex: 1,
    textAlign: 'center' as const,
    fontFamily: font.extraBold,
    fontSize: 20,
    color: color.ink,
    padding: 0,
  },
  math: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.ink,
    marginTop: 10,
    paddingHorizontal: 18,
    fontVariant: ['tabular-nums' as const],
  },
  mathWait: {color: color.accent700, fontFamily: font.regular},
  mathLeft: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  mathClamped: {color: color.accent700},
});
