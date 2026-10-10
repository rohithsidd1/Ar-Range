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

import type {RootStackParamList} from '../navigation/types';
import {useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  FinderPlate,
  Screen,
} from '../ui/primitives';
import {CameraOffCard} from '../ui/scan/ScanChrome';
import {tapLight} from '../platform';
import {useStrings} from '../i18n/useStrings';

type Props = NativeStackScreenProps<RootStackParamList, 'FindScan'>;

/**
 * FIND SCAN — the scanner Find opens, and the form's barcode fill.
 *
 * Matched to `17 — Camera` and `17 — Camera off` in
 * `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/17-*.png`). The two are one screen in two states
 * and they differ only in the block under the child header:
 *
 *   camera  the finder plate: 320 wide, the reticle centred, the torch disc
 *           at its top-right, the hint pill 12 off its bottom
 *   off     `CameraOffCard` — the refusal, with `Open settings` as the way out
 *
 * The camera is the only scan source.
 *
 * Nothing pads the top here — `AppHeader` owns the top safe-area inset, and
 * `headerInset.test.ts` fails if a second owner appears.
 */
export const FindScanScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const locked = useRef(false);
  const fillSku = route.params?.fill === 'CreateSku';

  const accept = (value: string) => {
    if (!value || locked.current) return;
    locked.current = true;
    tapLight();
    if (fillSku) {
      // Round 4: CreateSku is a root-stack sibling, so this is one navigate
      // like any other — the nested form (and its `merge: true`) is gone.
      go('CreateSku', {barcode: value});
      return;
    }
    go('Stock', {tab: 'find', q: value});
  };

  useEffect(() => {
    if (focused) locked.current = false;
  }, [focused]);

  useEffect(() => {
    if (hasPermission) return;
    requestPermission();
  }, [hasPermission, requestPermission]);

  const scanner = useCodeScanner({
    codeTypes: ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128', 'code-39', 'qr'],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) accept(value);
    },
  });

  const camera = !!hasPermission && !!device;

  // Round 12: `Screen` is the root, so the 16 under the header hairline comes
  // from the primitive. `scroll={false}` because the camera plate fills the
  // space it is given rather than scrolling.
  return (
    <Screen
      scroll={false}
      header={
        <AppHeader
          variant="child"
          title={t('invScanTitle')}
          onBack={() => navigation.goBack()}
          closeIcon="x"
        />
      }>
      <View style={styles.body}>
        {camera ? (
          /*
            The plate box is inset by the gutter and clips, so the torch disc
            can sit 4 from the plate's own corner and the corners never show
            against the white body. `17 — Camera` gives it the height the
            screen has, which is why this is a flex box and not a fixed one.
          */
          <View style={styles.plateBox}>
            <FinderPlate
              size="staff"
              fill
              hint={t('invScanHint')}
              hintIcon="scan-line"
              state="live"
              camera={
                <Camera
                  style={StyleSheet.absoluteFill}
                  device={device}
                  isActive={focused}
                  codeScanner={scanner}
                />
              }
            />
          </View>
        ) : (
          <CameraOffCard title={t('invCameraOffTitle')} body={t('invCameraOffBody')} />
        )}
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  /**
   * The plate area. The gutter is the shell's, so this box only supplies the
   * flex and the 12 the plate clears at the bottom.
   */
  body: {flex: 1, paddingBottom: space.x3},
  plateBox: {
    flex: 1,
    borderRadius: layout.cardGap * 2,
    overflow: 'hidden' as const,
    backgroundColor: color.scanField,
  },
});
