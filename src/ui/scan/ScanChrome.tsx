import React, {useEffect, useRef, useState} from 'react';
import {Linking, Pressable, StyleSheet, TextInput, View} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';
import {useIsFocused} from '@react-navigation/native';

import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {layout, space, slots} from '../../theme/tokens';
import {Icon} from '../Icon';
import {T} from '../T';
import {
  Card,
  FinderPlate,
  PrimaryButton,
  SearchField,
} from '../primitives';
import {pressedStyle, rippleFor} from '../../platform';
import {ScanTorchButton} from './ScanTorchButton';

/**
 * THE SCAN BLOCK THE STOCK FLOWS SHARE.
 *
 * `design/pages/05-staff-sheets-stock.html`, boards `Stock In` and
 * `Stock Out` (renders: `design/renders/step8/20-*.png`, `21-*.png`). It is an
 * **inset** plate on a white screen, not a full-bleed dark camera header: a
 * 320-wide plate inset by the 20 gutter, 20 radius, the torch disc 4 from its
 * top-right corner and the catalog search under it. `box="bare"` drops the
 * search and the plate shrinks to 120, exactly as `20 — New barcode, FM`
 * draws it.
 *
 * The top safe-area inset belongs to the child `AppHeader`, which both stock
 * screens draw above this block — the same single-owner rule as the light
 * screens. Nothing here pads the top.
 */
export const ScanChrome: React.FC<{
  /** Barcode hint on the plate's hint pill. */
  hint: string;
  /** A panel owns the screen: the plate veils and stops reading. */
  paused: boolean;
  /** `full` = 168 with the search beneath; `bare` = 120 alone. */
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
  /** Handed to the search field so a caller can focus it. See `SearchField`. */
  searchRef?: React.RefObject<TextInput>;
  /** The field gained or lost the caret — what swaps the stock body's list. */
  onSearchFocus?: (focused: boolean) => void;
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
  searchRef,
  onSearchFocus,
}) => {
  const app = useAppData();
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();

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
    // The same 800 ms guard the old chrome carried: the camera re-reads
    // a resting barcode.
    if (code === lastCode.current && now - lastAt.current < 800) return;
    lastCode.current = code;
    lastAt.current = now;
    if (pausedRef.current) return;
    if (code.startsWith('INW-RACK:')) {
      const handler = onRackLabelRef.current;
      if (handler) handler(code);
       else app.say(tr('rackLabelScanItem'));
      return;
    }
    onCodeRef.current(code);
  };

  const acceptRef = useRef(accept);
  acceptRef.current = accept;

  // The launch-time permission request is gone, so this screen asks on
  // mount when the OS has never been asked. A refusal is never re-asked —
  // the plate shows the Camera-off card with Open settings instead. The answer
  // is no longer printed on the plate: it was a development-only readout drawn
  // over the live preview, and on a device that line is the first thing anyone
  // sees with the camera on.
  useEffect(() => {
    if (Camera.getCameraPermissionStatus() !== 'not-determined') return;
    void requestPermission();
  }, [requestPermission]);

  const scanner = useCodeScanner({
    codeTypes: ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128', 'code-39', 'qr'],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) accept(value);
    },
  });

  const plateHeight = box === 'bare' ? slots.finderStaffBare : slots.finderStaff;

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
            height: plateHeight,
            backgroundColor: color.scanField,
          },
        ]}>
        <>
          <FinderPlate
            size="staff"
            height={plateHeight}
             hint={paused ? pausedHint ?? tr('pausedWord') : hint}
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
        </>
      </View>
      {/*
        The catalog search sits under the plate in `full`. There used to be a
        Camera/Gun source switch beside it; the gun is gone, so the camera is
        the only source and the switch with it.
      */}
      {box === 'bare' ? null : (
        <SearchField
          value={query}
          onChange={onQuery}
           placeholder={tr('searchCatalog')}
          onScan={onScanTap}
          inputRef={searchRef}
          onFocusChange={onSearchFocus}
        />
      )}
    </View>
  );
};

/** Camera permission refused — the plate keeps its frame and its reticle. */
export const CameraOff: React.FC = () => {
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.permBox}>
      <T v="body" color="inverse" align="center">
        {tr('cameraOffForApp')}
      </T>
      <Pressable
        onPress={() => Linking.openSettings()}
        accessibilityRole="button"
         accessibilityLabel={tr('openSystemSettings')}
        android_ripple={rippleFor('pill', color.paper)}
        style={state => [styles.permBtn, pressedStyle('pill')(state)]}>
        <T v="label" color="inverse" align="center">
          {tr('openSettings')}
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
 * the title, the caption, then `Open settings` as one 56 pill.
 */
type CameraOffCardProps = {
  title: string;
  body: string;
};

export const CameraOffCard: React.FC<CameraOffCardProps> = ({title, body}) => {
  const tr = useStrings();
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
           <PrimaryButton label={tr('openSettings')} onPress={() => Linking.openSettings()} />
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
