import * as api from '../../lib/api';
import {loadSheetEvents} from '../../lib/cloud';
import type {
  IssueKind,
  IssueResolution,
  Sheet,
  SheetEvent,
  SheetType,
  ActionResult,
} from '../types';
import {
  apiCtxOf,
  makeMergers,
  permOf,
  refreshInventory,
  sheetActionResult,
  sheetResult,
  type ActionCtx,
} from './ctx';
import type {Permission} from '../types';

export const makeSheetActions = (ctx: ActionCtx) => {
  const {snap, setters, refreshSheets} = ctx;
  const {mergeSheetRow, mergeLineRow, mergeIssueRow, mergeBacklogRow} = makeMergers(
    snap,
    setters,
  );
  const apiCtx = () => apiCtxOf(snap.current);
  const perm = (p: Permission) => permOf(snap.current, p);

  const actions = {
    createSheet: async (input: {
      type: SheetType;
      note?: string;
    }): Promise<{id: string; number: string} | {error: string}> => {
      const blocked = perm('create_sheet');
      if (blocked) return {error: blocked};
      const res = await api.createSheet(input, apiCtx());
      if (!res.ok) return {error: res.error};
      mergeSheetRow(res.data);
      void refreshSheets();
      return {id: res.data.id, number: res.data.number};
    },
    addSheetLine: async (input: {
      sheet: string;
      sku: string;
      rack: string;
      qtyUnits: number;
      packMode: boolean;
      packQty: number;
      boxCount: number | null;
    }): Promise<string | null> => {
      const blocked = perm('create_sheet');
      if (blocked) return blocked;
      return sheetResult(await api.addSheetLine(input, apiCtx()), mergeLineRow, refreshSheets);
    },
    removeSheetLine: async (input: {
      line: string;
    }): Promise<string | null> => {
      const blocked = perm('create_sheet');
      if (blocked) return blocked;
      return sheetResult(await api.removeSheetLine(input), mergeLineRow, refreshSheets);
    },
    addParcelLine: async (input: {
      sheet: string;
      sku: string;
      rack: string;
      qtyUnits: number;
      packMode: boolean;
      packQty: number;
      boxCount: number | null;
      parcelId: string;
      parcelExpected: number;
    }): Promise<string | null> => {
      const blocked = perm('create_sheet');
      if (blocked) return blocked;
      return sheetResult(await api.addParcelLine(input, apiCtx()), mergeLineRow, refreshSheets);
    },
    sealParcel: async (input: {
      sheet: string;
      parcelId: string;
    }): Promise<string | null> => {
      const blocked = perm('create_sheet');
      if (blocked) return blocked;
      const res = await api.sealParcel(input);
      if (!res.ok) return res.error;
      void refreshSheets();
      return null;
    },
    openSheet: async (input: {
      sheet: string;
    }): Promise<string | null> => {
      const blocked = perm('create_sheet');
      if (blocked) return blocked;
      return sheetResult(await api.openSheet(input, apiCtx()), mergeSheetRow, refreshSheets);
    },
    deleteDraftResult: async (input: {
      sheet: string;
    }): Promise<ActionResult> => {
      const blocked = perm('create_sheet');
      if (blocked) return {error: blocked};
      const res = await api.deleteDraft(input);
      if (!res.ok) return {error: res.error, code: res.code, params: res.params};
      const drop = (prev: Sheet[]) => prev.filter(x => x.id !== input.sheet);
      setters.setSheets(drop);
      snap.current = {...snap.current, sheets: drop(snap.current.sheets)};
      void refreshSheets();
      return {error: null};
    },
    assignSheetResult: async (input: {
      sheet: string;
      picker: string;
    }): Promise<ActionResult> => {
      const blocked = perm('assign_sheet');
      if (blocked) return {error: blocked};
      return sheetActionResult(await api.assignSheet(input, apiCtx()), mergeSheetRow, refreshSheets);
    },
    reassignSheetResult: async (input: {
      sheet: string;
      picker: string;
    }): Promise<ActionResult> => {
      const blocked = perm('assign_sheet');
      if (blocked) return {error: blocked};
      return sheetActionResult(await api.reassignSheet(input, apiCtx()), mergeSheetRow, refreshSheets);
    },
    unassignSheet: async (input: {
      sheet: string;
    }): Promise<string | null> => {
      const blocked = perm('assign_sheet');
      if (blocked) return blocked;
      return sheetResult(await api.unassignSheet(input, apiCtx()), mergeSheetRow, refreshSheets);
    },
    cancelSheetResult: async (input: {
      sheet: string;
      reason: string;
    }): Promise<ActionResult> => {
      const s = snap.current;
      const actor = s.users.find(u => u.id === s.meId);
      if (!actor?.perms.create_sheet && !actor?.perms.assign_sheet) {
        return {error: 'Missing assign_sheet.'};
      }
      return sheetActionResult(await api.cancelSheet(input, apiCtx()), mergeSheetRow, refreshSheets);
    },
    confirmReceiptResult: async (input: {
      sheet: string;
    }): Promise<ActionResult> => {
      const blocked = perm('confirm_receipt');
      if (blocked) return {error: blocked};
      const result = await sheetActionResult(
        await api.confirmReceipt(input, apiCtx()),
        mergeSheetRow,
        refreshSheets,
      );
      if (!result.error) await refreshInventory(snap, setters);
      return result;
    },
    confirmLineResult: async (input: {
      line: string;
      rackToken: string;
      countedQty: number;
      fillLevel: number;
      itemBarcode?: string | null;
      closeToken?: string | null;
    }): Promise<ActionResult> => {
      const blocked = perm('pick_sheet');
      if (blocked) return {error: blocked};
      const result = await sheetActionResult(await api.confirmLine(input), mergeLineRow, refreshSheets);
      if (!result.error) await refreshInventory(snap, setters);
      return result;
    },
    raiseIssueResult: async (input: {
      line: string;
      kind: IssueKind;
      note?: string;
      voicePath?: string | null;
      countedQty?: number | null;
    }): Promise<ActionResult> => {
      const blocked = perm('pick_sheet');
      if (blocked) return {error: blocked};
      return sheetActionResult(await api.raiseIssue(input, apiCtx()), mergeIssueRow, refreshSheets);
    },
    resolveIssueResult: async (input: {
      issue: string;
      resolution: IssueResolution;
      newRack?: string | null;
      note?: string;
      fillLevel?: number | null;
    }): Promise<ActionResult> => {
      const blocked = perm('resolve_issue');
      if (blocked) return {error: blocked};
      const result = await sheetActionResult(
        await api.resolveIssue(input, apiCtx()),
        mergeIssueRow,
        refreshSheets,
      );
      if (!result.error) await refreshInventory(snap, setters);
      return result;
    },
    fetchSheetEvents: async (
      sheetId: string,
    ): Promise<SheetEvent[] | string> => {
      const loaded = await loadSheetEvents({
        sheetId,
        users: snap.current.users,
      });
      if ('error' in loaded) return loaded.error;
      return loaded;
    },
    receiveBacklog: async (input: {
      item: string;
    }): Promise<string | null> => {
      const s = snap.current;
      const actor = s.users.find(u => u.id === s.meId);
      if (!actor?.perms.create_sheet && !actor?.perms.resolve_issue) {
        return 'Missing resolve_issue.';
      }
      const res = await api.receiveBacklog(input);
      if (!res.ok) return res.error;
      mergeBacklogRow(res.data);
      void refreshSheets();
      await refreshInventory(snap, setters);
      return null;
    },
    // Picker taps "I kept it at the desk": stamps kept_by/kept_at and tells
    // the managers. The item stays `awaiting_desk` — RECEIVED (by staff at
    // the desk) remains the real receipt, so this never gates it.
    claimBacklog: async (input: {
      item: string;
    }): Promise<string | null> => {
      const blocked = perm('pick_sheet');
      if (blocked) return blocked;
      const res = await api.claimBacklogDesk(input);
      if (!res.ok) return res.error;
      mergeBacklogRow(res.data);
      void refreshSheets();
      return null;
    },
    addBacklogLine: async (input: {
      sheet: string;
      item: string;
      rack: string;
      qtyUnits: number;
    }): Promise<string | null> => {
      const blocked = perm('create_sheet');
      if (blocked) return blocked;
      const res = await api.addBacklogLine(input, apiCtx());
      if (!res.ok) return res.error;
      mergeLineRow(res.data);
      void refreshSheets();
      return null;
    },
    writeOffBacklog: async (input: {
      item: string;
      qty: number;
      reason: string;
    }): Promise<string | null> => {
      const blocked = perm('undo_any');
      if (blocked) return blocked;
      const res = await api.writeOffBacklog(input);
      if (!res.ok) return res.error;
      mergeBacklogRow(res.data);
      void refreshSheets();
      await refreshInventory(snap, setters);
      return null;
    },
  };
  return {
    ...actions,
    assignSheet: async (input: Parameters<typeof actions.assignSheetResult>[0]) =>
      (await actions.assignSheetResult(input)).error,
    reassignSheet: async (input: Parameters<typeof actions.reassignSheetResult>[0]) =>
      (await actions.reassignSheetResult(input)).error,
    cancelSheet: async (input: Parameters<typeof actions.cancelSheetResult>[0]) =>
      (await actions.cancelSheetResult(input)).error,
    deleteDraft: async (input: Parameters<typeof actions.deleteDraftResult>[0]) =>
      (await actions.deleteDraftResult(input)).error,
    confirmReceipt: async (input: Parameters<typeof actions.confirmReceiptResult>[0]) =>
      (await actions.confirmReceiptResult(input)).error,
    confirmLine: async (input: Parameters<typeof actions.confirmLineResult>[0]) =>
      (await actions.confirmLineResult(input)).error,
    raiseIssue: async (input: Parameters<typeof actions.raiseIssueResult>[0]) =>
      (await actions.raiseIssueResult(input)).error,
    resolveIssue: async (input: Parameters<typeof actions.resolveIssueResult>[0]) =>
      (await actions.resolveIssueResult(input)).error,
  };
};
