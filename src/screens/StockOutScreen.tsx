import React from 'react';
import {Text} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'StockOut'>;

export const StockOutScreen = ({navigation}: Props) => (
  <Screen title="Stock Out" onBack={() => navigation.goBack()}>
    <Text style={{padding: 18}}>Built in Prompt 6</Text>
  </Screen>
);
