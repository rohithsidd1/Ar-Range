import React from 'react';
import {Text} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'StockIn'>;

export const StockInScreen = ({navigation}: Props) => (
  <Screen title="Stock In" onBack={() => navigation.goBack()}>
    <Text style={{padding: 18}}>Built in Prompt 5</Text>
  </Screen>
);
