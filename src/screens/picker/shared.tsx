import React from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import type {IssueKind} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {T} from '../../ui/T';

export type PickerLineProps = NativeStackScreenProps<
  RootStackParamList,
  'PickerLine'
>;

export type RackBannerState = {
  title: string;
  body: string;
} | null;

export type ProblemState = {
  kind: IssueKind | null;
  counted: number | null;
} | null;

export const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'];
export const FILL_PCT = [0, 25, 50, 75, 100];

export const stripToken = (code: string) => code.replace(/^ARR-RACK:/, '');

/**
 * Full-width red banner: names the scanned rack and the needed rack.
 * Custom view (not Banner) so every line is on the picker scale.
 */
export const ErrorBanner = ({msg}: {msg: string}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeSharedStyles);
  return (
    <View style={[styles.banner, {backgroundColor: color.statusText.red}]}>
      <T v="h3" scale="picker" color="inverse" numberOfLines={3}>
        {msg}
      </T>
    </View>
  );
};

const makeSharedStyles = (_color: Colors) => ({
  banner: {
    marginHorizontal: -space.x5,
    paddingHorizontal: space.x5,
    paddingVertical: space.x4,
  },
});
