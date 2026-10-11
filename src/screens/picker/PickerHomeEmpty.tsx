import React from 'react';
import {ScrollView, View} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon} from '../../ui/Icon';
import {
  Card,
  EmptyState,
  OfflineState,
  Pill,
  PrimaryButton,
  Skeleton,
} from '../../ui/primitives';
import {T} from '../../ui/T';
import {tapLight} from '../../platform/haptics';
import {scrollDefaults} from '../../platform/scroll';
import type {TrParams} from '../../i18n/dict';

/**
 * MY WORK WITH NO SHEET — the three states the picker sees before a sheet
 * arrives, plus the one it sees just after the last line.
 *
 * Split out of `PickerHomeScreen` (which is over the 300-line budget because
 * of the four arrangements it now draws) so that each arrangement's cards have
 * their own file. Nothing about the states changed in Step 10: the same
 * `29 — Empty`, `29 — Loading` and `29 — Offline` frames, the same copy
 * through `tr`, and the same ten-second hold on the finished card.
 */

export type Finished = {
  number: string;
  type: 'in' | 'out';
  lines: number;
  units: number;
  desk: number;
};

/** `29 — All shelved` / the outbound twin: the disc, the sheet, one button. */
export const FinishedCard: React.FC<{
  finished: Finished;
  tr: (k: string, params?: TrParams) => string;
  onBack: () => void;
}> = ({finished, tr, onBack}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const done = finished.type === 'in';
  return (
    <ScrollView
      style={styles.finishedRoot}
      contentContainerStyle={styles.finishedBody}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled">
      <View
        style={[
          styles.finishedDisc,
          {backgroundColor: done ? color.tint.green : color.tint.red},
        ]}>
        <Icon
          name={done ? 'check' : 'shopping-cart'}
          size={32}
          color={done ? color.statusText.green : color.statusText.red}
        />
      </View>
      <T v="h1" scale="picker" align="center" numberOfLines={3}>
        {done
          ? finished.desk > 0
            ? tr('allShelvedDeskFmt', {n: finished.desk})
            : tr('allShelved')
          : tr('takeTrolley')}
      </T>
      <Pill
        text={finished.type === 'in' ? tr('pickerTagIn') : tr('pickerTagOut')}
        tone={finished.type === 'in' ? 'in' : 'out'}
      />
      <T v="h2" scale="picker" align="center" numberOfLines={1}>
        {finished.number}
      </T>
      <T v="body" scale="picker" color="secondary" align="center" numberOfLines={1}>
        {`${finished.lines} ${tr('linesWord')}, ${finished.units} ${tr('units')}`}
      </T>
      <View style={styles.finishedBtn}>
        <PrimaryButton
          label={tr('backToMyWork')}
          onPress={() => {
            tapLight();
            onBack();
          }}
          variant="outline"
          picker
        />
      </View>
    </ScrollView>
  );
};

/** The body of `29 — Offline`, `29 — Loading` and `29 — Empty`, in that order. */
export const NoSheetBody: React.FC<{
  offline: boolean;
  busy: boolean;
  /** The sheet number a manager took back, or null when none did. */
  takenBack: string | null;
  syncedAt: string | null;
  clockLabel: (iso: string) => string;
  onRetry: () => void;
  tr: (k: string, params?: TrParams) => string;
}> = ({offline, busy, takenBack, syncedAt, clockLabel, onRetry, tr}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (offline) {
    return (
      <OfflineState
        title={tr('offlineTitle')}
        synced={
          syncedAt
            ? tr('syncedAtFmt', {time: clockLabel(syncedAt)})
            : tr('checkingEvery')
        }
        onRetry={onRetry}
      />
    );
  }
  if (busy) {
    return (
      <View style={styles.loading}>
        <Card scale="picker" gapless>
          <View style={styles.skelCol}>
            <Skeleton h={24} w="40%" />
            <Skeleton h={20} w="70%" />
            <Skeleton h={20} w="55%" />
            <Skeleton h={4} w="100%" />
          </View>
        </Card>
        <T v="label" scale="picker" color="secondary" numberOfLines={1}>
          {tr('upNext')}
        </T>
        <Card scale="picker" gapless>
          <View style={styles.skelRow}>
            <Skeleton h={64} w={64} />
            <View style={styles.skelColFlex}>
              <Skeleton h={20} w="60%" />
              <Skeleton h={16} w="40%" />
              <Skeleton h={16} w={64} />
            </View>
          </View>
        </Card>
      </View>
    );
  }
  return (
    <View style={styles.emptyWrap}>
      {takenBack !== null ? (
        <Card scale="picker" gapless>
          <View style={styles.noticeRow}>
            <View style={[styles.noticeDisc, {backgroundColor: color.tint.amber}]}>
              <Icon name="rotate-ccw" size={20} color={color.statusText.amber} />
            </View>
            <View style={styles.noticeMid}>
              <T v="h3" scale="picker" numberOfLines={2}>
                {tr('takenBack')}
              </T>
              {takenBack ? (
                <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                  {takenBack}
                </T>
              ) : null}
            </View>
          </View>
        </Card>
      ) : null}
      <EmptyState icon="clipboard-list" title={tr('nothingYet')} body={tr('waitForSheet')} />
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  loading: {paddingHorizontal: space.x5, paddingVertical: space.x4, gap: space.x3},
  emptyWrap: {paddingHorizontal: space.x5, paddingVertical: space.x2, gap: space.x3},
  skelCol: {gap: space.x2},
  skelColFlex: {flex: 1, minWidth: 0, gap: space.x2},
  skelRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  noticeRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  noticeDisc: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  noticeMid: {flex: 1, minWidth: 0, gap: 2},
  finishedRoot: {flex: 1, backgroundColor: color.ground},
  finishedBody: {
    flexGrow: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x3,
    paddingHorizontal: space.x5,
    paddingVertical: space.x6,
  },
  finishedDisc: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  finishedBtn: {alignSelf: 'stretch' as const, marginTop: space.x4},
});
