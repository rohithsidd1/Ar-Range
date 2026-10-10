import React from 'react';
import {View} from 'react-native';

import type {Sheet} from '../../store/types';
import {space} from '../../theme/tokens';
import {BottomSheet, Card, Pill, PrimaryButton, Stack} from '../../ui/primitives';
import {T} from '../../ui/T';
import {liveLines, unitsOf} from './shared';
import {useStrings} from '../../i18n/useStrings';

/**
 * The sheets and cards the `20 — *` and `21 — *` frames draw around the scan
 * block. Every one is a BottomSheet or an inline card — none of them routes
 * through a global sheet store, so what the user sees is the frame.
 */

/** `20 — Draft found`: the sheet number, the draft tag, Continue / Start new. */
export const DraftResumeSheet = ({
  sheet,
  onContinue,
  onStartNew,
}: {
  sheet: Sheet;
  onContinue: () => void;
  onStartNew: () => void;
}) => {
  const t = useStrings();
  const lines = liveLines(sheet);
  return (
     <BottomSheet title={t('stockDraftFound')} onClose={onStartNew}>
      <Stack gap="x4">
        <Card>
          <View style={styles.row}>
            <View style={styles.text}>
               <T v="h2" numberOfLines={2}>
                {sheet.number}
              </T>
               <T v="caption" color="secondary" numberOfLines={2}>
                 {t(lines.length === 1 ? 'stockLinesMetaOneFmt' : 'stockDraftBodyFmt', {n: lines.length, units: unitsOf(sheet.lines).toLocaleString('en-IN')})}
              </T>
            </View>
             <Pill text={t('stockDraftTag')} />
          </View>
        </Card>
         <PrimaryButton label={t('stockContinueFmt', {number: sheet.number})} onPress={onContinue} />
        <PrimaryButton
          variant="outline"
           label={t('stockStartNew')}
          onPress={onStartNew}
        />
      </Stack>
    </BottomSheet>
  );
};

/**
 * `21 — Close draft`: what closing releases, then Keep draft and Release.
 * A draft holding nothing has nothing to release, so the release pill is
 * disabled rather than hidden — the shape of the decision stays.
 */
export const CloseDraftSheet = ({
  sheet,
  busy,
  onKeep,
  onRelease,
}: {
  sheet: Sheet;
  busy: boolean;
  onKeep: () => void;
  onRelease: () => void;
}) => {
  const t = useStrings();
  const held = sheet.lines
    .filter(l => l.status === 'pending')
    .reduce((n, l) => n + l.qtyUnits, 0);
  return (
     <BottomSheet title={t('stockCloseTitleFmt', {number: sheet.number})} onClose={onKeep}>
      <Stack gap="x4">
        <View style={styles.row}>
          <T v="caption" color="secondary">
             {t('stockReserved')}
          </T>
          <View style={styles.value}>
            <T v="amount" color="warn" numeric>
              {held.toLocaleString('en-IN')}
            </T>
            <T v="caption" color="warn">
               {t('units')}
            </T>
          </View>
        </View>
         <PrimaryButton label={t('stockKeepDraft')} onPress={onKeep} busy={busy} />
        <PrimaryButton
          variant="destructive"
           label={t('stockReleaseFmt', {units: held.toLocaleString('en-IN')})}
          onPress={onRelease}
          disabled={busy || held === 0}
        />
      </Stack>
    </BottomSheet>
  );
};

const styles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: space.x3,
  },
  text: {flex: 1, minWidth: 0, gap: space.x1},
  centered: {alignItems: 'center' as const},
  /** The state disc the unknown-code cards draw: 66, hairline ring. */
  disc: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  value: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: space.x2,
  },
};
