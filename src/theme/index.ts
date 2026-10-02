import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  Platform,
  StyleSheet,
  useColorScheme as useOsScheme,
  type TextStyle,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Imported from the leaf module, not the `../platform` barrel: the barrel
// re-exports `sheet.tsx`, which imports `ui/T`, which imports this file.
// A barrel import here would be a cycle.
import {androidTextMetrics} from '../platform/scroll';

export * from './tokens';

import {
  badge as badgeTokens,
  mono,
  onInk as onInkTokens,
  scrim as scrimToken,
  status as statusTokens,
  type Scale,
  type TypeWeight,
  typeForScale,
} from './tokens';

export type Scheme = 'light' | 'dark';

/**
 * The palette shape. Declared explicitly rather than inferred from `light`, so
 * that `dark` is checked against the same contract instead of being widened.
 */
export interface Colors {
  ground: string;
  surface: string;
  paper: string;
  ink: string;
  onInk: string;
  accent: string;
  accent600: string;
  accent700: string;
  accent800: string;
  accent100: string;
  divider: string;
  hairline: string;
  white: string;
  scanBg: string;
  scanField: string;
  scanOut: string;
  scanIn: string;
  n200: string;
  n300: string;
  n400: string;
  n600: string;
  n700: string;
  n800: string;
  n100: string;
  n900: string;
  sunken: string;
  fill: {green: string; orange: string; red: string};
  /** Status text colours. The export declares a dark value for every one. */
  statusText: {red: string; green: string; amber: string; blue: string; grey: string};
  /**
   * Status *icon/glyph* tones. The export declares `amber.icon` separately
   * from `amber.text` because amber text is deliberately darkened for
   * legibility, while amber graphics (the fill gauge) use the pure tone.
   */
  statusIcon: {red: string; green: string; amber: string; blue: string; grey: string};
  /** Status tag fills. Status tags are tint-filled, not solid. */
  tint: {red: string; green: string; amber: string; blue: string; grey: string};
  /** Notification count badge. */
  badgeAlert: string;
  /** Modal scrim behind the bottom sheet. */
  scrim: string;
}

/**
 * The Round 5 palette. Monochrome chrome: cards and the page share the white
 * surface and are separated by 1 px borders, never by fill or shadow. Colour
 * appears only as a status tint.
 *
 * `ground` and `paper` are both white by design — do not "fix" that.
 */
export const light: Colors = {
  ground: mono.surface,
  surface: mono.sunken,
  paper: mono.surface,
  ink: mono.ink,
  onInk: onInkTokens.text,
  /** The design has no brand accent. `accent` is the alert/destructive red. */
  accent: statusTokens.red.text,
  accent600: statusTokens.red.text,
  accent700: statusTokens.red.text,
  accent800: statusTokens.red.text,
  accent100: statusTokens.red.tint,
  divider: mono.border,
  hairline: mono.border,
  white: mono.white,
  scanBg: mono.cameraPlate,
  scanField: '#1F1F1F',
  scanOut: statusTokens.red.text,
  scanIn: mono.white,
  n200: mono.track,
  n300: mono.border,
  n400: mono.border,
  n600: mono.muted,
  n700: mono.textSecondary,
  n800: mono.textSecondary,
  n100: mono.sunken,
  n900: mono.ink,
  sunken: mono.sunken,
  fill: {
    green: statusTokens.green.text,
    orange: statusTokens.amber.text,
    red: statusTokens.red.text,
  },
  statusText: {
    red: statusTokens.red.text,
    green: statusTokens.green.text,
    amber: statusTokens.amber.text,
    blue: statusTokens.blue.text,
    grey: statusTokens.grey.text,
  },
  statusIcon: {
    red: statusTokens.red.text,
    green: statusTokens.green.text,
    amber: statusTokens.amber.icon,
    blue: statusTokens.blue.text,
    grey: statusTokens.grey.text,
  },
  tint: {
    red: statusTokens.red.tint,
    green: statusTokens.green.tint,
    amber: statusTokens.amber.tint,
    blue: statusTokens.blue.tint,
    grey: statusTokens.grey.tint,
  },
  badgeAlert: badgeTokens.alert,
  scrim: scrimToken,
};

/**
 * Dark tokens are declared in the export but have no dark-mode screens yet
 * (the designer's note: "tokens only for now; no dark screens yet"). Values
 * are taken verbatim from that block so the palettes are ready when they are.
 */
export const dark: Colors = {
  ground: '#0E0E0E',
  surface: '#1F1F1F',
  paper: '#161616',
  ink: '#F2F2F2',
  onInk: '#0E0E0E',
  accent: '#FF8A80',
  accent600: '#FF8A80',
  accent700: '#FF8A80',
  accent800: '#FF8A80',
  accent100: '#3A1A1A',
  divider: '#2A2A2A',
  hairline: '#2A2A2A',
  white: '#0E0E0E',
  scanBg: '#0E0E0E',
  scanField: '#1F1F1F',
  scanOut: '#FF8A80',
  scanIn: '#0E0E0E',
  n200: '#2A2A2A',
  n300: '#2A2A2A',
  n400: '#3A3A3A',
  n600: '#8A8A8A',
  n700: '#B8B8B8',
  n800: '#B8B8B8',
  n100: '#1F1F1F',
  n900: '#F2F2F2',
  sunken: '#0E0E0E',
  fill: {
    green: '#81C784',
    orange: '#FFC46B',
    red: '#FF8A80',
  },
  statusText: {
    red: '#FF8A80',
    green: '#81C784',
    amber: '#FFC46B',
    blue: '#8AB4F8',
    grey: '#BDBDBD',
  },
  statusIcon: {
    red: '#FF8A80',
    green: '#81C784',
    amber: '#FFB74D',
    blue: '#8AB4F8',
    grey: '#BDBDBD',
  },
  tint: {
    red: '#3A1A1A',
    green: '#13301A',
    amber: '#3A2A0F',
    blue: '#172A4A',
    grey: '#262626',
  },
  badgeAlert: '#EF5350',
  scrim: 'rgba(0,0,0,0.60)',
};

export const color = light;
export const palettes: Record<Scheme, Colors> = {light, dark};

/**
 * Semantic aliases over the raw palettes. Both palettes are kept;
 * screens and primitives must read through these, never raw hex.
 *
 * Rule: `text.secondary` may only be used at >= 13pt; never grey text
 * on a grey surface below 4.5:1 (asserted in
 * `src/theme/__tests__/contrast.test.ts`).
 */
export const semantic = (c: Colors) => ({
  text: {
    primary: c.ink,
    secondary: c.n700,
    inverse: c.onInk,
  },
  surface: {
    ground: c.ground,
    card: c.paper,
    /** sunken in light, n900 in dark. */
    sunken: c.sunken,
  },
  border: {
    default: c.divider,
    strong: c.ink,
  },
  status: {
    /** Direction IN is blue, OUT is red. */
    in: c.statusText.blue,
    out: c.statusText.red,
    ok: c.statusText.green,
    warn: c.statusText.amber,
    bad: c.statusText.red,
  },
  /** Status tints, for tags and list-icon circles. */
  tint: c.tint,
  badge: {
    alert: c.badgeAlert,
    ok: c.statusText.green,
  },
  scrim: c.scrim,
});

export type Semantic = ReturnType<typeof semantic>;

/**
 * Body input style for TextInput. Lives here — not in src/ui — so the
 * `fontSize:`/`fontFamily:` ban in screens/ui keeps holding while inputs
 * still match the design's `input` role (15/20 regular).
 */
export const inputTextStyle = (c: Colors): TextStyle => {
  const spec = typeFor('staff', 'mono');
  return {
    fontFamily: font.regular,
    fontSize: spec.size,
    lineHeight: spec.lineHeight,
    letterSpacing: spec.letterSpacing,
    fontVariant: ['tabular-nums'],
    color: c.ink,
    ...androidTextMetrics(),
  };
};

/**
 * The design has no separate small-label role: the tag role is 12/14 caps
 * with 0.6 tracking, and it is the only place a 12 pt label is permitted.
 * Lives here for the same lint reason as `inputTextStyle`.
 */
export const labelSmStyle = (textColor: string): TextStyle => ({
  fontFamily: font.medium,
  fontSize: 12,
  lineHeight: 14,
  letterSpacing: 0.6,
  textTransform: 'uppercase',
  color: textColor,
});

/**
 * Bridge for @deprecated wrappers only: pixel-identical legacy text
 * without writing fontSize/fontFamily literals in src/ui. New code
 * must use <T> instead.
 */
export const legacyText = (
  size: number,
  opts?: {
    lineHeight?: number;
    family?: TypeWeight;
    color?: string;
    letterSpacing?: number;
    uppercase?: boolean;
  },
): TextStyle => ({
  fontFamily:
    opts?.family === 'semibold'
      ? font.semibold
      : opts?.family === 'medium'
        ? font.medium
        : font.regular,
  fontSize: size,
  lineHeight: opts?.lineHeight,
  letterSpacing: opts?.letterSpacing,
  textTransform: opts?.uppercase ? ('uppercase' as const) : undefined,
  color: opts?.color,
});

const THEME_KEY = '@arrange/theme';

/**
 * Onest (SIL OFL 1.1) — the design's typeface. Only 400/500/600 exist, so
 * there are exactly three families: regular, medium, semibold. There is no
 * bold. The picker scale reaches its 600 weights through `semibold`.
 *
 * The fonts are static instances cut from the Onest variable font; see
 * `assets/fonts/Onest-OFL.txt`. They carry no Telugu or Devanagari glyphs,
 * matching the export's declared fallback chain.
 */
export const font = {
  regular: Platform.select({
    ios: 'Onest-Regular',
    android: 'Onest-Regular',
    default: 'System',
  }) as string,
  medium: Platform.select({
    ios: 'Onest-Medium',
    android: 'Onest-Medium',
    default: 'System',
  }) as string,
  semibold: Platform.select({
    ios: 'Onest-SemiBold',
    android: 'Onest-SemiBold',
    default: 'System',
  }) as string,
  /**
   * Fallback families for Telugu and Hindi. Onest has no Telugu or
   * Devanagari glyphs, so a line in those scripts is set entirely in Noto
   * rather than mixed — see `src/ui/useLang.ts`. 600 is not cut for Noto:
   * the scripts only ship 400 and 500, so a "semibold" request falls back to
   * Medium.
   */
  notoTeluguRegular: 'NotoSansTelugu-Regular',
  notoTeluguMedium: 'NotoSansTelugu-Medium',
  notoDevanagariRegular: 'NotoSansDevanagari-Regular',
  notoDevanagariMedium: 'NotoSansDevanagari-Medium',
  /**
   * @deprecated Onest ships no 800. Resolves to the heaviest weight that does
   * exist (SemiBold, 600), which is what the design uses for `pcode`/`pcount`.
   * Only pre-existing picker and scan files still reference this; they migrate
   * to `font.semibold` together with `scale="picker"` in a later prompt.
   */
  extraBold: Platform.select({
    ios: 'Onest-SemiBold',
    android: 'Onest-SemiBold',
    default: 'System',
  }) as string,
};

export const typeFor = (scale: Scale, role: Parameters<typeof typeForScale>[1]) =>
  typeForScale(scale, role);

/** What the user picked. `system` follows the OS appearance. */
export type ThemePref = 'light' | 'dark' | 'system';

type ThemeCtx = {
  /** Resolved palette in use ('system' resolved to light or dark). */
  scheme: Scheme;
  /** What the user picked: light | dark | system. */
  pref: ThemePref;
  color: Colors;
  ready: boolean;
  setScheme: (scheme: Scheme) => void;
  /** Set the user preference (accepts 'system'). */
  setPref: (pref: ThemePref) => void;
  toggleTheme: () => void;
};

const Ctx = createContext<ThemeCtx | null>(null);

export const ThemeProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const osScheme = useOsScheme();
  const [pref, setPrefState] = useState<ThemePref>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(THEME_KEY);
        if (live && (raw === 'dark' || raw === 'light' || raw === 'system')) {
          setPrefState(raw);
        }
      } finally {
        if (live) setReady(true);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const scheme: Scheme =
    pref === 'system' ? (osScheme === 'dark' ? 'dark' : 'light') : pref;

  const setPref = useCallback((next: ThemePref) => {
    setPrefState(next);
    AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
  }, []);

  const setScheme = useCallback(
    (next: Scheme) => {
      setPref(next);
    },
    [setPref],
  );

  const toggleTheme = useCallback(() => {
    setPrefState(prev => {
      const resolved = prev === 'system' ? (osScheme === 'dark' ? 'dark' : 'light') : prev;
      const next = resolved === 'dark' ? 'light' : 'dark';
      AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
      return next;
    });
  }, [osScheme]);

  const value = useMemo<ThemeCtx>(
    () => ({
      scheme,
      pref,
      color: palettes[scheme],
      ready,
      setScheme,
      setPref,
      toggleTheme,
    }),
    [scheme, pref, ready, setScheme, setPref, toggleTheme],
  );

  return React.createElement(Ctx.Provider, {value}, children);
};

export const useTheme = () => {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error('useTheme outside provider');
  }
  return ctx;
};

export const useColors = () => useTheme().color;

export function useThemedStyles(factory: (c: Colors) => Record<string, object>) {
  const c = useColors();
  return useMemo(() => StyleSheet.create(factory(c)), [c, factory]);
}
