import React, {useEffect, useRef} from 'react';
import {
  Animated,
  Linking,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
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
import {useEdges} from '../../platform/edges';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon} from '../Icon';
import {T} from '../T';
import {useLayout} from '../responsive';

/**
 * THE SCAN CHROME'S HEADER OWNS THE TOP INSET.
 *
 * `AppHeader` owns it for the light screens, and this is the same rule for the
 * dark one: a header clears the notch, and nothing else does. Stock In and
 * Stock Out used to pad their own root by `insets.top` instead, which meant
 * the moment either screen fell back to `AppHeader` for its "Not allowed"
 * state it applied the inset twice. `bare` (the finder with no chrome, used by
 * the picker's steps) applies nothing: its screen owns that layout already.
 */

/** Finder height: 240 default, 200 compact, 320 tablet. */
export const finderHeight = (isCompact: boolean, isTablet: boolean) =>
  isTablet ? 320 : isCompact ? 200 : 240;

export const ScanChrome: React.FC<{
  title: string;
  sub: string;
  paused: boolean;
  hint: string;
  /** Shown under the dimmed finder while paused. */
  pausedReason?: string;
  onClose: () => void;
  onCode: (code: string) => void;
  onRackLabel?: (code: string) => void;
  bare?: boolean;
}> = ({
  title,
  sub,
  paused,
  hint,
  pausedReason,
  onClose,
  onCode,
  onRackLabel,
  bare,
}) => {
  const app = useAppData();
  const {color: c} = useTheme();
  const {top} = useEdges();
  const {isCompact, isTablet} = useLayout();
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
    if (!code) return;
    const now = Date.now();
    if (code === lastCode.current && now - lastAt.current < 800) return;
    lastCode.current = code;
    lastAt.current = now;
    if (pausedRef.current) return;
    if (code.startsWith('ARR-RACK:')) {
      const handler = onRackLabelRef.current;
      if (handler) handler(code);
      else app.say("That's a rack label. Scan a box.");
      return;
    }
    onCodeRef.current(code);
  };

  const ingress = useScanIngress(accept, focused && !paused);

  useEffect(() => {
    if (!ingress.useCamera || hasPermission) return;
    requestPermission();
  }, [hasPermission, ingress.useCamera, requestPermission]);

  const scanner = useCodeScanner({
    codeTypes: ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128', 'code-39', 'qr'],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) accept(value);
    },
  });

  const showCamera = ingress.useCamera && device && hasPermission;
  const translateY = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-66, 66],
  });

  const finder = (
    <View
      style={[
        styles.finder,
        {
          height: finderHeight(isCompact, isTablet),
          backgroundColor: c.scanField,
        },
      ]}>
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
        <HardwarePlate kind={ingress.kind} accent={c.white} hint={hint} />
      )}
      {ingress.useCamera ? (
        <>
          <View style={styles.vignette} />
          <View style={[styles.reticle, {borderColor: c.white}]}>
            <Animated.View
              style={[
                styles.sweep,
                {backgroundColor: c.white, transform: [{translateY}]},
              ]}
            />
          </View>
          {paused ? (
            <View style={[styles.pausedVeil, {backgroundColor: c.scanBg}]}>
              <T v="body" color="inverse">
                Camera paused
              </T>
              {pausedReason ? (
                <T v="caption" color="inverse" align="center">
                  {pausedReason}
                </T>
              ) : null}
            </View>
          ) : (
            <View style={styles.hintWrap}>
              <T v="label" color="inverse" align="center">
                {hint}
              </T>
            </View>
          )}
        </>
      ) : null}
    </View>
  );

  if (bare) return finder;

  return (
    <>
      <View style={[styles.header, {backgroundColor: c.scanBg, paddingTop: space.x2 + top}]}>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
          android_ripple={{color: c.white}}
          style={({pressed}) => [
            styles.back,
            pressed && {opacity: 0.72},
          ]}>
          <Icon name="chevron-left" size={24} color={c.white} />
        </Pressable>
        <View style={styles.headerText}>
          <T v="h2" color="inverse" numberOfLines={1}>
            {title}
          </T>
          <T v="caption" color="inverse" numberOfLines={1}>
            {sub}
          </T>
        </View>
        <Pressable
          onPress={busy ? undefined : onReload}
          disabled={busy}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={failed ? 'Retry sync' : 'Reload live data'}
          accessibilityState={{busy, disabled: busy}}
          android_ripple={{color: c.white}}
          style={({pressed}) => [
            styles.sync,
            failed && !busy && styles.syncFail,
            pressed && !busy && {opacity: 0.72},
          ]}>
          <T v="caption" color="inverse" align="center">
            {busy ? 'Syncing…' : failed ? 'Offline · tap to retry' : 'Live'}
          </T>
        </Pressable>
      </View>
      {finder}
    </>
  );
};

export const CameraOff: React.FC = () => {
  const {color: c} = useTheme();
  return (
    <View style={[styles.permBox, {backgroundColor: c.scanField}]}>
      <T v="body" color="inverse" align="center">
        Camera is off for AR Range. Turn it on in Settings.
      </T>
      <Pressable
        onPress={() => Linking.openSettings()}
        accessibilityRole="button"
        accessibilityLabel="Open system settings"
        android_ripple={{color: c.white}}
        style={({pressed}) => [
          styles.permBtn,
          {borderColor: c.white},
          pressed && {opacity: 0.72},
        ]}>
        <T v="label" color="inverse" align="center">
          Open settings
        </T>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.x3,
    paddingHorizontal: space.x4,
    paddingBottom: space.x2,
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(255,255,255,0.35)',
  },
  back: {width: 48, height: 48, alignItems: 'center', justifyContent: 'center'},
  headerText: {flex: 1, minWidth: 0},
  sync: {minHeight: 48, justifyContent: 'center', paddingHorizontal: space.x2},
  syncFail: {},
  finder: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  reticle: {width: 216, height: 132, borderWidth: 2},
  sweep: {position: 'absolute', left: 0, right: 0, height: 2, top: 65},
  hintWrap: {
    position: 'absolute',
    left: space.x4,
    right: space.x4,
    bottom: space.x3,
    alignItems: 'center',
  },
  pausedVeil: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.x1,
    paddingHorizontal: space.x5,
  },
  permBox: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.x5,
    gap: space.x3,
  },
  permBtn: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: space.x4,
    justifyContent: 'center',
  },
});