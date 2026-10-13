import React from 'react';
import {View} from 'react-native';

import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {tapLight} from '../../platform/haptics';
import {Card, RackTag, TertiaryButton} from '../../ui/primitives';
import {Icon} from '../../ui/Icon';
import {T} from '../../ui/T';
import {PickerFinder} from './RackStep';
import type {RackBannerState} from './shared';

export type CloseStepProps = {
  rackCode: string;
  qtyUnits: number;
  count: number | null;
  itemName: string | null;
  closeToken: string | null;
  rackBanner: RackBannerState;
  onCloseRackToken: (payload: string) => void;
  onCode: (code: string) => void;
  onClearBanner: () => void;
  onProblem: () => void;
};

/**
 * Gate 4 of the pick sandwich — the closing rack scan.
 *
 * The summary proves gates 1–3 (right item, right count); the finder takes
 * the SAME rack label again. Only a matching close scan sets the close proof
 * that unlocks CONFIRM below (in `FillStep`). A different rack raises the
 * wrong-rack card and clears the close proof — placing at the wrong rack can
 * never confirm.
 */
export const CloseStep = ({
  rackCode,
  qtyUnits,
  count,
  itemName,
  closeToken,
  rackBanner,
  onCloseRackToken,
  onCode,
  onClearBanner,
  onProblem,
}: CloseStepProps) => {
  const {color} = useTheme();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  const closed = closeToken != null;
  return (
    <View style={styles.stepBody}>
      <Card scale="picker" gapless>
        <View style={styles.sumRow}>
          <View style={[styles.disc, {backgroundColor: color.tint.green}]}>
            <Icon name="check" size={20} color={color.statusText.green} />
          </View>
          <View style={styles.sumMid}>
            <T v="h3" scale="picker" numberOfLines={2}>
              {itemName ?? tr('rightItem')}
            </T>
            <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
              {count == null ? `${qtyUnits}` : `${count} / ${qtyUnits}`}
            </T>
          </View>
          <RackTag code={rackCode} picker />
        </View>
      </Card>
      {rackBanner ? (
        <Card scale="picker" gapless>
          <View style={styles.sumRow}>
            <View style={[styles.disc, {backgroundColor: color.tint.red}]}>
              <Icon name="x" size={20} color={color.statusText.red} />
            </View>
            <View style={styles.sumMid}>
              <T v="h3" scale="picker" color="bad" numberOfLines={2}>
                {tr('wrongRack')}
              </T>
              <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
                {rackBanner.scanned
                  ? `${tr('youScanned')}: ${rackBanner.scanned}`
                  : tr('rackNotHere')}
              </T>
            </View>
          </View>
          <View style={styles.scanAgainWrap}>
            <TertiaryButton
              label={tr('scanAgain')}
              onPress={() => {
                tapLight();
                onClearBanner();
              }}
            />
          </View>
        </Card>
      ) : null}
      <PickerFinder
        hint={tr('scanRackAgainFmt', {rack: rackCode})}
        paused={rackBanner != null}
        pausedLabel={tr('pausedWord')}
        onRackToken={onCloseRackToken}
        onCode={onCode}
      />
      <View style={styles.stateRow}>
        <Icon
          name={closed ? 'check' : 'lock'}
          size={20}
          color={closed ? color.statusText.green : color.statusText.grey}
        />
        <T v="bodyStrong" scale="picker" color={closed ? 'ok' : 'secondary'} numberOfLines={2}>
          {closed ? tr('closedOk') : tr('closeToConfirm')}
        </T>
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

const makeStyles = (_color: Colors) => ({
  stepBody: {gap: space.x3, paddingBottom: space.x2},
  sumRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  disc: {width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, justifyContent: 'center' as const},
  sumMid: {flex: 1, minWidth: 0, gap: 2},
  scanAgainWrap: {paddingTop: space.x3},
  stateRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
});
