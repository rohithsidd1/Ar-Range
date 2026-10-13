import React from 'react';
import {View} from 'react-native';

import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {tapLight} from '../../platform/haptics';
import {Card, TertiaryButton} from '../../ui/primitives';
import {Icon} from '../../ui/Icon';
import {T} from '../../ui/T';
import {PickerFinder} from './RackStep';

export type ItemStepProps = {
  itemOk: boolean | null;
  itemBarcode: string | null;
  itemName: string | null;
  onCode: (code: string) => void;
  onRackToken: (payload: string) => void;
  onProblem: () => void;
};

/**
 * Gate 2 of the pick sandwich — the MANDATORY item scan.
 *
 * There is no skip and no toggle: the only way off this step is a barcode
 * matching the line (which advances at once) or the problem screen for a
 * damaged / unscannable label. A wrong barcode raises the wrong-item card
 * naming what was scanned; the step stays until the right item lands.
 */
export const ItemStep = ({
  itemOk,
  itemBarcode,
  itemName,
  onCode,
  onRackToken,
  onProblem,
}: ItemStepProps) => {
  const {color} = useTheme();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.stepBody}>
      <T v="caption" scale="picker" color="secondary" align="center" numberOfLines={2}>
        {tr('itemStepHint')}
      </T>
      <PickerFinder
        hint={tr('scanItem')}
        paused={false}
        pausedLabel={tr('pausedWord')}
        onRackToken={onRackToken}
        onCode={onCode}
      />
      {itemOk === false ? (
        <Card scale="picker" gapless>
          <View style={styles.resultRow}>
            <View style={[styles.resultDisc, {backgroundColor: color.tint.red}]}>
              <Icon name="alert-triangle" size={20} color={color.statusText.red} />
            </View>
            <View style={styles.resultMid}>
              <T v="h3" scale="picker" numberOfLines={2}>
                {tr('wrongItem')}
              </T>
              <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
                {tr('wrongItemMsg')}
              </T>
              {itemName || itemBarcode ? (
                <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                  {itemName ?? itemBarcode}
                </T>
              ) : null}
            </View>
          </View>
        </Card>
      ) : null}
      <T v="caption" scale="picker" color="secondary" align="center" numberOfLines={2}>
        {tr('scanItemMandatory')}
      </T>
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
  resultRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  resultDisc: {width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, justifyContent: 'center' as const},
  resultMid: {flex: 1, minWidth: 0, gap: 2},
});
