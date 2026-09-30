import {useEffect, useRef} from 'react';

import {useScanSource, type ScanKind} from './ScanSourceProvider';

export const useScanIngress = (
  onBarcode: (code: string) => void,
  enabled: boolean,
) => {
  const src = useScanSource();
  const cb = useRef(onBarcode);
  cb.current = onBarcode;

  useEffect(() => {
    src.setListening(enabled);
    return () => src.setListening(false);
  }, [enabled, src]);

  useEffect(() => {
    if (!enabled) return;
    return src.subscribe(code => {
      cb.current(code);
    });
  }, [enabled, src]);

  return {
    useCamera: src.useCamera,
    kind: src.activeKind as ScanKind,
    label: src.activeLabel,
  };
};
