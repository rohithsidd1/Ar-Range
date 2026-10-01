import * as api from '../../lib/api';
import type {AppNotification, Movement} from '../types';
import {makeMergers, permOf, refreshInventory, type ActionCtx} from './ctx';

export const makeMiscActions = (ctx: ActionCtx) => {
  const {snap, setters} = ctx;
  const {mergeRackRow} = makeMergers(snap, setters);

  return {
    setRackFill: async (input: {
      rack: string;
      level: number;
    }): Promise<string | null> => {
      const blocked = permOf(snap.current, 'edit_rack');
      if (blocked) return blocked;
      const res = await api.setRackFill(input);
      if (!res.ok) return res.error;
      mergeRackRow(res.data);
      return null;
    },
    rotateRackQr: async (input: {
      rack: string;
    }): Promise<string | null> => {
      const blocked = permOf(snap.current, 'edit_rack');
      if (blocked) return blocked;
      const res = await api.rotateRackQr(input);
      if (!res.ok) return res.error;
      mergeRackRow(res.data);
      return null;
    },
    markNotificationsRead: async (input: {
      ids?: number[] | null;
    } = {}): Promise<string | null> => {
      const res = await api.markNotificationsRead(input);
      if (!res.ok) return res.error;
      const at = new Date().toISOString();
      const mark = (prev: AppNotification[]) =>
        prev.map(n =>
          !n.readAt && (input.ids == null || input.ids.includes(n.id))
            ? {...n, readAt: at}
            : n,
        );
      setters.setNotifications(mark);
      snap.current = {
        ...snap.current,
        notifications: mark(snap.current.notifications),
      };
      return null;
    },
    registerDeviceToken: async (input: {
      token: string;
      platform: string;
    }): Promise<string | null> => {
      const res = await api.registerDeviceToken(input);
      if (!res.ok) return res.error;
      return null;
    },
    unregisterDeviceToken: async (input: {
      token: string;
    }): Promise<string | null> => {
      const res = await api.unregisterDeviceToken(input);
      if (!res.ok) return res.error;
      return null;
    },
    adjustStock: async (input: {
      rack: string;
      sku: string;
      newQty: number;
      reason: string;
    }): Promise<string | null> => {
      const blocked = permOf(snap.current, 'undo_any');
      if (blocked) return blocked;
      const res = await api.adjustStock(input);
      if (!res.ok) return res.error;
      const row: Movement = res.data;
      setters.setMovements(prev => [row, ...prev].slice(0, 400));
      snap.current = {
        ...snap.current,
        movements: [row, ...snap.current.movements].slice(0, 400),
      };
      await refreshInventory(snap, setters);
      return null;
    },
  };
};
