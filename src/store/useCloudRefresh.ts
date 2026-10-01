import {useCallback} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import {clockLabel, useAppData} from './AppStore';
import {vibrateError, vibrateLight, vibrateSuccess} from '../utils/haptics';

export type RefreshMode = 'full' | 'sheets';

export function useCloudRefresh(enabled = true, mode: RefreshMode = 'sheets') {
  const {refreshCloud, refreshSheets} = useAppData();
  const refresh = mode === 'full' ? refreshCloud : refreshSheets;
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      void refresh();
      const sub = AppState.addEventListener('change', next => {
        if (next === 'active') void refresh();
      });
      const timer = setInterval(() => {
        void refresh();
      }, 20000);
      return () => {
        sub.remove();
        clearInterval(timer);
      };
    }, [enabled, refresh]),
  );
}

export function useLiveReload(enabled = true, mode: RefreshMode = 'sheets') {
  // Takes store fields individually so a toast (UiCtx) never re-runs this hook.
  const {refreshCloud, refreshSheets, say, liveSummary, cloudBusy, cloudError, cloudSyncedAt} =
    useAppData();
  useCloudRefresh(enabled, mode);
  const onReload = useCallback(async () => {
    if (!enabled) return;
    vibrateLight();
    const err =
      mode === 'full' ? await refreshCloud() : await refreshSheets();
    if (err) {
      vibrateError();
      say(err);
      return;
    }
    vibrateSuccess();
    say(liveSummary());
  }, [enabled, mode, refreshCloud, refreshSheets, say, liveSummary]);
  const syncBit = !enabled
    ? ''
    : cloudBusy
      ? 'FETCHING'
      : cloudError
        ? 'STALE · TAP RETRY'
        : cloudSyncedAt
          ? `LIVE ${clockLabel(cloudSyncedAt)}`
          : 'TAP RELOAD';
  return {
    onReload,
    busy: cloudBusy,
    failed: !!cloudError,
    syncedAt: cloudSyncedAt,
    clock: cloudSyncedAt ? clockLabel(cloudSyncedAt) : '',
    syncBit,
  };
}
