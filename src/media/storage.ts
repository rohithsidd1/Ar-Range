import RNFS from 'react-native-fs';
import {decode} from 'base64-arraybuffer';

import {translateError} from '../lib/cloud';
import {currentLang} from '../i18n/langStore';
import {supabase} from '../lib/supabase';

export type UploadOk = {ok: true; path: string};
export type UploadErr = {ok: false; error: string};
export type UploadResult = UploadOk | UploadErr;

const UPLOAD_TIMEOUT_MS = 30000;

const stripFileScheme = (uri: string) =>
  uri.startsWith('file://') ? uri.slice('file://'.length) : uri;

const isNetworkError = (err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /network|fetch|timeout|abort|econn|socket|offline/i.test(msg);
};

const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Upload timed out.')), ms);
    p.then(
      v => {
        clearTimeout(timer);
        resolve(v);
      },
      e => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });

export const uploadFile = async (
  bucket: 'sku-photos' | 'voice-notes',
  path: string,
  localUri: string,
  contentType: string,
): Promise<UploadResult> => {
  const attempt = async (): Promise<UploadResult> => {
    try {
      const base64 = await withTimeout(
        RNFS.readFile(stripFileScheme(localUri), 'base64'),
        UPLOAD_TIMEOUT_MS,
      );
      const buffer = decode(base64);
      const {error} = await withTimeout(
        (async () => {
          const res = await supabase.storage
            .from(bucket)
            .upload(path, buffer, {contentType, upsert: false});
          return res;
        })(),
        UPLOAD_TIMEOUT_MS,
      );
      if (error) return {ok: false, error: translateError(error, currentLang())};
      return {ok: true, path};
    } catch (err) {
      if (isNetworkError(err)) return {ok: false, error: '__retry__'};
      const msg = err instanceof Error ? err.message : '';
      return {ok: false, error: translateError({message: msg}, currentLang())};
    }
  };
  const first = await attempt();
  if (first.ok || first.error !== '__retry__') return first;
  const second = await attempt();
  if (!second.ok && second.error === '__retry__') {
    return {ok: false, error: translateError({message: 'Network timeout.'}, currentLang())};
  }
  return second;
};

export const publicUrl = (path: string): string =>
  supabase.storage.from('sku-photos').getPublicUrl(path).data.publicUrl;

const signedCache: Record<string, {url: string; at: number}> = {};
const SIGNED_TTL_MS = 9 * 60 * 1000;

export const signedUrl = async (path: string, expiresIn = 600): Promise<string | null> => {
  const hit = signedCache[path];
  if (hit && Date.now() - hit.at < SIGNED_TTL_MS) return hit.url;
  try {
    const {data, error} = await supabase.storage
      .from('voice-notes')
      .createSignedUrl(path, expiresIn);
    if (error || !data?.signedUrl) return null;
    signedCache[path] = {url: data.signedUrl, at: Date.now()};
    return data.signedUrl;
  } catch {
    return null;
  }
};

export const skuPhotoPath = (godownId: string, skuId: string): string =>
  `${godownId}/${skuId}/${Date.now()}.jpg`;

export const voicePath = (godownId: string, lineId: string): string =>
  `${godownId}/${lineId}/${Date.now()}.m4a`;
