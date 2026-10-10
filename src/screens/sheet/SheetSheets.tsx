import React, {useState} from 'react';
import {Pressable, View} from 'react-native';

import type {PickerStatus} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  Banner,
  BottomSheet,
  Field,
  Pill,
  PrimaryButton,
  Stack,
} from '../../ui/primitives';
import {T} from '../../ui/T';
import {pressedStyle, rippleFor} from '../../platform';
import {useStrings} from '../../i18n/useStrings';

/**
 * The two sheets the `23 — *` frames draw.
 *
 * `23 — Assign, busy refused`: picker rows as pills — the free one selected
 * in ink, the busy ones greyed with the sheet they are on and a BUSY tag —
 * then the server's refusal as a banner, then the confirm pill.
 *
 * `23 — Cancel asks reason`: a Reason field, a `Required` caption, the
 * released units, and Keep / Cancel sheet side by side.
 */

export const AssignSheetSheet = ({
  visible,
  sheetNumber,
  pickers,
  selected,
  notice,
  onClose,
  onPick,
}: {
  visible: boolean;
  sheetNumber: string;
  pickers: PickerStatus[];
  selected: string | null;
  notice: string | null;
  onClose: () => void;
  onPick: (pickerId: string) => void;
}) => {
  const t = useStrings();
  return <BottomSheet visible={visible} onClose={onClose} title={t('sheetAssignTitleFmt', {n: sheetNumber})}>
    {pickers.length === 0 ? (
      <T v="body" color="secondary">
         {t('sheetNoPickers')}
      </T>
    ) : null}
    <Stack gap="x2">
      {pickers.map(p => (
        <PickerRow
          key={p.userId}
          name={p.name}
          free={p.activeSheetId == null}
          onSheet={p.activeSheetNumber || ''}
          on={p.userId === selected}
          onPress={() => onPick(p.userId)}
        />
      ))}
    </Stack>
    {notice ? <Banner tone="bad" text={notice} /> : null}
    {selected ? (
      <PrimaryButton
         label={t('sheetAssignCtaFmt', {name: pickers.find(p => p.userId === selected)?.name ?? ''})}
        onPress={() => onPick(selected)}
      />
    ) : null}
  </BottomSheet>
};

/** One picker: name, the sheet they are on, and FREE or BUSY. */
const PickerRow = ({
  name,
  free,
  onSheet,
  on,
  onPress,
}: {
  name: string;
  free: boolean;
  onSheet: string;
  on: boolean;
  onPress: () => void;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{selected: on, disabled: !free}}
      android_ripple={rippleFor('pill', color.divider)}
      style={state => [
        styles.row,
        on && styles.rowOn,
        !free && styles.rowBusy,
        pressedStyle('pill')(state),
      ]}>
      <T
        v="h3"
         numberOfLines={2}
        style={styles.rowText}
        color={on ? 'inverse' : free ? 'primary' : 'neutral'}>
        {name}
      </T>
      {free ? (
         <Pill text={t('sheetFreeTag')} tone="ok" />
      ) : (
        <>
           <T v="caption" color="neutral" numberOfLines={2}>
            {onSheet}
          </T>
           <Pill text={t('sheetBusyTag')} tone="neutral" />
        </>
      )}
    </Pressable>
  );
};

export const CancelSheetSheet = ({
  visible,
  sheetNumber,
  releases,
  busy,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  sheetNumber: string;
  releases: number;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) => {
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const [reason, setReason] = useState('');
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
       title={t('sheetCancelTitleFmt', {n: sheetNumber})}
      detents={['content', 'full']}>
      <Stack gap="x4">
        <Field
           label={t('sheetReason')}
          value={reason}
          onChange={setReason}
           placeholder={t('sheetReasonPlaceholder')}
           helper={t('sheetRequired')}
        />
        <View style={styles.releases}>
          <T v="caption" color="secondary">
             {t('sheetReleases')}
          </T>
          <T v="amount" color="warn" numeric>
             {`${releases.toLocaleString('en-IN')} ${t('units')}`}
          </T>
        </View>
        <View style={styles.actions}>
          <View style={styles.cell}>
             <PrimaryButton variant="outline" label={t('sheetKeep')} onPress={onClose} />
          </View>
          <View style={styles.cell}>
            <PrimaryButton
              variant="destructive"
               label={t('sheetCancelSheet')}
              onPress={() => onConfirm(reason)}
              busy={busy}
              disabled={reason.trim().length === 0}
            />
          </View>
        </View>
      </Stack>
    </BottomSheet>
  );
};

const makeStyles = (color: Colors) => ({
  row: {
    minHeight: 56,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingHorizontal: space.x4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
  },
  rowOn: {backgroundColor: color.ink, borderColor: color.ink},
  rowBusy: {backgroundColor: color.sunken, borderColor: color.divider},
  rowText: {flex: 1, minWidth: 0},
  releases: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  actions: {flexDirection: 'row' as const, gap: space.x3},
  cell: {flex: 1, minWidth: 0},
});
