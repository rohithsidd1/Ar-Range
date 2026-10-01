import {NativeEventEmitter, NativeModules} from 'react-native';

export type HardwareSource = 'zebra' | 'hid';

export type HardwareCaps = {
  zebra: boolean;
  manufacturer: string;
  model: string;
};

export type HardwareScan = {
  code: string;
  source: HardwareSource;
};

type NativeApi = {
  getCapabilities: () => Promise<HardwareCaps>;
  setCaptureEnabled: (enabled: boolean) => void;
  setHidCaptureEnabled?: (enabled: boolean) => void;
  prepareZebra: () => Promise<boolean>;
  addListener?: (event: string) => void;
  removeListeners?: (count: number) => void;
};

const native = NativeModules.HardwareScanner as NativeApi | undefined;

export const hardwareModuleReady = !!native;

export async function getHardwareCaps(): Promise<HardwareCaps> {
  if (!native) {
    return {zebra: false, manufacturer: '', model: ''};
  }
  try {
    const caps = await native.getCapabilities();
    return {
      zebra: !!caps.zebra,
      manufacturer: caps.manufacturer || '',
      model: caps.model || '',
    };
  } catch {
    return {zebra: false, manufacturer: '', model: ''};
  }
}

export async function prepareZebra(): Promise<boolean> {
  if (!native) return false;
  try {
    return !!(await native.prepareZebra());
  } catch {
    return false;
  }
}

export function setHardwareCapture(enabled: boolean) {
  native?.setCaptureEnabled(enabled);
}

export function setHidCaptureEnabled(enabled: boolean) {
  try {
    native?.setHidCaptureEnabled?.(enabled);
  } catch {
    // Older native builds lack the kill-switch; ignore.
  }
}

export function subscribeHardware(onScan: (event: HardwareScan) => void): () => void {
  if (!native) return () => undefined;
  const emitter = new NativeEventEmitter(native as never);
  const sub = emitter.addListener('hardwareScan', (raw: HardwareScan) => {
    const code = String(raw?.code || '').trim();
    const source = raw?.source === 'zebra' ? 'zebra' : 'hid';
    if (!code) return;
    onScan({code, source});
  });
  return () => sub.remove();
}
