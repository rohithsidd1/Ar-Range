import React, {createContext, useContext} from 'react';

/**
 * SCAN SOURCE — camera only.
 *
 * The hardware-gun feature (Bluetooth HID keyboard-wedge, Zebra DataWedge
 * imager) was removed from the app on both platforms: the native
 * `HardwareScanner` modules, the HID capture toggle and the Camera/Gun
 * preference are all gone. The camera is the only scan source, so this
 * provider is a stub that reports camera-always and stays ready: it keeps
 * the `useScanSource()` call sites and the `scan.ready` splash gate working
 * without a preference to store.
 */

type ScanSourceValue = {
  ready: boolean;
  useCamera: boolean;
};

const ScanSourceContext = createContext<ScanSourceValue | null>(null);

export const ScanSourceProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => (
  <ScanSourceContext.Provider value={{ready: true, useCamera: true}}>
    {children}
  </ScanSourceContext.Provider>
);

export const useScanSource = () => {
  const ctx = useContext(ScanSourceContext);
  if (!ctx) {
    throw new Error('useScanSource must be used inside ScanSourceProvider');
  }
  return ctx;
};
