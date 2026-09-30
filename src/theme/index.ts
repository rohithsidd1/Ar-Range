import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {Platform, StyleSheet, type TextStyle} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Scheme = 'light' | 'dark';

export const light = {
  ground: '#f3f2f2',
  surface: '#eae9e9',
  paper: '#ffffff',
  ink: '#201e1d',
  onInk: '#ffffff',
  accent: '#ec3013',
  accent600: '#dd2b0f',
  accent700: '#ae1800',
  accent800: '#7c1405',
  accent100: '#fff2ef',
  divider: 'rgba(32,30,29,0.4)',
  hairline: 'rgba(32,30,29,0.18)',
  white: '#ffffff',
  scanBg: '#0e0d0d',
  scanField: '#1a1918',
  scanOut: '#ff563c',
  scanIn: '#ffffff',
  n200: '#eae7e7',
  n300: '#d7d3d3',
  n400: '#bab6b6',
  n600: '#7d7979',
  n700: '#605d5d',
  n800: '#444141',
  fill: {
    green: '#2e9e5b',
    orange: '#e0861a',
    red: '#ec3013',
  },
};

export const dark = {
  ground: '#121110',
  surface: '#1a1918',
  paper: '#1c1b1a',
  ink: '#f3f2f2',
  onInk: '#121110',
  accent: '#ec3013',
  accent600: '#ff4a2e',
  accent700: '#ff6a52',
  accent800: '#ffb4a8',
  accent100: '#3a1510',
  divider: 'rgba(243,242,242,0.28)',
  hairline: 'rgba(243,242,242,0.14)',
  white: '#ffffff',
  scanBg: '#0e0d0d',
  scanField: '#1a1918',
  scanOut: '#ff563c',
  scanIn: '#ffffff',
  n200: '#2a2827',
  n300: '#3d3a39',
  n400: '#6e6a69',
  n600: '#a39f9e',
  n700: '#c4c0bf',
  n800: '#ddd9d8',
  fill: {
    green: '#2e9e5b',
    orange: '#e0861a',
    red: '#ec3013',
  },
};

export type Colors = typeof light;
export const color = light;
export const palettes: Record<Scheme, Colors> = {light, dark};

const THEME_KEY = '@arrange/theme';

export const font = {
  regular: Platform.select({
    ios: 'ArchivoSemiBold-Regular',
    android: 'Archivo-Regular',
    default: 'System',
  }) as string,
  semibold: Platform.select({
    ios: 'ArchivoSemiBold-SemiBold',
    android: 'Archivo-SemiBold',
    default: 'System',
  }) as string,
  extraBold: Platform.select({
    ios: 'ArchivoSemiBold-ExtraBold',
    android: 'Archivo-ExtraBold',
    default: 'System',
  }) as string,
};

export const typeFor = (c: Colors) => ({
  screenTitle: {
    fontFamily: font.extraBold,
    fontSize: 19,
    lineHeight: 21,
    letterSpacing: -0.28,
    color: c.ink,
  } as TextStyle,
  kicker: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.77,
    textTransform: 'uppercase',
    color: c.n700,
  } as TextStyle,
  body: {
    fontFamily: font.regular,
    fontSize: 13,
    lineHeight: 20,
    color: c.n800,
  } as TextStyle,
  meta: {
    fontFamily: font.regular,
    fontSize: 11,
    color: c.n700,
  } as TextStyle,
  numeral: {
    fontFamily: font.extraBold,
    fontSize: 26,
    lineHeight: 26,
    color: c.ink,
    fontVariant: ['tabular-nums'],
  } as TextStyle,
  action: {
    fontFamily: font.extraBold,
    fontSize: 30,
    lineHeight: 30,
    letterSpacing: -0.75,
    color: c.white,
  } as TextStyle,
});

export const type = typeFor(light);

export const space = {
  screenX: 18,
  rowY: 16,
};

type ThemeCtx = {
  scheme: Scheme;
  color: Colors;
  ready: boolean;
  setScheme: (scheme: Scheme) => void;
  toggleTheme: () => void;
};

const Ctx = createContext<ThemeCtx | null>(null);

export const ThemeProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [scheme, setSchemeState] = useState<Scheme>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(THEME_KEY);
        if (live && (raw === 'dark' || raw === 'light')) {
          setSchemeState(raw);
        }
      } finally {
        if (live) setReady(true);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const setScheme = useCallback((next: Scheme) => {
    setSchemeState(next);
    AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setSchemeState(prev => {
      const next = prev === 'dark' ? 'light' : 'dark';
      AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<ThemeCtx>(
    () => ({
      scheme,
      color: palettes[scheme],
      ready,
      setScheme,
      toggleTheme,
    }),
    [scheme, ready, setScheme, toggleTheme],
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
