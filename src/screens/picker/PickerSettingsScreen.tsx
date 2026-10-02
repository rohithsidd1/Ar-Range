import React from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {SettingsScreen} from '../SettingsScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

/** Picker settings (frame 34): shared screen with the picker scale. */
export const PickerSettingsScreen = ({navigation, route}: Props) => (
  <SettingsScreen navigation={navigation} route={route} picker />
);
