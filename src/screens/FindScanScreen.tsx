import {useGo} from '../navigation/go';
import React, {useEffect, useRef} from 'react';
import {StyleSheet, View} from 'react-native';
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
import {useColors} from '../theme';
import {space} from '../theme/tokens';
import {T} from '../ui/T';
import {CameraOff} from '../ui/scan/ScanChrome';
import {tapLight} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'FindScan'>;

/**
 * Inventory — FindScan. Dark full-screen finder: title, 60%-height
 * viewfinder with reticle, caption hint, HardwarePlate when a gun wins.
 * No other chrome. All colours come from the theme (no literals).
 */
export const FindScanScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const locked = useRef(false);
  const fillSku = route.params?.fill === 'CreateSku';
  const hint = fillSku
    ? 'One shot. Fills the barcode field.'
    : 'One shot. Does not change stock.';

  const accept = (value: string) => {
    if (!value || locked.current) return;
    locked.current = true;
    tapLight();
    if (fillSku) {
      navigation.navigate({
        name: 'CreateSku',
        params: {barcode: value},
        merge: true,
      });
      return;
    }
    go('Find', {q: value});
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
    <View
      style={[
        styles.root,
        {backgroundColor: c.scanBg, paddingTop: insets.top + space.x3},
      ]}>
      <View style={styles.top}>
        <T v="h1" color="inverse">
          Scan
        </T>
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
          <HardwarePlate kind={ingress.kind} accent={c.white} hint={hint} />
        )}
        {ingress.useCamera ? (
          <>
            <View style={[styles.reticle, {borderColor: c.white}]} />
            <View style={styles.hintWrap}>
              <T v="caption" color="inverse">
                {hint}
              </T>
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1},
  top: {paddingHorizontal: 16, paddingBottom: 12},
  finder: {flex: 0.6, alignItems: 'center', justifyContent: 'center'},
  reticle: {width: 216, height: 132, borderWidth: 2},
  hintWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    alignItems: 'center',
  },
});