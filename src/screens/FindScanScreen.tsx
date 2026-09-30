import React, {useEffect, useRef} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';
import {useIsFocused} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import type {RootStackParamList} from '../navigation/types';
import {HardwarePlate} from '../scan/HardwarePlate';
import {useScanIngress} from '../scan/useScanIngress';
import {CameraOff} from '../ui/scan/ScanChrome';
import {font, useThemedStyles, type Colors} from '../theme';
import {vibrateLight} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'FindScan'>;

export const FindScanScreen = ({navigation, route}: Props) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const locked = useRef(false);
  const fillSku = route.params?.fill === 'CreateSku';

  const accept = (value: string) => {
    if (!value || locked.current) return;
    locked.current = true;
    vibrateLight();
    if (fillSku) {
      navigation.navigate({
        name: 'CreateSku',
        params: {barcode: value},
        merge: true,
      });
      return;
    }
    navigation.navigate('Find', {q: value});
  };

  const ingress = useScanIngress(accept, focused);

  useEffect(() => {
    if (!ingress.useCamera || hasPermission) return;
    requestPermission();
  }, [hasPermission, ingress.useCamera, requestPermission]);

  useEffect(() => {
    if (focused) locked.current = false;
  }, [focused]);

  const scanner = useCodeScanner({
    codeTypes: ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128', 'code-39', 'qr'],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) accept(value);
    },
  });

  return (
    <View style={[styles.root, {paddingTop: insets.top}]}>
      <View style={styles.top}>
        <Text style={styles.title}>{fillSku ? 'Item · scan' : 'Find · scan'}</Text>
        <Pressable onPress={() => navigation.goBack()} style={styles.close}>
          <Text style={styles.closeTxt}>Close</Text>
        </Pressable>
      </View>
      <View style={styles.finder}>
        {ingress.useCamera && device && hasPermission && focused ? (
          <Camera
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={focused}
            codeScanner={scanner}
          />
        ) : ingress.useCamera ? (
          <CameraOff />
        ) : (
          <HardwarePlate
            kind={ingress.kind}
            accent="#ffffff"
            hint={
              fillSku
                ? 'One shot. Fills the barcode field.'
                : 'One shot. Does not change stock.'
            }
          />
        )}
        {ingress.useCamera ? (
          <>
            <View style={styles.reticle} />
            <Text style={styles.hint}>
              {fillSku
                ? 'One shot. Fills the barcode field.'
                : 'One shot. Does not change stock.'}
            </Text>
          </>
        ) : null}
      </View>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.scanBg},
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: color.white,
  },
  title: {
    fontFamily: font.extraBold,
    fontSize: 20,
    color: color.white,
    letterSpacing: -0.2,
  },
  close: {
    marginLeft: 'auto',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  closeTxt: {fontFamily: font.regular, fontSize: 12, color: color.white},
  finder: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  reticle: {
    width: 216,
    height: 132,
    borderWidth: 2,
    borderColor: color.white,
  },
  hint: {
    position: 'absolute',
    left: 16,
    bottom: 24,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.6)',
  },
});
