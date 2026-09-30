import AsyncStorage from '@react-native-async-storage/async-storage';

import type { InventoryItem, InventoryMode, Movement } from '../types';
import { createId } from './id';

const KEY = 'arrange:inventory:v1';

export interface InventoryDB {
  version: 1;
  operator: string;
  items: InventoryItem[];
  movements: Movement[];
}

const emptyDb = (): InventoryDB => ({
  version: 1,
  operator: 'Manager',
  items: [],
  movements: [],
});

let memory: InventoryDB | null = null;
let writeChain: Promise<void> = Promise.resolve();

const withLock = async <T>(fn: () => Promise<T>): Promise<T> => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previous = writeChain;
  writeChain = previous.then(() => gate);
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
};

const persist = async (db: InventoryDB) => {
  memory = db;
  await AsyncStorage.setItem(KEY, JSON.stringify(db));
};

export const loadInventory = async (): Promise<InventoryDB> => {
  if (memory) return memory;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) {
      memory = emptyDb();
      return memory;
    }
    const parsed = JSON.parse(raw) as InventoryDB;
    memory = {
      version: 1,
      operator: parsed.operator || 'Manager',
      items: Array.isArray(parsed.items) ? parsed.items : [],
      movements: Array.isArray(parsed.movements) ? parsed.movements : [],
    };
    return memory;
  } catch {
    memory = emptyDb();
    return memory;
  }
};

export const getOperator = async () => (await loadInventory()).operator;

export const setOperator = async (operator: string) =>
  withLock(async () => {
    const db = await loadInventory();
    db.operator = operator.trim() || 'Manager';
    await persist(db);
    return db.operator;
  });

export const listItems = async () => {
  const db = await loadInventory();
  return [...db.items].sort((a, b) => a.name.localeCompare(b.name));
};

export const listMovements = async (limit = 200) => {
  const db = await loadInventory();
  return db.movements.slice(0, limit);
};

export const getItem = async (itemId: string) => {
  const db = await loadInventory();
  return db.items.find((item) => item.id === itemId) ?? null;
};

export const findItemByBarcode = async (barcode: string) => {
  const code = normalizeBarcode(barcode);
  const db = await loadInventory();
  return (
    db.items.find((item) => item.barcode === code || item.sku === code) ?? null
  );
};

export const inventorySummary = async () => {
  const db = await loadInventory();
  const totalUnits = db.items.reduce((sum, item) => sum + item.qtyOnHand, 0);
  return {
    skuCount: db.items.length,
    totalUnits,
    movementCount: db.movements.length,
    lastMovement: db.movements[0] ?? null,
  };
};

export interface CreateItemInput {
  name: string;
  barcode: string;
  sku?: string;
  packQty?: number;
  location?: string;
  imageUrl?: string;
  openingQty?: number;
}

export const createItem = async (input: CreateItemInput): Promise<InventoryItem> =>
  withLock(async () => {
    const db = await loadInventory();
    const barcode = normalizeBarcode(input.barcode);
    if (!barcode) throw new Error('Barcode is required');
    if (db.items.some((item) => item.barcode === barcode)) {
      throw new Error('This barcode is already in inventory');
    }
    const now = Date.now();
    const openingQty = Math.max(0, Math.floor(input.openingQty ?? 0));
    const item: InventoryItem = {
      id: createId('sku'),
      sku: (input.sku || barcode).trim(),
      name: input.name.trim() || barcode,
      barcode,
      qtyOnHand: openingQty,
      packQty: Math.max(1, Math.floor(input.packQty ?? 1)),
      location: (input.location || '').trim(),
      imageUrl: input.imageUrl,
      createdAt: now,
      updatedAt: now,
    };
    db.items.unshift(item);
    if (openingQty > 0) {
      db.movements.unshift({
        id: createId('mv'),
        itemId: item.id,
        itemName: item.name,
        barcode: item.barcode,
        type: 'in',
        qty: openingQty,
        qtyBefore: 0,
        qtyAfter: openingQty,
        packMode: false,
        actor: db.operator,
        createdAt: now,
        note: 'Opening stock',
      });
    }
    await persist(db);
    return item;
  });

export const updateItem = async (
  itemId: string,
  patch: Partial<Pick<InventoryItem, 'name' | 'sku' | 'packQty' | 'location' | 'imageUrl'>>,
): Promise<InventoryItem> =>
  withLock(async () => {
    const db = await loadInventory();
    const item = db.items.find((row) => row.id === itemId);
    if (!item) throw new Error('Item not found');
    if (patch.name != null) item.name = patch.name.trim() || item.name;
    if (patch.sku != null) item.sku = patch.sku.trim() || item.sku;
    if (patch.location != null) item.location = patch.location.trim();
    if (patch.imageUrl != null) item.imageUrl = patch.imageUrl;
    if (patch.packQty != null) item.packQty = Math.max(1, Math.floor(patch.packQty));
    item.updatedAt = Date.now();
    await persist(db);
    return item;
  });

export interface ApplyScanInput {
  barcode: string;
  type: InventoryMode;
  packMode?: boolean;
  actor?: string;
  note?: string;
}

export const applyScan = async (input: ApplyScanInput): Promise<Movement> =>
  withLock(async () => {
    const db = await loadInventory();
    const barcode = normalizeBarcode(input.barcode);
    const item = db.items.find((row) => row.barcode === barcode || row.sku === barcode);
    if (!item) throw new Error('UNKNOWN_BARCODE');

    const qty = input.packMode ? item.packQty : 1;
    const qtyBefore = item.qtyOnHand;
    let qtyAfter = qtyBefore;

    if (input.type === 'in') {
      qtyAfter = qtyBefore + qty;
    } else if (input.type === 'out') {
      if (qty > qtyBefore) {
        throw new Error(`Only ${qtyBefore} on hand`);
      }
      qtyAfter = qtyBefore - qty;
    } else {
      throw new Error('Use commitCount for stocktake');
    }

    const movement = writeMovement(db, {
      item,
      type: input.type,
      qty,
      qtyBefore,
      qtyAfter,
      packMode: !!input.packMode,
      note: input.note,
      actor: input.actor,
    });
    item.qtyOnHand = qtyAfter;
    item.updatedAt = movement.createdAt;
    await persist(db);
    return movement;
  });

export const commitCount = async (
  counts: Array<{ itemId: string; counted: number }>,
  actor?: string,
): Promise<Movement[]> =>
  withLock(async () => {
    const db = await loadInventory();
    const now = Date.now();
    const written: Movement[] = [];
    for (const row of counts) {
      const item = db.items.find((entry) => entry.id === row.itemId);
      if (!item) continue;
      const counted = Math.max(0, Math.floor(row.counted));
      if (counted === item.qtyOnHand) continue;
      const movement = writeMovement(db, {
        item,
        type: 'count',
        qty: counted,
        qtyBefore: item.qtyOnHand,
        qtyAfter: counted,
        packMode: false,
        actor,
        note: 'Stocktake',
        createdAt: now,
      });
      item.qtyOnHand = counted;
      item.updatedAt = now;
      written.push(movement);
    }
    if (written.length) await persist(db);
    return written;
  });

export const undoMovement = async (movementId: string): Promise<Movement> =>
  withLock(async () => {
    const db = await loadInventory();
    const original = db.movements.find((row) => row.id === movementId);
    if (!original) throw new Error('Movement not found');
    if (original.type === 'count') {
      throw new Error('Undo a count from the stocktake session');
    }
    const item = db.items.find((row) => row.id === original.itemId);
    if (!item) throw new Error('Item not found');

    const qtyBefore = item.qtyOnHand;
    const delta = original.qtyAfter - original.qtyBefore;
    const qtyAfter = qtyBefore - delta;
    if (qtyAfter < 0) throw new Error('Cannot undo — stock would go negative');

    const movement = writeMovement(db, {
      item,
      type: 'adjust',
      qty: Math.abs(delta),
      qtyBefore,
      qtyAfter,
      packMode: original.packMode,
      note: `Undo ${original.id}`,
    });
    item.qtyOnHand = qtyAfter;
    item.updatedAt = movement.createdAt;
    await persist(db);
    return movement;
  });

const writeMovement = (
  db: InventoryDB,
  input: {
    item: InventoryItem;
    type: Movement['type'];
    qty: number;
    qtyBefore: number;
    qtyAfter: number;
    packMode: boolean;
    actor?: string;
    note?: string;
    createdAt?: number;
  },
): Movement => {
  const movement: Movement = {
    id: createId('mv'),
    itemId: input.item.id,
    itemName: input.item.name,
    barcode: input.item.barcode,
    type: input.type,
    qty: input.qty,
    qtyBefore: input.qtyBefore,
    qtyAfter: input.qtyAfter,
    packMode: input.packMode,
    actor: input.actor || db.operator,
    createdAt: input.createdAt ?? Date.now(),
    note: input.note,
  };
  db.movements.unshift(movement);
  return movement;
};

export const normalizeBarcode = (value: string) => (value || '').trim();
