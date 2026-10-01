import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getHardwareCaps,
  prepareZebra,
  setHardwareCapture,
  setHidCaptureEnabled,
  subscribeHardware,
  type HardwareSource,
} from './native';

const PREF_KEY = '@arrange/scan_source';
const HID_KEY = '@arrange/hid_capture';

export type ScanPreference = 'auto' | 'camera' | 'hardware';
export type ScanKind = 'camera' | 'zebra' | 'hid';

type Listener = (code: string, kind: HardwareSource) => void;

type ScanSourceValue = {
  ready: boolean;
  preference: ScanPreference;
  setPreference: (next: ScanPreference) => void;
  zebra: boolean;
  hidLive: boolean;
  hidCapture: boolean;
  setHidCapture: (on: boolean) => void;
  model: string;
  activeKind: ScanKind;
  activeLabel: string;
  useCamera: boolean;
  subscribe: (fn: Listener) => () => void;
  setListening: (on: boolean) => void;
};

const ScanSourceContext = createContext<ScanSourceValue | null>(null);

const parsePref = (raw: string | null): ScanPreference => {
  if (raw === 'camera' || raw === 'hardware' || raw === 'auto') return raw;
  return 'auto';
};

export const kindLabel = (kind: ScanKind): string => {
  if (kind === 'zebra') return 'Zebra imager';
  if (kind === 'hid') return 'Bluetooth gun';
  return 'Camera';
};

export const resolveKind = (
  preference: ScanPreference,
  zebra: boolean,
  hidLive: boolean,
): ScanKind => {
  if (preference === 'camera') return 'camera';
  if (zebra) return 'zebra';
  if (preference === 'hardware' || hidLive) return 'hid';
  return 'camera';
};

export const ScanSourceProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [ready, setReady] = useState(false);
  const [preference, setPreferenceState] = useState<ScanPreference>('auto');
  const [zebra, setZebra] = useState(false);
  const [hidLive, setHidLive] = useState(false);
  const [hidCapture, setHidCaptureState] = useState(true);
  const [model, setModel] = useState('');
  const listeners = useRef(new Set<Listener>());
  const listenCount = useRef(0);
  const preferenceRef = useRef<ScanPreference>('auto');
  const hidCaptureRef = useRef(true);

  const applyCapture = useCallback(() => {
    const listening = listenCount.current > 0;
    const wantHardware = preferenceRef.current !== 'camera';
    setHardwareCapture(listening && wantHardware && hidCaptureRef.current);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [stored, hidStored, caps] = await Promise.all([
        AsyncStorage.getItem(PREF_KEY).catch(() => null),
        AsyncStorage.getItem(HID_KEY).catch(() => null),
        getHardwareCaps(),
      ]);
      if (!alive) return;
      const pref = parsePref(stored);
      preferenceRef.current = pref;
      setPreferenceState(pref);
      const hid = hidStored === 'off' ? false : true;
      hidCaptureRef.current = hid;
      setHidCaptureState(hid);
      setHidCaptureEnabled(hid);
      setZebra(caps.zebra);
      setModel([caps.manufacturer, caps.model].filter(Boolean).join(' '));
      if (caps.zebra) {
        await prepareZebra();
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
      setHardwareCapture(false);
    };
  }, []);

  useEffect(() => {
    return subscribeHardware(event => {
      if (preferenceRef.current === 'camera') return;
      if (event.source === 'zebra') setZebra(true);
      if (event.source === 'hid') setHidLive(true);
      listeners.current.forEach(fn => fn(event.code, event.source));
    });
  }, []);

  const setPreference = useCallback(
    (next: ScanPreference) => {
      preferenceRef.current = next;
      setPreferenceState(next);
      applyCapture();
      void AsyncStorage.setItem(PREF_KEY, next);
    },
    [applyCapture],
  );

  const setHidCapture = useCallback(
    (on: boolean) => {
      hidCaptureRef.current = on;
      setHidCaptureState(on);
      setHidCaptureEnabled(on);
      applyCapture();
      void AsyncStorage.setItem(HID_KEY, on ? 'on' : 'off');
    },
    [applyCapture],
  );

  const subscribe = useCallback((fn: Listener) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);

  const setListening = useCallback(
    (on: boolean) => {
      listenCount.current += on ? 1 : -1;
      if (listenCount.current < 0) listenCount.current = 0;
      applyCapture();
    },
    [applyCapture],
  );

  const activeKind = resolveKind(preference, zebra, hidLive);
  const useCamera = preference === 'camera' || activeKind === 'camera';

  const value = useMemo<ScanSourceValue>(
    () => ({
      ready,
      preference,
      setPreference,
      zebra,
      hidLive,
      hidCapture,
      setHidCapture,
      model,
      activeKind,
      activeLabel: kindLabel(activeKind),
      useCamera,
      subscribe,
      setListening,
    }),
    [
      ready,
      preference,
      setPreference,
      zebra,
      hidLive,
      hidCapture,
      setHidCapture,
      model,
      activeKind,
      useCamera,
      subscribe,
      setListening,
    ],
  );

  return (
    <ScanSourceContext.Provider value={value}>
      {children}
    </ScanSourceContext.Provider>
  );
};

export const useScanSource = () => {
  const ctx = useContext(ScanSourceContext);
  if (!ctx) {
    throw new Error('useScanSource must be used inside ScanSourceProvider');
  }
  return ctx;
};
