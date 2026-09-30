import React from 'react';
import {Text} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'Inbox'>;

export const InboxScreen = ({navigation}: Props) => (
  <Screen title="Inbox" onBack={() => navigation.goBack()}>
    <Text style={{padding: 18}}>Built in Prompt 9</Text>
  </Screen>
);
