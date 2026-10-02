import React from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {NotificationsScreen} from '../NotificationsScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

/** Picker messages (frame 34): shared screen with the picker scale. */
export const PickerMessagesScreen = ({navigation, route}: Props) => (
  <NotificationsScreen navigation={navigation} route={route} picker />
);
