import React, {useEffect, useRef, useState} from 'react';
import {Linking, Pressable, StyleSheet, View} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';
import {useIsFocused} from '@react-navigation/native';

import {HardwarePlate} from '../../scan/HardwarePlate';
import {useScanIngress} from '../../scan/useScanIngress';
import {useScanSource} from '../../scan/ScanSourceProvider';
import {useAppData} from '../../store/AppStore';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {layout, space, slots} from '../../theme/tokens';
import {Icon} from '../Icon';
import {T} from '../T';
import {
  Card,
  FinderPlate,
  PrimaryButton,
  SearchField,
  SecondaryButton,
  Segmented,
} from '../primitives';
import {pressedStyle, rippleFor, tapLight} from '../../platform';
import {ScanTorchButton} from './ScanTorchButton';

/**
 * THE SCAN BLOCK THE STOCK FLOWS SHARE.
 *
 * `design/pages/05-staff-sheets-stock.html`, boards `Stock In` and
 * `Stock Out` (renders: `design/renders/step8/20-*.png`, `21-*.png`). It is an
 * **inset** plate on a white screen, not a full-bleed dark camera header: a
 * 320-wide plate inset by the 20 gutter, 20 radius, the torch disc 4 from its
 * top-right corner, the Camera/Gun two-up beneath it and the catalog search
 * under that. `box="bare"` drops the two rows and the plate shrinks to 120,
 * exactly as `20 — New barcode, FM` draws it.
 *
 * The top safe-area inset belongs to the child `AppHeader`, which both stock
 * screens draw above this block — the same single-owner rule as the light
 * screens. Nothing here pads the top.
 *
 * The two-up is the real scan preference (`ScanSourceProvider`), so `Gun` is
 * the same preference the picker screens and `FindScanScreen` read.
 */
export const ScanChrome: React.FC<{
  /** Barcode hint on the plate's hint pill. */
  hint: string;
  /** A panel owns the screen: the plate veils and stops reading. */
  paused: boolean;
  /** `full` = 168 with the two-up and search beneath; `bare` = 120 alone. */
  box?: 'full' | 'bare';
  /** Replaces the hint pill while paused — `Paused` on every frame. */
  pausedHint?: string;
  onCode: (code: string) => void;
  onRackLabel?: (code: string) => void;
  /** Search text, held by the screen so it survives a panel opening. */
  query: string;
  onQuery: (q: string) => void;
  /** The search field's scan glyph — the same read path as the plate. */
  onScanTap?: () => void;
}> = ({
  hint,
  paused,
  box = 'full',
  pausedHint,
  onCode,
  onRackLabel,
  query,
  onQuery,
  onScanTap,
}) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  /**
   * The permission as the OS reports it, not the boolean. `hasPermission`
   * conflates "never asked" with "refused": the first launch must ask (the
   * old launch-time request is gone), while a refusal must show the
   * Camera-off card with Open settings instead of asking again.
   */
  const [perm, setPerm] = useState<ReturnType<typeof Camera.getCameraPermissionStatus>>(
    () => Camera.getCameraPermissionStatus(),
  );

  const lastAt = useRef(0);
  const lastCode = useRef('');
  const [lit, setLit] = useState(false);

  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const onRackLabelRef = useRef(onRackLabel);
  onRackLabelRef.current = onRackLabel;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const accept = (raw: string) => {
    const code = raw.trim();
    if (!code) return;
    const now = Date.now();
    // The same 800 ms guard the old chrome carried: a gun fires the same
    // label twice and a camera re-reads a resting barcode.
    if (code === lastCode.current && now - lastAt.current < 800) return;
    lastCode.current = code;
    lastAt.current = now;
    if (pausedRef.current) return;
    if (code.startsWith('ARR-RACK:')) {
      const handler = onRackLabelRef.current;
      if (handler) handler(code);
      else app.say("That's a rack label. Scan an item.");
      return;
    }
    onCodeRef.current(code);
  };

  const acceptRef = useRef(accept);
  acceptRef.current = accept;
  const ingress = useScanIngress(c => acceptRef.current(c), focused && !paused);

  // The launch-time permission request is gone, so this screen asks on
  // mount when the OS has never been asked. A refusal is never re-asked —
  // the plate shows the Camera-off card with Open settings instead.
  useEffect(() => {
    if (Camera.getCameraPermissionStatus() !== 'not-determined') return;
    let live = true;
    void requestPermission().then(() => {
      if (live) setPerm(Camera.getCameraPermissionStatus());
    });
    return () => {
      live = false;
    };
  }, [requestPermission]);

  const scanner = useCodeScanner({
    codeTypes: ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128', 'code-39', 'qr'],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) accept(value);
    },
  });

  if (!ingress.useCamera) {
    // The gun wins, so there is no camera to pause or torch: the plate
    // carries the hardware card instead, as it always has.
    return (
      <View style={styles.root}>
        <View style={styles.plateBox}>
          <HardwarePlate kind={ingress.kind} accent={color.white} hint={hint} />
        </View>
        {box === 'bare' ? null : <SourceRow gun />}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.plateBox,
          {
            // The plate owns the geometry: explicit height, radius + clip,
            // dark plate colour. The Camera fills it as FinderPlate's first
            // layer (above this background, below reticle/hint) — never as
            // a preceding sibling under the plate's opaque body. Round 3 #3.
            height: box === 'bare' ? slots.finderStaffBare : slots.finderStaff,
            backgroundColor: color.scanField,
          },
        ]}>
        <FinderPlate
          size="staff"
          height={box === 'bare' ? slots.finderStaffBare : slots.finderStaff}
          hint={paused ? pausedHint ?? 'Paused' : hint}
          hintIcon={paused ? 'pause' : 'scan-line'}
          state={paused ? 'paused' : 'live'}
          camera={
            device && hasPermission ? (
              <Camera
                style={StyleSheet.absoluteFill}
                device={device}
                isActive={focused && !paused}
                torch={lit ? 'on' : 'off'}
                codeScanner={scanner}
              />
            ) : (
              <CameraOff />
            )
          }
        />
        <ScanTorchButton lit={lit} onToggle={() => setLit(v => !v)} />
        {/*
          Device-only readout: permission, resolved source, camera device and
          the isActive gate — the four links in "no preview", in order.
        */}
        {__DEV__ ? (
          <View pointerEvents="none" style={styles.devOverlay}>
            <T v="caption" color="inverse" numberOfLines={1}>
              {`perm:${perm} src:${ingress.kind} dev:${device ? 'y' : 'n'} active:${
                focused && !paused ? 'y' : 'n'
              }`}
            </T>
          </View>
        ) : null}
      </View>
      {box === 'bare' ? null : (
        <>
          <SourceRow gun={false} />
          <SearchField
            value={query}
            onChange={onQuery}
            placeholder="Search catalog"
            onScan={onScanTap}
          />
        </>
      )}
    </View>
  );
};

/** Camera / Gun, wired to the scan preference the whole app shares. */
const SourceRow: React.FC<{gun: boolean}> = ({gun}) => {
  const source = useScanSource();
  return (
    <Segmented
      variant="pills"
      value={gun ? 'gun' : 'camera'}
      options={[
        {label: 'Camera', value: 'camera'},
        {label: 'Gun', value: 'gun'},
      ]}
      onChange={v => {
        source.setPreference(v === 'gun' ? 'hardware' : 'camera');
        tapLight();
      }}
    />
  );
};

/** Camera permission refused — the plate keeps its frame and its reticle. */
export const CameraOff: React.FC = () => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.permBox}>
      <T v="body" color="inverse" align="center">
        Camera is off for AR Range. Turn it on in Settings.
      </T>
      <Pressable
        onPress={() => Linking.openSettings()}
        accessibilityRole="button"
        accessibilityLabel="Open system settings"
        android_ripple={rippleFor('pill', color.paper)}
        style={state => [styles.permBtn, pressedStyle('pill')(state)]}>
        <T v="label" color="inverse" align="center">
          Open settings
        </T>
      </Pressable>
    </View>
  );
};

/**
 * The camera-off CARD — `17 — Camera off` in
 * `design/pages/06-staff-inventory.html` (render:
 * `design/renders/step9/17-camera-off.png`).
 *
 * `CameraOff` above is the overlay the stock flows draw ON the dark plate; the
 * Find scanner replaces the plate entirely when the permission is refused, so
 * it draws the same explanation on white: the 66 disc with a crossed camera,
 * the title, the caption, then `Open settings` and `Use gun` as two 56 pills.
 */
type CameraOffCardProps = {
  title: string;
  body: string;
  useGunLabel: string;
  onUseGun: () => void;
};

export const CameraOffCard: React.FC<CameraOffCardProps> = ({
  title,
  body,
  useGunLabel,
  onUseGun,
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card gapless>
      <View style={styles.offCard}>
        <View style={styles.offDisc}>
          <Icon name="camera-off" size={slots.emptyIcon} color={color.ink} />
        </View>
        <T v="h3" align="center">
          {title}
        </T>
        <T v="caption" color="secondary" align="center">
          {body}
        </T>
        <View style={styles.offActions}>
          <PrimaryButton label="Open settings" onPress={() => Linking.openSettings()} />
          <SecondaryButton label={useGunLabel} icon="bluetooth" onPress={onUseGun} />
        </View>
      </View>
    </Card>
  );
};

const makeStyles = (color: Colors) => ({
  root: {gap: layout.scanRowGap},
  /** The plate box: inset by the 20 gutter, 20 radius, clipped. */
  plateBox: {borderRadius: 20, overflow: 'hidden' as const},
  permBox: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: space.x5,
    gap: space.x3,
    backgroundColor: color.scanField,
  },
  permBtn: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.paper,
    paddingHorizontal: space.x4,
    justifyContent: 'center' as const,
  },
  /** Dev-only scan-state readout, top-left of the plate, never interactive. */
  devOverlay: {
    position: 'absolute' as const,
    top: space.x2,
    left: space.x3,
    backgroundColor: color.scanField,
    paddingHorizontal: space.x2,
    borderRadius: 6,
  },
  /** `17 — Camera off`: the card's own 8/12 padded column. */
  offCard: {paddingVertical: space.x2, gap: space.x3, alignItems: 'center' as const},
  offDisc: {
    width: slots.emptyDisc,
    height: slots.emptyDisc,
    borderRadius: slots.emptyDisc / 2,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  offActions: {alignSelf: 'stretch' as const, gap: space.x2},
});
