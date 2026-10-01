import React from 'react';
import {Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import type {IssueKind} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';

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

export const ErrorBanner = ({msg}: {msg: string}) => {
  const styles = useThemedStyles(makeSharedStyles);
  return (
    <View style={styles.errorBanner}>
      <Text style={styles.errorTxt}>{msg}</Text>
    </View>
  );
};

const makeSharedStyles = (color: Colors) => ({
  errorBanner: {
    backgroundColor: color.accent,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginTop: 8,
    gap: 6,
  },
  errorTxt: {
    fontFamily: font.extraBold,
    fontSize: 28,
    lineHeight: 30,
    color: color.white,
  },
});
