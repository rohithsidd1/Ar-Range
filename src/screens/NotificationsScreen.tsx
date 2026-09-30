import React from 'react';
import {Text} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

export const NotificationsScreen = ({navigation}: Props) => (
  <Screen title="Notifications" onBack={() => navigation.goBack()}>
    <Text style={{padding: 18}}>Built in Prompt 11</Text>
  </Screen>
);
