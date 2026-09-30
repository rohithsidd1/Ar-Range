import {useCallback} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import {clockLabel, useApp} from './AppStore';
import {vibrateError, vibrateLight, vibrateSuccess} from '../utils/haptics';

export type RefreshMode = 'full' | 'sheets';

export function useCloudRefresh(enabled = true, mode: RefreshMode = 'sheets') {
  const {refreshCloud, refreshSheets} = useApp();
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
  const app = useApp();
  useCloudRefresh(enabled, mode);
  const onReload = useCallback(async () => {
    if (!enabled) return;
    vibrateLight();
    const err =
      mode === 'full'
        ? await app.refreshCloud()
        : await app.refreshSheets();
    if (err) {
      vibrateError();
      app.say(err);
      return;
    }
    vibrateSuccess();
    app.say(app.liveSummary());
  }, [app, enabled, mode]);
  const syncBit = !enabled
    ? ''
    : app.cloudBusy
      ? 'FETCHING'
      : app.cloudError
        ? 'STALE · TAP RETRY'
        : app.cloudSyncedAt
          ? `LIVE ${clockLabel(app.cloudSyncedAt)}`
          : 'TAP RELOAD';
  return {
    onReload,
    busy: app.cloudBusy,
    failed: !!app.cloudError,
    syncedAt: app.cloudSyncedAt,
    clock: app.cloudSyncedAt ? clockLabel(app.cloudSyncedAt) : '',
    syncBit,
  };
}
