import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

import {font, useThemedStyles, type Colors} from '../theme';
import type {ScanKind} from './ScanSourceProvider';
import {kindLabel} from './ScanSourceProvider';

export const HardwarePlate: React.FC<{
  kind: ScanKind;
  accent: string;
  hint: string;
}> = ({kind, accent, hint}) => {
  const styles = useThemedStyles(makeStyles);
  const waiting = kind === 'hid';
  return (
    <View style={styles.plate} pointerEvents="none">
      <Text style={[styles.kicker, {color: accent}]}>TRIGGER</Text>
      <Text style={styles.title}>{kindLabel(kind)}</Text>
      <Text style={styles.sub}>
        {waiting
          ? 'Point the gun. Camera stays off.'
          : 'Imager is live. Camera stays off.'}
      </Text>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  plate: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: color.scanField,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  kicker: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  title: {
    marginTop: 8,
    fontFamily: font.extraBold,
    fontSize: 28,
    letterSpacing: -0.4,
    color: color.white,
    textAlign: 'center',
  },
  sub: {
    marginTop: 8,
    fontFamily: font.regular,
    fontSize: 13,
    color: 'rgba(255,255,255,0.62)',
    textAlign: 'center',
  },
  hint: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
    color: 'rgba(255,255,255,0.55)',
    textAlign: 'center',
  },
});
