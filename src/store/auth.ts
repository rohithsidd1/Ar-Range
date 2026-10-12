import type {MutableRefObject} from 'react';
import * as api from '../lib/api';
import {loadGodown, translateError} from '../lib/cloud';
import {supabase} from '../lib/supabase';
import {clearToken} from '../push/push';
import {currentLang} from '../i18n/langStore';
import type {Snapshot} from './actions/ctx';

export type AuthDeps = {
  snap: MutableRefObject<Snapshot>;
  applySnapshot: (data: Parameters<typeof loadGodown> extends never ? never : import('../lib/cloud').GodownSnapshot) => void;
  setCloudSyncedAt: (n: number | null) => void;
  setCloudError: (e: string | null) => void;
  setSessionExpired: (b: boolean) => void;
  setAccountDisabled: (b: boolean) => void;
  setGodownNameState: (n: string) => void;
  maybeRegisterPushToken: () => void;
  startPush: () => void;
  resetLocal: (expired?: boolean) => void;
  pushTokenRef: MutableRefObject<string | null>;
  manualSignOut: MutableRefObject<boolean>;
};

export const makeAuthActions = (deps: AuthDeps) => ({
  login: async (email: string, password: string): Promise<string | null> => {
    const e = email.trim().toLowerCase();
    if (!e.includes('@')) return 'Email is required.';
    if (!password) return 'Password is required.';
    const {error} = await supabase.auth.signInWithPassword({email: e, password});
    if (error) return translateError(error, currentLang());
    const loaded = await loadGodown();
    if (!loaded.ok) {
      if (loaded.signOut) await supabase.auth.signOut();
      if (loaded.error === 'This account is disabled. Ask admin.') {
        deps.setAccountDisabled(true);
      }
      return loaded.error;
    }
    deps.applySnapshot(loaded.data);
    deps.setCloudSyncedAt(Date.now());
    deps.setCloudError(null);
    deps.setSessionExpired(false);
    deps.setAccountDisabled(false);
    deps.maybeRegisterPushToken();
    deps.startPush();
    void supabase.from('profiles').update({last_seen_at: new Date().toISOString()}).eq('id', loaded.data.meId);
    return null;
  },
  logout: async (): Promise<void> => {
    const token = deps.pushTokenRef.current;
    deps.pushTokenRef.current = null;
    deps.manualSignOut.current = true;
    try {
      await Promise.race([
        (async () => {
          if (token) {
            await api.unregisterDeviceToken({token});
            await clearToken();
          }
        })(),
        new Promise(resolve => setTimeout(resolve, 3000)),
      ]);
    } finally {
      await supabase.auth.signOut();
      deps.resetLocal(false);
    }
  },
  setGodownName: async (name: string): Promise<string | null> => {
    const actor = deps.snap.current.users.find(u => u.id === deps.snap.current.meId);
    if (!actor?.perms.manage_users) return 'Missing manage_users.';
    const g = name.trim();
    if (!g) return 'Godown name is required.';
    const id = deps.snap.current.godownId;
    if (!id) return 'Godown is missing.';
    const {error} = await supabase.from('godowns').update({name: g}).eq('id', id);
    if (error) return translateError(error, currentLang());
    deps.setGodownNameState(g);
    return null;
  },
});
