import React from 'react';
import {View} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {radius, space} from '../../theme/tokens';
import {Icon} from '../../ui/Icon';
import {T} from '../../ui/T';
import {
  BottomSheet,
  Card,
  PrimaryButton,
  SecondaryButton,
  Segmented,
  Stack,
  Stepper,
  TertiaryButton,
} from '../../ui/primitives';
import {useStrings} from '../../i18n/useStrings';

/**
 * Mixed-parcel controls for Stock In.
 *
 * Three pieces, one file: the Single/Mixed toggle, the open-parcel progress
 * card, and the outer-box opener sheet. The toggle is locked while a parcel
 * is open or the line editor owns the screen, so the mode can never change
 * mid-count — the property the 100% count guarantee rests on.
 */
export const ModeToggle = ({
  value,
  locked,
  onChange,
  direction = 'in',
}: {
  value: 'single' | 'mixed' | 'standard' | 'counter';
  locked: boolean;
  onChange: (m: 'single' | 'mixed' | 'standard' | 'counter') => void;
  direction?: 'in' | 'out';
}) => {
  const t = useStrings();
  const options = direction === 'in'
    ? [
        {label: t('stockModeSingle'), value: 'single'},
        {label: t('stockModeMixed'), value: 'mixed'},
      ]
    : [
        {label: t('stockModeStandard'), value: 'standard'},
        {label: t('stockCounterMode'), value: 'counter'},
      ];
  return (
    <View style={{opacity: locked ? 0.5 : 1}}>
      <Segmented
        variant="pills"
        options={options}
        value={value}
        onChange={v => {
          if (!locked) onChange(v as 'single' | 'mixed' | 'standard' | 'counter');
        }}
      />
    </View>
  );
};

export const ParcelProgress = ({
  id,
  scanned,
  expected,
  sealBusy,
  onSeal,
  onCancel,
}: {
  id: string;
  scanned: number;
  expected: number;
  sealBusy: boolean;
  onSeal: () => void;
  onCancel: () => void;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const pct = expected > 0 ? Math.min(1, scanned / expected) : 0;
  const ready = scanned === expected && expected > 0;
  return (
    <Card>
      <Stack gap="x2">
        <View style={styles.topRow}>
          <View style={[styles.disc, {backgroundColor: color.tint.amber}]}>
            <Icon name="package" size={20} color={color.statusText.amber} />
          </View>
          <View style={styles.topText}>
            <T v="h2" numberOfLines={1}>
              {t('parcelProgressFmt', {id, s: scanned, e: expected})}
            </T>
            <T v="caption" color="secondary" numberOfLines={1}>
              {ready
                ? t('parcelSeal')
                : t('parcelRemainingFmt', {n: Math.max(0, expected - scanned)})}
            </T>
          </View>
        </View>
        <View style={styles.bar}>
          <View style={[styles.fill, {width: `${Math.round(pct * 100)}%`, backgroundColor: ready ? color.statusText.green : color.statusText.amber}]} />
        </View>
        <View style={styles.btnRow}>
          <View style={styles.btnCell}>
            <PrimaryButton
              label={t('parcelSeal')}
              onPress={onSeal}
              busy={sealBusy}
              disabled={!ready}
            />
          </View>
          <View style={styles.btnCell}>
            <TertiaryButton label={t('parcelCancel')} onPress={onCancel} destructive />
          </View>
        </View>
      </Stack>
    </Card>
  );
};

export const ParcelOpener = ({
  outerCode,
  expected,
  onExpected,
  onStart,
  onClose,
}: {
  outerCode: string;
  expected: number;
  onExpected: (n: number) => void;
  onStart: () => void;
  onClose: () => void;
}) => {
  const t = useStrings();
  return (
    <BottomSheet title={t('parcelOpenTitle')} onClose={onClose}>
      <Stack gap="x4">
        <T v="body" color="secondary" numberOfLines={2}>
          {t('parcelOuterFmt', {code: outerCode})}
        </T>
        <View style={{gap: space.x2}}>
          <T v="caption" color="secondary">
            {t('parcelExpected')}
          </T>
          <Stepper editable value={expected} onChange={onExpected} min={1} max={500} unit="" />
        </View>
        <PrimaryButton label={t('parcelStartFmt', {n: expected})} onPress={onStart} />
        <SecondaryButton label={t('stockDiscard')} onPress={onClose} />
      </Stack>
    </BottomSheet>
  );
};

const makeStyles = (color: Colors) =>
  ({
    topRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
    topText: {flex: 1, minWidth: 0},
    disc: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    bar: {
      height: 8,
      borderRadius: radius.pill,
      backgroundColor: color.divider,
      overflow: 'hidden' as const,
    },
    fill: {height: 8, borderRadius: radius.pill},
    btnRow: {flexDirection: 'row' as const, gap: space.x2},
    btnCell: {flex: 1, minWidth: 0},
  }) as const;
