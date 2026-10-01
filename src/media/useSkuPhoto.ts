import {useEffect, useRef, useState} from 'react';
import RNFS from 'react-native-fs';
import {
  launchCamera,
  launchImageLibrary,
  type Asset,
} from 'react-native-image-picker';

import {useAppData, useAppUi} from '../store/AppStore';
import {skuPhotoPath, uploadFile, type UploadResult} from './storage';

export type SkuPhotoState = 'idle' | 'picking' | 'uploading' | 'done' | 'failed';

const firstAsset = (assets?: Asset[]): Asset | null =>
  assets?.[0] ?? null;

// iOS photo-library picks can come back as ph:// asset identifiers, which
// the filesystem cannot read. In that case fall back to the bundled base64
// pixels (requested on every pick) written to a temp file.
const assetToFile = async (asset: Asset | null): Promise<string | null> => {
  const uri = asset?.uri ?? null;
  if (!uri) return null;
  if (!uri.startsWith('ph://')) return uri;
  if (!asset?.base64) return null;
  const path = `${RNFS.CachesDirectoryPath}/pick-${Date.now()}.jpg`;
  try {
    await RNFS.writeFile(path, asset.base64, 'base64');
    return `file://${path}`;
  } catch {
    return null;
  }
};

export const useSkuPhoto = (): {
  supported: boolean;
  state: SkuPhotoState;
  pick: () => Promise<string | null>;
  upload: (skuId: string, uri: string) => Promise<UploadResult>;
} => {
  const app = useAppData();
  const ui = useAppUi();
  const [state, setState] = useState<SkuPhotoState>('idle');
  const pendingRef = useRef<((uri: string | null) => void) | null>(null);
  const appRef = useRef(app);
  appRef.current = app;
  const uiRef = useRef(ui);
  uiRef.current = ui;

  useEffect(() => {
    if (ui.actionSheet == null && pendingRef.current != null) {
      const resolve = pendingRef.current;
      pendingRef.current = null;
      setState('idle');
      resolve(null);
    }
  }, [ui.actionSheet]);

  const finishPick = (responseAssets?: Asset[]) => {
    const resolve = pendingRef.current;
    pendingRef.current = null;
    uiRef.current.setActionSheet(null);
    void (async () => {
      const uri = await assetToFile(firstAsset(responseAssets));
      if (!uri) {
        appRef.current.say('Could not read that photo.');
      }
      setState('idle');
      resolve?.(uri);
    })();
  };

  const pick = (): Promise<string | null> => {
    if (pendingRef.current != null) return Promise.resolve(null);
    setState('picking');
    return new Promise<string | null>(resolve => {
      pendingRef.current = resolve;
      uiRef.current.setActionSheet({
        title: 'Add photo',
        body: 'Show the item clearly.',
        actions: [
          {
            label: 'TAKE PHOTO',
            kind: 'accent',
            onPress: () => {
              void (async () => {
                const res = await launchCamera({
                  mediaType: 'photo',
                  quality: 0.7,
                  maxWidth: 1024,
                  maxHeight: 1024,
                  includeBase64: true,
                });
                finishPick(res.assets);
              })();
            },
          },
          {
            label: 'CHOOSE FROM GALLERY',
            kind: 'plain',
            onPress: () => {
              void (async () => {
                const res = await launchImageLibrary({
                  mediaType: 'photo',
                  quality: 0.7,
                  maxWidth: 1024,
                  maxHeight: 1024,
                  includeBase64: true,
                });
                finishPick(res.assets);
              })();
            },
          },
          {
            label: 'CANCEL',
            kind: 'plain',
            onPress: () => {
              const r = pendingRef.current;
              pendingRef.current = null;
              uiRef.current.setActionSheet(null);
              setState('idle');
              r?.(null);
            },
          },
        ],
      });
    });
  };

  const upload = async (
    skuId: string,
    uri: string,
  ): Promise<UploadResult> => {
    const godownId = appRef.current.godownId;
    if (!godownId) return {ok: false, error: 'Not signed in.'};
    setState('uploading');
    const res = await uploadFile(
      'sku-photos',
      skuPhotoPath(godownId, skuId),
      uri,
      'image/jpeg',
    );
    setState(res.ok ? 'done' : 'failed');
    return res;
  };

  return {supported: true, state, pick, upload};
};
