import React from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useApp} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'OutStart'>;

export const OutStartScreen = ({navigation}: Props) => {
  const {startSession, say} = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const options = [
    {
      label: 'Scan first',
      sub: 'The first scan decides the rack. Asks you if the code is on two racks.',
      onPress: async () => {
        const err = await startSession('out', null);
        if (err) {
          say(err);
          return;
        }
        navigation.navigate('Scan');
      },
    },
    {
      label: 'From a rack',
      sub: 'Lock to one rack before scanning.',
      onPress: () => navigation.navigate('RackPick'),
    },
    {
      label: 'From a product',
      sub: 'Open the SKU, see which racks hold it, pick one.',
      onPress: () => navigation.navigate('Catalog'),
    },
  ];

  return (
    <Screen title="Stock Out" sub="Pick where to start" live onBack={() => navigation.goBack()}>
      <View style={styles.pad}>
        <Text style={styles.lead}>
          Quantity always leaves a named rack. Pick where you want to start.
        </Text>
        <View style={styles.list}>
          {options.map(o => (
            <Pressable
              key={o.label}
              onPress={o.onPress}
              style={({pressed}) => [
                styles.row,
                pressed && {backgroundColor: color.n200},
              ]}>
              <Text style={styles.label}>{o.label}</Text>
              <Text style={styles.sub}>{o.sub}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  pad: {padding: 18},
  lead: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n800,
    marginBottom: 16,
  },
  list: {
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.divider,
    gap: 1,
  },
  row: {
    backgroundColor: color.ground,
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  label: {
    fontFamily: font.extraBold,
    fontSize: 18,
    letterSpacing: -0.27,
    color: color.ink,
  },
  sub: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 3,
  },
});
