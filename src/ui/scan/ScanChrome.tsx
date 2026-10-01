import React, {useEffect, useRef} from 'react';
import {Animated, Linking, Pressable, StyleSheet, Text, View} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';
import {useIsFocused} from '@react-navigation/native';

import {HardwarePlate} from '../../scan/HardwarePlate';
import {useScanIngress} from '../../scan/useScanIngress';
import {useAppData} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {font, useTheme, useThemedStyles, type Colors} from '../../theme';

export const ScanChrome: React.FC<{
  title: string;
  sub: string;
  paused: boolean;
  hint: string;
  onClose: () => void;
  onCode: (code: string) => void;
  onRackLabel?: (code: string) => void;
  bare?: boolean;
}> = ({title, sub, paused, hint, onClose, onCode, onRackLabel, bare}) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const {onReload, busy, failed} = useLiveReload(true, 'sheets');

  const lastAt = useRef(0);
  const lastCode = useRef('');
  const sweep = useRef(new Animated.Value(0)).current;

  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const onRackLabelRef = useRef(onRackLabel);
  onRackLabelRef.current = onRackLabel;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: true,
        }),
        Animated.timing(sweep, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);

  const accept = (raw: string) => {
    const code = raw.trim();
    if (!code) {
      return;
    }
    const now = Date.now();
    if (code === lastCode.current && now - lastAt.current < 800) {
      return;
    }
    lastCode.current = code;
    lastAt.current = now;
    if (pausedRef.current) {
      return;
    }
    if (code.startsWith('ARR-RACK:')) {
      const handler = onRackLabelRef.current;
      if (handler) {
        handler(code);
      } else {
        app.say("That's a rack label. Scan a box.");
      }
      return;
    }
    onCodeRef.current(code);
  };

  const ingress = useScanIngress(accept, focused && !paused);

  useEffect(() => {
    if (!ingress.useCamera || hasPermission) {
      return;
    }
    requestPermission();
  }, [hasPermission, ingress.useCamera, requestPermission]);

  const scanner = useCodeScanner({
    codeTypes: ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128', 'code-39', 'qr'],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) {
        accept(value);
      }
    },
  });

  const showCamera = ingress.useCamera && device && hasPermission;
  const translateY = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-66, 66],
  });

  if (bare) {
    return (
      <View style={styles.finder}>
        {showCamera ? (
          <Camera
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={focused && !paused}
            codeScanner={scanner}
          />
        ) : ingress.useCamera ? (
          <CameraOff />
        ) : (
          <HardwarePlate kind={ingress.kind} accent={color.white} hint={hint} />
        )}
        {ingress.useCamera ? (
          <>
            <View style={styles.vignette} />
            <View style={styles.reticle}>
              <Animated.View
                style={[
                  styles.sweep,
                  {backgroundColor: color.white, transform: [{translateY}]},
                ]}
              />
            </View>
            <Text style={styles.hint}>
              {paused
                ? 'Paused · camera resumes when the panel closes'
                : hint}
            </Text>
          </>
        ) : null}
      </View>
    );
  }

  return (
    <>
      <View style={styles.top}>
        <View style={styles.topText}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.topSub}>{sub}</Text>
        </View>
        <Pressable
          onPress={busy ? undefined : onReload}
          disabled={busy}
          style={[
            styles.scanReload,
            busy && styles.scanReloadBusy,
            failed && !busy && styles.scanReloadFail,
          ]}>
          <Text style={[styles.scanReloadTxt, busy && styles.scanReloadTxtBusy]}>
            {busy ? 'WAIT' : failed ? 'RETRY' : 'RELOAD'}
          </Text>
        </Pressable>
        <Pressable onPress={onClose} style={styles.close}>
          <Text style={styles.closeTxt}>Close</Text>
        </Pressable>
      </View>
      <View style={styles.finder}>
        {showCamera ? (
          <Camera
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={focused && !paused}
            codeScanner={scanner}
          />
        ) : ingress.useCamera ? (
          <CameraOff />
        ) : (
          <HardwarePlate kind={ingress.kind} accent={color.white} hint={hint} />
        )}
        {ingress.useCamera ? (
          <>
            <View style={styles.vignette} />
            <View style={styles.reticle}>
              <Animated.View
                style={[
                  styles.sweep,
                  {backgroundColor: color.white, transform: [{translateY}]},
                ]}
              />
            </View>
            <Text style={styles.hint}>
              {paused
                ? 'Paused · camera resumes when the panel closes'
                : hint}
            </Text>
          </>
        ) : null}
      </View>
    </>
  );
};

export const CameraOff: React.FC = () => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.permBox}>
      <Text style={styles.permText}>
        Camera is off for AR Range. Turn it on in Settings.
      </Text>
      <Pressable
        onPress={() => Linking.openSettings()}
        style={styles.permBtn}>
        <Text style={styles.permBtnText}>OPEN SETTINGS</Text>
      </Pressable>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  top: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: color.scanBg,
    borderBottomWidth: 2,
    borderBottomColor: color.white,
  },
  topText: {flex: 1, minWidth: 0},
  title: {
    fontFamily: font.extraBold,
    fontSize: 20,
    letterSpacing: -0.2,
    color: color.white,
  },
  topSub: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.8,
    color: 'rgba(255,255,255,0.65)',
    marginTop: 1,
    fontVariant: ['tabular-nums' as const],
  },
  scanReload: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  scanReloadBusy: {borderColor: color.white, backgroundColor: color.white},
  scanReloadFail: {borderColor: color.scanOut, backgroundColor: color.scanOut},
  scanReloadTxt: {
    fontFamily: font.extraBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: color.white,
  },
  scanReloadTxtBusy: {color: color.scanBg},
  close: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  closeTxt: {fontFamily: font.regular, fontSize: 12, color: color.white},
  finder: {
    height: 250,
    backgroundColor: color.scanField,
    overflow: 'hidden' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  finderFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: color.scanField,
  },
  permBox: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: color.scanField,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 24,
    gap: 12,
  },
  permText: {
    fontFamily: font.regular,
    fontSize: 14,
    color: color.white,
    textAlign: 'center' as const,
  },
  permBtn: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.white,
    paddingHorizontal: 18,
    justifyContent: 'center' as const,
  },
  permBtnText: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: color.white,
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  reticle: {width: 216, height: 132, borderWidth: 2, borderColor: color.white},
  sweep: {position: 'absolute' as const, left: 0, right: 0, height: 2, top: 65},
  hint: {
    position: 'absolute' as const,
    left: 16,
    bottom: 12,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
    color: 'rgba(255,255,255,0.6)',
  },
});
