import React from 'react';
import * as L from 'lucide-react-native';

import {useColors} from '../theme';

/**
 * Icon wrapper (DESIGN SYSTEM v2, Part C). SVG via lucide-react-native
 * (uses the already-installed react-native-svg; no native change).
 *
 * Icons never appear without a text label except: back, close, bell,
 * chevron, and the five Problem glyphs on picker screens (which have
 * a word under them).
 */
export const iconNames = [
  'plus',
  'search',
  'bell',
  'printer',
  'scan-line',
  'qr-code',
  'chevron-right',
  'chevron-left',
  'x',
  'check',
  'minus',
  'alert-triangle',
  'package',
  'boxes',
  'archive',
  'user',
  'users',
  'settings',
  'log-out',
  'refresh-cw',
  'camera',
  'mic',
  'play',
  'square',
  'arrow-down-to-line',
  'arrow-up-from-line',
  'clipboard-list',
  'inbox',
  'history',
  'map-pin',
  'image',
  'moon',
  'sun',
  'globe',
  'info',
  // Added in Step 2 after checking the rendered frames. `arrow-left`,
  // `check-circle` was proposed at the same time and deliberately NOT added:
  // no frame shows a circled check.
  'home',
  'more-horizontal',
  'wifi-off',
  'shopping-cart',
  'flag',
  'rotate-ccw',
  'bluetooth',
  'camera-off',
  'trash-2',
  'send',
  'pause',
  'flashlight',
  'check-check',
  'volume-2',
  // Added in Step 6 — see the map below.
  'eye',
  'eye-off',
  'warehouse',
  'tag',
  'badge-check',
  'undo-2',
  'arrow-right-left',
  'circle-alert',
  'circle-check',
  'circle-x',
  'copy',
  'clock',
  'lock',
  // Step 9a, off the `06-staff-inventory` frames: `9 — Rack detail` and
  // `28 — Adjust stock` both draw a pencil, and the zone field on
  // `10 — New rack` is a select with a chevron-down — which is exactly what
  // the earlier note above said no frame showed.
  'pencil',
  'chevron-down',
  // Step 9b, off the `06-staff-inventory` renders for screens 13–19 and
  // 25–27: the barcode glyph on the item header (`14 — Item detail`), the
  // key disc that opens Reset password and the envelope meta on `26 — User
  // detail`, the user-plus on `25 — Users` and the person-with-a-cross on its
  // empty frame.
  'barcode',
  'key-round',
  'mail',
  'user-plus',
  'user-x',
] as const;

export type IconName = (typeof iconNames)[number];

const anyL = L as unknown as Record<string, React.ComponentType<any>>;

const resolve = (...keys: string[]) => {
  for (const k of keys) {
    if (anyL[k]) return anyL[k];
  }
  return anyL.Info;
};

const map: Record<IconName, React.ComponentType<any>> = {
  plus: resolve('Plus'),
  search: resolve('Search'),
  bell: resolve('Bell'),
  printer: resolve('Printer'),
  'scan-line': resolve('ScanLine'),
  'qr-code': resolve('QrCode'),
  'chevron-right': resolve('ChevronRight'),
  'chevron-left': resolve('ChevronLeft'),
  x: resolve('X'),
  check: resolve('Check'),
  minus: resolve('Minus'),
  'alert-triangle': resolve('TriangleAlert', 'AlertTriangle'),
  package: resolve('Package'),
  boxes: resolve('Boxes'),
  archive: resolve('Archive'),
  user: resolve('User'),
  users: resolve('Users'),
  settings: resolve('Settings'),
  'log-out': resolve('LogOut'),
  'refresh-cw': resolve('RefreshCw', 'RefreshCcw'),
  camera: resolve('Camera'),
  mic: resolve('Mic'),
  play: resolve('Play'),
  square: resolve('Square'),
  'arrow-down-to-line': resolve('ArrowDownToLine'),
  'arrow-up-from-line': resolve('ArrowUpFromLine'),
  'clipboard-list': resolve('ClipboardList'),
  inbox: resolve('Inbox'),
  history: resolve('History'),
  'map-pin': resolve('MapPin'),
  image: resolve('Image'),
  moon: resolve('Moon'),
  sun: resolve('Sun'),
  globe: resolve('Globe'),
  info: resolve('Info'),
  // Tab bar: the design draws a house for Home and three dots for More.
  home: resolve('House', 'Home'),
  'more-horizontal': resolve('Ellipsis', 'MoreHorizontal'),
  'wifi-off': resolve('WifiOff'),
  'shopping-cart': resolve('ShoppingCart'),
  'flag': resolve('Flag'),
  'rotate-ccw': resolve('RotateCcw'),
  // Added in Step 5b after checking the rendered picker frames: the gun
  // card, camera-off card, voice rows, kind pills and send pills each draw
  // one of these six glyphs.
  'bluetooth': resolve('Bluetooth'),
  'camera-off': resolve('CameraOff'),
  'trash-2': resolve('Trash2', 'Trash'),
  'send': resolve('Send'),
  'pause': resolve('Pause'),
  'flashlight': resolve('Flashlight'),
  'check-check': resolve('CheckCheck', 'Check'),
  'volume-2': resolve('Volume2', 'Volume'),
  // Added in Step 6 after checking the 04-shared renders against pixels: the
  // sign-in eye, the warehouse disc on splash/login, the notification kind
  // discs (tag, badge, undo, swap), the circled status glyphs, the error
  // copy glyph and the login/settings banners (clock, lock).
  'eye': resolve('Eye'),
  'eye-off': resolve('EyeOff', 'Eye'),
  'warehouse': resolve('Warehouse', 'House'),
  'tag': resolve('Tag'),
  'badge-check': resolve('BadgeCheck', 'Check'),
  'undo-2': resolve('Undo2', 'RotateCcw'),
  'arrow-right-left': resolve('ArrowRightLeft', 'ArrowLeftRight'),
  'circle-alert': resolve('CircleAlert', 'AlertCircle'),
  'circle-check': resolve('CircleCheck', 'CheckCircle'),
  'circle-x': resolve('CircleX', 'XCircle'),
  'copy': resolve('Copy', 'Square'),
  'clock': resolve('Clock'),
  'lock': resolve('Lock'),
  pencil: resolve('Pencil'),
  'chevron-down': resolve('ChevronDown'),
  barcode: resolve('Barcode'),
  'key-round': resolve('KeyRound'),
  mail: resolve('Mail'),
  'user-plus': resolve('UserPlus'),
  'user-x': resolve('UserX'),
};

/**
 * Icon sizes permitted by the design (design/pages, `size` block):
 * 20 for everything, 22 for tab-bar icons, 32 for empty-state glyphs.
 * 24 is retained for callers that still pass it; no screen uses it.
 *
 * Measured on the Components and states board: every glyph is 20 x 20 with a
 * **1.75** stroke. The default is therefore 20, not 24.
 *
 * Step 4 adds the three small sizes the board actually draws: 28 for the
 * empty-state disc glyph, 16 for the field error glyph, 14 for live/sync
 * glyphs and the photo frame's camera badge.
 */
export type IconSize = 14 | 16 | 20 | 22 | 24 | 28 | 32;

/** Stroke weight the design draws every glyph at. */
export const ICON_STROKE = 1.75;

export const Icon: React.FC<{
  name: IconName;
  size?: IconSize;
  color?: string;
}> = ({name, size = 20, color}) => {
  const c = useColors();
  const Cmp = map[name];
  return <Cmp size={size} color={color ?? c.ink} strokeWidth={ICON_STROKE} />;
};
