import React, {useState} from 'react';
import {Pressable, View} from 'react-native';

import {pressedStyle, rippleFor} from '../../platform';
import {useAppData} from '../../store/AppStore';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {
  buttonMetrics,
  layout,
  radius,
  slots,
  space,
  type TextTone,
} from '../../theme/tokens';
import {Icon} from '../../ui/Icon';
import {Banner, Field, PhotoFrame, PrimaryButton, RackTag} from '../../ui/primitives';
import {T} from '../../ui/T';
import {useStrings} from '../../i18n/useStrings';

export type AdjustTarget = {
  rackId: string;
  skuId: string;
  rackCode: string;
  name: string;
  barcode: string;
  onHand: number;
  reserved: number;
};

/**
 * The four keys `28 — Adjust stock` draws under the count. The frame's
 * negatives use a true minus sign (U+2212), not a hyphen, so the two read as
 * the same mark the confirm button carries.
 */
const STEPS = [-10, -1, 1, 10] as const;
const keyLabel = (step: number) => `${step > 0 ? '+' : '−'}${Math.abs(step)}`;

/**
 * THE ADJUST PANEL — `28 — Adjust stock`, opened over the rack detail.
 *
 * The new count cannot go below what the line has already promised: an
 * adjustment under the reserved figure would silently un-promise stock that
 * an outward sheet is holding. `min` is therefore the reserved count, and the
 * store's `adjustStock` is the second line of defence, not the first.
 */
export const AdjustPanel = ({
  target,
  onDone,
}: {
  target: AdjustTarget;
  onDone: () => void;
}) => {
  const t = useStrings();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [qty, setQty] = useState(target.onHand);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const delta = qty - target.onHand;
  const reasonOk = reason.trim().length >= 3;
  const changed = delta !== 0;

  const save = async () => {
    if (busy || !changed || !reasonOk) return;
    setBusy(true);
    const err = await app.adjustStock({
      rack: target.rackId,
      sku: target.skuId,
      newQty: qty,
      reason: reason.trim(),
    });
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
     app.say(t('racksAdjustedToFmt', {n: qty.toLocaleString('en-IN')}));
    onDone();
  };

  return (
    <View style={styles.stack}>
      {/* 1 — the line being counted */}
      <View style={styles.card}>
        <View style={styles.lineRow}>
          <PhotoFrame size={48} icon="package" />
          <View style={styles.lineText}>
            <T v="h3" numberOfLines={2}>
              {target.name}
            </T>
            <T v="caption" color="secondary" numberOfLines={1}>
              {target.barcode}
            </T>
          </View>
          <RackTag code={target.rackCode} />
        </View>
      </View>

      {/* 2 — where it stands, and what it owes */}
      <View style={styles.card}>
        <StatPair
           left={{label: t('racksOnHand'), value: target.onHand}}
           right={{label: t('racksReservedLabel'), value: target.reserved, tone: 'warn'}}
        />
      </View>

      {/* 3 — the new count, and the keys that move it */}
      <View style={styles.card}>
         <T v="caption" color="secondary" numberOfLines={2}>
           {t('racksNewCount')}
        </T>
        <View style={styles.readout}>
          <T
            v="display"
            color={changed ? 'warn' : 'primary'}
            numeric
            align="center"
             numberOfLines={2}>
            {qty.toLocaleString('en-IN')}
          </T>
           <T v="caption" color={changed ? 'warn' : 'secondary'} numberOfLines={2}>
             {t('units')}
          </T>
        </View>
        <View style={styles.keys}>
          {STEPS.map(step => (
            <StepKey
              key={step}
              label={keyLabel(step)}
              disabled={qty + step < target.reserved}
              onPress={() => setQty(Math.max(target.reserved, qty + step))}
            />
          ))}
        </View>
      </View>

      {/* 4 — why */}
      <Field
         label={t('racksReason')}
        value={reason}
        onChange={t => {
          setReason(t);
          setError('');
        }}
         placeholder={t('racksReasonPlaceholder')}
         helper={reasonOk ? undefined : t('racksRequired')}
      />

      {/* 5 — what the write will do, said before it is done */}
      <View style={styles.card}>
        <View style={[styles.iconDisc, {backgroundColor: color.tint.amber}]}>
          <Icon name="pencil" size={20} color={color.statusText.amber} />
        </View>
        <View style={styles.consequence}>
           <T v="h3" numberOfLines={2}>
             {t('racksAdjustConsequenceFmt', {from: target.onHand.toLocaleString('en-IN'), to: qty.toLocaleString('en-IN')})}
          </T>
           <T v="caption" color="secondary" numberOfLines={2}>
             {t('racksAdjustAvailableFmt', {n: Math.max(0, qty - target.reserved).toLocaleString('en-IN')})}
          </T>
        </View>
      </View>

      {error ? <Banner tone="bad" text={error} /> : null}
      <PrimaryButton
         label={t('racksConfirmAdjustFmt', {delta: `${delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString('en-IN')}`})}
        onPress={() => void save()}
        busy={busy}
        disabled={!changed || !reasonOk}
      />
    </View>
  );
};

/** The two fixed-height columns of a summary card. */
const StatPair = ({
  left,
  right,
}: {
  left: {label: string; value: number; tone?: TextTone};
  right: {label: string; value: number; tone?: TextTone};
}) => {
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const col = (c: typeof left) => (
    <View style={styles.statCol}>
       <T v="caption" color="secondary" numberOfLines={2}>
        {c.label}
      </T>
      <View style={styles.statValue}>
         <T v="amount" color={c.tone ?? 'primary'} numeric numberOfLines={2}>
          {c.value.toLocaleString('en-IN')}
        </T>
         <T v="caption" color={c.tone ?? 'secondary'} numberOfLines={2}>
           {t('units')}
        </T>
      </View>
    </View>
  );
  return (
    <View style={styles.statRow}>
      {col(left)}
      {col(right)}
    </View>
  );
};

/** One 48-high bordered pill under the count: -10, -1, +1, +10. */
const StepKey = ({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled}}
      android_ripple={rippleFor('pill', color.divider)}
      style={state => [
        styles.key,
        disabled && styles.keyDisabled,
        pressedStyle('pill')(state),
      ]}>
       <T v="h3" color={disabled ? 'secondary' : 'primary'} align="center" numberOfLines={2}>
        {label}
      </T>
    </Pressable>
  );
};

const makeStyles = (color: Colors) => ({
  /** The frame's body column: one gap, 10, between the cards. */
  stack: {gap: layout.cardGap},
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    padding: layout.cardPadding,
    gap: space.x3,
  },
  lineRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    minWidth: 0,
  },
  lineText: {flex: 1, minWidth: 0},
  statRow: {flexDirection: 'row' as const, gap: space.x3},
  statCol: {flex: 1, gap: space.x1, minWidth: 0},
  statValue: {
    minHeight: slots.summaryValue,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: 6,
  },
  readout: {
    minHeight: slots.statValue,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    justifyContent: 'center' as const,
    gap: 6,
  },
  keys: {flexDirection: 'row' as const, gap: space.x3},
  key: {
    flex: 1,
    minWidth: 0,
    height: buttonMetrics.secondaryHeight,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  keyDisabled: {backgroundColor: color.sunken},
  iconDisc: {
    width: slots.bannerIcon,
    height: slots.bannerIcon,
    borderRadius: slots.bannerIcon / 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  consequence: {flex: 1, minWidth: 0},
});
