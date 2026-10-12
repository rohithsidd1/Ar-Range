import {useCallback} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import {clockLabel, useActions, useWork} from './AppStore';
import {error as hapticError, success as hapticSuccess, tapLight} from '../platform';

export type RefreshMode = 'full' | 'sheets';

const IDLE_MS = 5 * 60 * 1000;
const ACTIVE_MS = 20000;
const IDLE_POLL_MS = 60000;
const JITTER_MS = 3000;

let lastTouchAt = Date.now();
const wakeListeners = new Set<() => void>();

// Called from the root View's onStartShouldSetResponderCapture in AppContent.
// Records the touch and returns nothing; callers return false so gestures pass through.
export const recordTouch = (): void => {
  const now = Date.now();
  const wasIdle = now - lastTouchAt > IDLE_MS;
  lastTouchAt = now;
  if (wasIdle) {
    wakeListeners.forEach(fn => {
      try {
        fn();
      } catch {
        // Never let a wake refresh crash the touch path.
      }
    });
  }
};

const FOREGROUND_FULL_MS = 10 * 60 * 1000;
let lastBackgroundAt: number | null = null;

export function useCloudRefresh(enabled = true, mode: RefreshMode = 'sheets') {
  const {refreshCloud, refreshSheets} = useWork();
  const refresh = mode === 'full' ? refreshCloud : refreshSheets;
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let cancelled = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const idle = () => Date.now() - lastTouchAt > IDLE_MS;
      const schedule = (base: number) => {
        const jitter = (Math.random() * 2 - 1) * JITTER_MS;
        timer = setTimeout(tick, Math.max(5000, base + jitter));
      };
      const tick = () => {
        if (cancelled) return;
        void refresh();
        schedule(idle() ? IDLE_POLL_MS : ACTIVE_MS);
      };
      const wake = () => {
        if (!cancelled) void refresh();
      };
      wakeListeners.add(wake);
      void refresh();
      const sub = AppState.addEventListener('change', next => {
        if (next === 'background' || next === 'inactive') lastBackgroundAt = Date.now();
        if (next === 'active') {
          const away = lastBackgroundAt == null ? 0 : Date.now() - lastBackgroundAt;
          lastBackgroundAt = null;
          if (mode === 'sheets' && away > FOREGROUND_FULL_MS) void refreshSheets({full: true});
          else void refresh();
        }
      });
      schedule(ACTIVE_MS);
      return () => {
        cancelled = true;
        if (timer) clearTimeout(timer);
        wakeListeners.delete(wake);
        sub.remove();
      };
    }, [enabled, refresh]),
  );
}

export function useLiveReload(enabled = true, mode: RefreshMode = 'sheets') {
  const {refreshCloud, refreshSheets, liveSummary, cloudBusy, cloudError, cloudSyncedAt} = useWork();
  const {say} = useActions();
  useCloudRefresh(enabled, mode);
  const onReload = useCallback(async () => {
    if (!enabled) return;
    tapLight();
    // Pull-to-refresh never hangs: 15 s cap, then the offline state.
    const timeout = new Promise<string>(resolve =>
      setTimeout(() => resolve('Could not reach the godown.'), 15000),
    );
    const err = await Promise.race([
      mode === 'full' ? refreshCloud() : refreshSheets({full: true}),
      timeout,
    ]);
    if (err) {
      hapticError();
      say(err);
      return;
    }
    hapticSuccess();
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
