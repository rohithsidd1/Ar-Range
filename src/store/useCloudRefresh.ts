import {useCallback} from 'react';
import {useFocusEffect} from '@react-navigation/native';

import {clockLabel, useApp} from './AppStore';
import {vibrateError, vibrateLight, vibrateSuccess} from '../utils/haptics';

export function useCloudRefresh(enabled = true) {
  const refreshCloud = useApp().refreshCloud;
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      void refreshCloud();
    }, [enabled, refreshCloud]),
  );
}

export function useLiveReload(enabled = true) {
  const app = useApp();
  useCloudRefresh(enabled);
  const onReload = useCallback(async () => {
    if (!enabled) return;
    vibrateLight();
    const err = await app.refreshCloud();
    if (err) {
      vibrateError();
      app.say(err);
      return;
    }
    vibrateSuccess();
    app.say(app.liveSummary());
  }, [app, enabled]);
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
