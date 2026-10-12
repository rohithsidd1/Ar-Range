import * as api from '../../lib/api';
import type {ActionResult, Rack, RackRequestScope, Sku} from '../types';
import {
  apiCtxOf,
  makeMergers,
  permOf,
  refreshInventory,
  sheetActionResult,
  sheetResult,
  type ActionCtx,
} from './ctx';

export const makeCatalogActions = (ctx: ActionCtx) => {
  const {snap, setters, refreshSheets} = ctx;
  const {mergeRequestRow, mergeSkuRow} = makeMergers(snap, setters);
  const apiCtx = () => apiCtxOf(snap.current);

  const actions = {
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
      racks: string[];
      name?: string | null;
      skuCode?: string | null;
      packQty?: number | null;
    }): Promise<{sku?: Sku; error?: string; code?: string | null; params?: ActionResult['params']}> => {
      const blocked = permOf(snap.current, 'approve_catalog');
      if (blocked) return {error: blocked};
      // The store names the field `racks`, the api layer `rackIds`: map it
      // explicitly. Passing `input` straight through drops p_rack_ids from
      // the body (undefined keys are stripped), and PostgREST 404s.
      const res = await api.approveCatalogRequest({
        request: input.request,
        rackIds: input.racks,
        name: input.name,
        skuCode: input.skuCode,
        packQty: input.packQty,
      });
      if (!res.ok) return {error: res.error, code: res.code, params: res.params};
      mergeSkuRow(res.data);
      const s = snap.current;
      const linked = input.racks
        .map(id => s.racks.find(r => r.id === id))
        .filter((r): r is Rack => !!r);
      const nextLinks = {...s.skuRacks, [res.data.id]: linked};
      setters.setSkuRacks(nextLinks);
      snap.current = {...snap.current, skuRacks: nextLinks};
      void refreshSheets();
      void refreshInventory(snap, setters);
      return {sku: res.data};
    },
    setSkuRacks: async (input: {
      sku: string;
      rackIds: string[];
    }): Promise<string | null> => {
      const blocked = permOf(snap.current, 'edit_sku');
      if (blocked) return blocked;
      const res = await api.setSkuRacks(input);
      if (!res.ok) return res.error;
      const s = snap.current;
      const linked = input.rackIds
        .map(id => s.racks.find(r => r.id === id))
        .filter((r): r is Rack => !!r);
      const next = {...s.skuRacks, [input.sku]: linked};
      setters.setSkuRacks(next);
      snap.current = {...snap.current, skuRacks: next};
      return null;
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
    rejectCatalogRequestResult: async (input: {
      request: string;
      reason: string;
    }): Promise<ActionResult> => {
      const blocked = permOf(snap.current, 'approve_catalog');
      if (blocked) return {error: blocked};
      return sheetActionResult(
        await api.rejectCatalogRequest(input, apiCtx()),
        mergeRequestRow,
        refreshSheets,
      );
    },
    requestRack: async (input: {
      sku: string;
      reason: string;
      scope: RackRequestScope;
      sheet?: string | null;
      proposedRack?: string | null;
    }): Promise<string | null> => {
      const blocked = permOf(snap.current, 'request_rack');
      if (blocked) return blocked;
      const res = await api.requestRack(input);
      if (!res.ok) return res.error;
      void refreshSheets();
      return null;
    },
    approveRackRequestResult: async (input: {
      request: string;
      rack: string;
      scope: RackRequestScope;
    }): Promise<ActionResult> => {
      const blocked = permOf(snap.current, 'allocate_rack');
      if (blocked) return {error: blocked};
      const res = await api.approveRackRequest(input);
      if (!res.ok) {
        return {error: res.error, code: res.code, params: res.params};
      }
      void refreshSheets();
      return {error: null};
    },
    rejectRackRequestResult: async (input: {
      request: string;
      reason: string;
    }): Promise<ActionResult> => {
      const blocked = permOf(snap.current, 'allocate_rack');
      if (blocked) return {error: blocked};
      const res = await api.rejectRackRequest(input);
      if (!res.ok) {
        return {error: res.error, code: res.code, params: res.params};
      }
      void refreshSheets();
      return {error: null};
    },
  };
  return {
    ...actions,
    rejectCatalogRequest: async (input: Parameters<typeof actions.rejectCatalogRequestResult>[0]) =>
      (await actions.rejectCatalogRequestResult(input)).error,
    approveRackRequest: async (input: Parameters<typeof actions.approveRackRequestResult>[0]) =>
      (await actions.approveRackRequestResult(input)).error,
    rejectRackRequest: async (input: Parameters<typeof actions.rejectRackRequestResult>[0]) =>
      (await actions.rejectRackRequestResult(input)).error,
  };
};
