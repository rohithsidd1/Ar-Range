import React from 'react';
import {View} from 'react-native';

import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon, type IconName} from '../../ui/Icon';
import {Card, Pill, PrimaryButton, Stack} from '../../ui/primitives';
import {T} from '../../ui/T';
import {useStrings} from '../../i18n/useStrings';

/**
 * The two inline cards the `20 — *` and `21 — *` frames draw under the finder
 * when a scan could not be turned into a line. They are cards, not sheets:
 * `20 — New barcode, FM` and `21 — Never received` draw them inline with the
 * finder paused above and nothing behind them, so a sheet would cover the
 * very state the user has to read.
 */

/** A code the catalog does not have. `20 — New barcode, FM` / `, manager`. */
export const UnknownCodeCard = ({
  code,
  icon,
  title,
  iconColor,
  actionLabel,
  onAction,
  onScanAgain,
}: {
  code: string;
  icon: IconName;
  title: string;
  iconColor: 'bad' | 'warn';
  actionLabel: string | null;
  onAction?: () => void;
  onScanAgain: () => void;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  return (
    <Card>
      <Stack gap="x3" style={styles.centered}>
        <View style={[styles.disc, {borderColor: color.divider}]}>
          <Icon
            name={icon}
            size={28}
            color={
              iconColor === 'bad'
                ? color.statusText.red
                : color.statusText.amber
            }
          />
        </View>
        <T v="h2">{title}</T>
        <T v="caption" color="secondary">
          {code}
        </T>
        {actionLabel ? (
          <PrimaryButton
            label={actionLabel}
             icon={actionLabel === t('stockCreateItem') ? 'plus' : undefined}
            onPress={onAction ?? (() => undefined)}
          />
        ) : null}
        <PrimaryButton
          variant="outline"
           label={t('stockScanAgain')}
          onPress={onScanAgain}
        />
      </Stack>
    </Card>
  );
};

/** `20 — Requested`: the clocked time, the amber REQUESTED tag, Scan again. */
export const RequestedCard = ({
  at,
  onScanAgain,
}: {
  at: string;
  onScanAgain: () => void;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  return (
    <Card>
      <Stack gap="x3" style={styles.centered}>
        <View style={[styles.disc, {borderColor: color.divider}]}>
          <Icon name="clock" size={28} color={color.statusText.amber} />
        </View>
         <T v="h2">{t('stockRequested')}</T>
        <T v="caption" color="secondary">
          {at}
        </T>
         <Pill text={t('stockRequested')} tone="warn" />
        <PrimaryButton
          variant="outline"
           label={t('stockScanAgain')}
          onPress={onScanAgain}
        />
      </Stack>
    </Card>
  );
};

/**
 * `20 — Done, assign`: the sheet's summary card and the free-picker chips.
 * `Leave` keeps the sheet where it is and `Assign N` hands it to the picker —
 * the frame's bar is the only place either verb appears.
 */
export const ReadyCard = ({
  lines,
  units,
}: {
  lines: number;
  units: number;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  return (
    <Card>
      <View style={styles.row}>
        <View style={[styles.small, {backgroundColor: color.tint.green}]}>
          <Icon name="check" size={20} color={color.statusText.green} />
        </View>
        <View style={styles.text}>
           <T v="h2" numberOfLines={2}>
             {t('stockSheetReady')}
          </T>
           <T v="caption" color="secondary" numberOfLines={2}>
             {t(lines === 1 ? 'stockLinesMetaOneFmt' : 'stockLinesMetaFmt', {n: lines, units: units.toLocaleString('en-IN')})}
          </T>
        </View>
      </View>
    </Card>
  );
};

const styles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  text: {flex: 1, minWidth: 0},
  centered: {alignItems: 'center' as const},
  /** The state disc these cards draw: 66 across, hairline ring. */
  disc: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  /** `20 — Done, assign`'s summary disc: 36, green tint. */
  small: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};
