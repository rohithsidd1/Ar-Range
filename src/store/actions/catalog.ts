import * as api from '../../lib/api';
import type {Sku} from '../types';
import {
  apiCtxOf,
  makeMergers,
  permOf,
  refreshInventory,
  sheetResult,
  type ActionCtx,
} from './ctx';

export const makeCatalogActions = (ctx: ActionCtx) => {
  const {snap, setters, refreshSheets} = ctx;
  const {mergeRequestRow, mergeSkuRow} = makeMergers(snap, setters);
  const apiCtx = () => apiCtxOf(snap.current);

  return {
    requestCatalogItem: async (input: {
      barcode: string;
      name: string;
      skuCode?: string | null;
      packQty?: number;
      note?: string;
    }): Promise<string | null> => {
      const s = snap.current;
      const actor = s.users.find(u => u.id === s.meId);
      if (!actor?.perms.request_catalog && !actor?.perms.create_sku) {
        return 'Missing request_catalog.';
      }
      return sheetResult(
        await api.requestCatalogItem(input, apiCtx()),
        mergeRequestRow,
        refreshSheets,
      );
    },
    approveCatalogRequest: async (input: {
      request: string;
      name?: string | null;
      skuCode?: string | null;
      packQty?: number | null;
    }): Promise<{sku?: Sku; error?: string}> => {
      const blocked = permOf(snap.current, 'approve_catalog');
      if (blocked) return {error: blocked};
      const res = await api.approveCatalogRequest(input);
      if (!res.ok) return {error: res.error};
      mergeSkuRow(res.data);
      void refreshSheets();
      void refreshInventory(snap, setters);
      return {sku: res.data};
    },
    setSkuPhoto: async (input: {
      sku: string;
      path: string;
    }): Promise<string | null> => {
      const blocked = permOf(snap.current, 'edit_sku');
      if (blocked) return blocked;
      const res = await api.updateSkuImage(input);
      if (!res.ok) return res.error;
      mergeSkuRow(res.data);
      return null;
    },
    rejectCatalogRequest: async (input: {
      request: string;
      reason: string;
    }): Promise<string | null> => {
      const blocked = permOf(snap.current, 'approve_catalog');
      if (blocked) return blocked;
      return sheetResult(
        await api.rejectCatalogRequest(input, apiCtx()),
        mergeRequestRow,
        refreshSheets,
      );
    },
  };
};
