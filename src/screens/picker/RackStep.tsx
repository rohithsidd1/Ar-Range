import React, {useEffect, useRef, useState} from 'react';
import {Linking, Pressable, StyleSheet, View} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';
import {useIsFocused} from '@react-navigation/native';

import {useScanSource} from '../../scan/ScanSourceProvider';
import {useScanIngress} from '../../scan/useScanIngress';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {pressFeedback} from '../../platform/press';
import {tapLight} from '../../platform/haptics';
import {BottomBar, Field, Pill, PrimaryButton, RoundButton} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {Icon} from '../../ui/Icon';
import {T} from '../../ui/T';
import type {SheetLine} from '../../store/types';
import type {RackBannerState} from './shared';

export type RackStepProps = {
  line: SheetLine;
  rackBanner: RackBannerState;
  devCode: string;
  setDevCode: (s: string) => void;
  onRackToken: (payload: string) => void;
  onCode: (code: string) => void;
  onDevGo: () => void;
  onClearBanner: () => void;
};

/**
 * Finder plate — the dark rounded plate with corner marks, scan line,
 * torch button and hint pill. Camera-only; gun and permission-denied get
 * their own cards below.
 */
export const PickerFinder: React.FC<{
  hint: string;
  paused: boolean;
  pausedLabel: string;
  onRackToken: (p: string) => void;
  onCode: (c: string) => void;
}> = ({hint, paused, pausedLabel, onRackToken, onCode}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {finder} = useLayout();
  // The reticle is measured, not derived: 216 x 132 with 24 px arms on the
  // phone frames, 200 x 80 with 26 px arms in `30 — Scan rack, landscape`,
  // where a 272-tall plate is mostly empty and the marks sit in a letterbox.
  const arm = {width: finder.corner, height: finder.corner};
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const [torch, setTorch] = useState(false);

  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const onRackRef = useRef(onRackToken);
  onRackRef.current = onRackToken;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (hasPermission) return;
    requestPermission();
  }, [hasPermission, requestPermission]);

  const accept = (raw: string) => {
    const code = raw.trim();
    if (!code || pausedRef.current) return;
    if (code.startsWith('ARR-RACK:')) {
      onRackRef.current(code);
      return;
    }
    onCodeRef.current(code);
  };
  const lastAt = useRef(0);
  const lastCode = useRef('');
  const acceptDedup = (raw: string) => {
    const code = raw.trim();
    if (!code) return;
    const now = Date.now();
    if (code === lastCode.current && now - lastAt.current < 800) return;
    lastCode.current = code;
    lastAt.current = now;
    accept(code);
  };

  const ingress = useScanIngress(acceptDedup, focused && !paused);
  const scanner = useCodeScanner({
    codeTypes: ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128', 'code-39', 'qr'],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) acceptDedup(value);
    },
  });
  const showCamera = ingress.useCamera && device && hasPermission;

  return (
    <View
      style={[
        styles.finder,
        {
          height: finder.height,
          backgroundColor: color.scanBg,
        },
      ]}>
      {showCamera ? (
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={focused && !paused}
          codeScanner={scanner}
          torch={torch ? 'on' : 'off'}
        />
      ) : null}
      <View style={styles.vignette} />
      <View
        style={[
          styles.reticle,
          {width: finder.reticleWidth, height: finder.reticleHeight},
        ]}>
        <View style={[styles.corner, styles.cornerTL, arm]} />
        <View style={[styles.corner, styles.cornerTR, arm]} />
        <View style={[styles.corner, styles.cornerBL, arm]} />
        <View style={[styles.corner, styles.cornerBR, arm]} />
        {!paused ? <View style={styles.scanLine} /> : null}
      </View>
      <View style={styles.torchWrap}>
        <RoundButton
          icon="flashlight"
          onPress={() => {
            setTorch(t => !t);
            tapLight();
          }}
          label="Torch"
          onInk
        />
      </View>
      {paused ? (
        <View style={[styles.pausedVeil, {backgroundColor: color.scanBg}]}>
          <View style={styles.pausedPill}>
            <Icon name="pause" size={20} color={color.onInk} />
            <T v="btn" scale="picker" color="inverse" numberOfLines={1}>
              {pausedLabel}
            </T>
          </View>
        </View>
      ) : (
        <View style={styles.hintWrap}>
          <View style={styles.hintPill}>
            <Icon name="scan-line" size={20} color={color.onInk} />
            <T v="btn" scale="picker" color="inverse" numberOfLines={1}>
              {hint}
            </T>
          </View>
        </View>
      )}
      {!ingress.useCamera && !showCamera ? (
        <View style={styles.hintWrap}>
          <View style={styles.hintPill}>
            <Icon name="scan-line" size={20} color={color.onInk} />
            <T v="btn" scale="picker" color="inverse" numberOfLines={1}>
              {hint}
            </T>
          </View>
        </View>
      ) : null}
    </View>
  );
};

export const RackStep = ({
  line,
  rackBanner,
  devCode,
  setDevCode,
  onRackToken,
  onCode,
  onDevGo,
  onClearBanner,
}: RackStepProps) => {
  const {color} = useTheme();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  const press = pressFeedback('pill', color.divider);
  const scan = useScanSource();
  const {hasPermission} = useCameraPermission();
  const gun = scan.preference === 'hardware';
  const cameraOff = !gun && !hasPermission;
  const wrong = rackBanner != null;

  const sourceSwitch = (
    <View style={styles.sourceRow}>
      <View style={styles.sourceCell}>
        <PrimaryButton
          label={tr('cameraTitle')}
          onPress={() => {
            scan.setPreference('camera');
            tapLight();
          }}
          variant={gun ? 'outline' : 'solid'}
          picker
        />
      </View>
      <View style={styles.sourceCell}>
        <PrimaryButton
          label={tr('gunTitle')}
          onPress={() => {
            scan.setPreference('hardware');
            tapLight();
          }}
          variant={gun ? 'solid' : 'outline'}
          picker
        />
      </View>
    </View>
  );

  return (
    <View style={styles.stepBody}>
      {wrong && rackBanner ? (
        <View style={styles.wrongCard}>
          <View style={styles.wrongHead}>
            <View style={[styles.wrongDisc, {backgroundColor: color.tint.red}]}>
              <Icon name="x" size={20} color={color.statusText.red} />
            </View>
            <T v="h3" scale="picker" color="bad" numberOfLines={1}>
              {tr('wrongRack')}
            </T>
          </View>
          <View style={styles.divider} />
          <View style={styles.wrongCols}>
            <View style={styles.wrongCol}>
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {tr('youScanned')}
              </T>
              {rackBanner.scanned ? (
                <View style={[styles.scannedPill, {borderColor: color.statusText.red}]}>
                  <T v="code" scale="picker" color="bad" align="center" numberOfLines={1}>
                    {rackBanner.scanned}
                  </T>
                </View>
              ) : (
                <T v="body" scale="picker" color="secondary" numberOfLines={2}>
                  {tr('rackNotHere')}
                </T>
              )}
            </View>
            <View style={styles.wrongCol}>
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {tr('goToWord')}
              </T>
              <View style={[styles.scannedPill, {borderColor: color.ink}]}>
                <T v="code" scale="picker" align="center" numberOfLines={1}>
                  {line.rackCode}
                </T>
              </View>
            </View>
          </View>
        </View>
      ) : null}
      {gun ? (
        <View style={styles.modeCard}>
          <View style={[styles.gunDisc, {backgroundColor: color.ink}]}>
            <Icon name="bluetooth" size={20} color={color.onInk} />
          </View>
          <View style={styles.gunTitleRow}>
            <T v="h2" scale="picker" numberOfLines={1}>
              {tr('gunTitle')}
            </T>
            <Pill text={tr('liveWord')} tone="ok" />
          </View>
          <T v="body" scale="picker" color="secondary" align="center" numberOfLines={1}>
            {tr('pressTrigger')}
          </T>
        </View>
      ) : cameraOff ? (
        <View style={styles.modeCard}>
          <View style={styles.offDisc}>
            <Icon name="camera-off" size={28} color={color.ink} />
          </View>
          <T v="h2" scale="picker" align="center" numberOfLines={2}>
            {tr('cameraOffTitle')}
          </T>
          <T v="body" scale="picker" color="secondary" align="center" numberOfLines={1}>
            {tr('turnItOn')}
          </T>
          <View style={styles.modeBtns}>
            <PrimaryButton
              label={tr('openSettingsBtn')}
              onPress={() => void Linking.openSettings()}
              picker
            />
            <PrimaryButton
              label={tr('useGun')}
              onPress={() => {
                scan.setPreference('hardware');
                tapLight();
              }}
              variant="outline"
              picker
            />
          </View>
        </View>
      ) : (
        <PickerFinder
          hint={tr('scanRack')}
          paused={wrong}
          pausedLabel={tr('pausedWord')}
          onRackToken={onRackToken}
          onCode={onCode}
        />
      )}
      {wrong ? (
        <T v="caption" scale="picker" color="secondary" align="center" numberOfLines={1}>
          {tr('buzzesNote')}
        </T>
      ) : null}
      {__DEV__ && !wrong ? (
        <View style={styles.devRow}>
          <View style={styles.devInput}>
            <Field
              label={tr('typeRackCode')}
              value={devCode}
              testID="rack-code-input"
              onChangeText={setDevCode}
              autoCapitalize="characters"
              placeholder="B-12"
            />
          </View>
          <Pressable
            onPress={onDevGo}
            accessibilityRole="button"
            accessibilityLabel={tr('go')}
            android_ripple={press.android_ripple}
            style={s => [styles.devGo, press.style(s)]}>
            <T v="btn" scale="picker" align="center" numberOfLines={1}>
              {tr('go')}
            </T>
          </Pressable>
        </View>
      ) : null}
      {wrong ? (
        <BottomBar>
          <PrimaryButton
            label={tr('scanAgain')}
            icon="scan-line"
            onPress={() => {
              tapLight();
              onClearBanner();
            }}
            picker
          />
        </BottomBar>
      ) : (
        sourceSwitch
      )}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  stepBody: {gap: space.x3, paddingBottom: space.x2},
  finder: {
    borderRadius: 20,
    overflow: 'hidden' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  reticle: {justifyContent: 'center' as const},
  corner: {
    position: 'absolute' as const,
    borderColor: color.onInk,
  },
  cornerTL: {top: 0, left: 0, borderTopWidth: 2, borderLeftWidth: 2},
  cornerTR: {top: 0, right: 0, borderTopWidth: 2, borderRightWidth: 2},
  cornerBL: {bottom: 0, left: 0, borderBottomWidth: 2, borderLeftWidth: 2},
  cornerBR: {bottom: 0, right: 0, borderBottomWidth: 2, borderRightWidth: 2},
  scanLine: {height: 2, backgroundColor: color.onInk},
  torchWrap: {position: 'absolute' as const, top: space.x2, right: space.x2},
  hintWrap: {
    position: 'absolute' as const,
    left: space.x4,
    right: space.x4,
    bottom: space.x3,
    alignItems: 'center' as const,
  },
  hintPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    borderWidth: 1,
    borderColor: color.onInk,
    borderRadius: 999,
    minHeight: 32,
    paddingHorizontal: space.x3,
  },
  pausedVeil: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  pausedPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    borderWidth: 1,
    borderColor: color.onInk,
    borderRadius: 999,
    minHeight: 32,
    paddingHorizontal: space.x3,
  },
  wrongCard: {
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 20,
    padding: space.x4,
    gap: space.x3,
  },
  wrongHead: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  wrongDisc: {width: 40, height: 40, borderRadius: 20, alignItems: 'center' as const, justifyContent: 'center' as const},
  divider: {height: 1, backgroundColor: color.divider},
  wrongCols: {flexDirection: 'row' as const, gap: space.x3},
  wrongCol: {flex: 1, minWidth: 0, gap: space.x2},
  scannedPill: {
    borderWidth: 2,
    borderRadius: 999,
    minHeight: 52,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: space.x4,
  },
  modeCard: {
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 20,
    padding: space.x5,
    gap: space.x3,
    alignItems: 'center' as const,
  },
  gunDisc: {width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, justifyContent: 'center' as const},
  gunTitleRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
  offDisc: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: color.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  modeBtns: {alignSelf: 'stretch' as const, gap: space.x3},
  sourceRow: {flexDirection: 'row' as const, gap: space.x3},
  sourceCell: {flex: 1, minWidth: 0},
  devRow: {
    flexDirection: 'row' as const,
    gap: space.x2,
    paddingVertical: space.x2,
    alignItems: 'flex-end' as const,
  },
  devInput: {flex: 1, minWidth: 0},
  devGo: {
    minHeight: 60,
    minWidth: 60,
    borderWidth: 1,
    borderColor: color.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: space.x3,
  },
});
