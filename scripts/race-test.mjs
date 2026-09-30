#!/usr/bin/env node
/**
 * AR Range — concurrent reservation race test.
 *
 * Two Floor Managers race to reserve the same stock on the same rack.
 * Proves the add_sheet_line RPC never lets qty_reserved exceed qty_on_hand
 * and that exactly one racer wins when both ask for more than half.
 *
 * Usage:
 *   npm run race
 *
 * Env:
 *   SUPABASE_URL      project URL
 *   SUPABASE_ANON_KEY anon key
 *   FM1_EMAIL         floor manager 1 login
 *   FM1_PASSWORD
 *   FM2_EMAIL         floor manager 2 login
 *   FM2_PASSWORD
 *   RACK_CODE         e.g. B-12
 *   BARCODE          e.g. 8901030012341
 */
import {createClient} from '@supabase/supabase-js';

const env = process.env;
const required = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'FM1_EMAIL',
  'FM1_PASSWORD',
  'FM2_EMAIL',
  'FM2_PASSWORD',
  'RACK_CODE',
  'BARCODE',
];
for (const key of required) {
  if (!env[key]) {
    console.error(`Missing env ${key}`);
    process.exit(2);
  }
}

const ROUNDS = 10;
const FRACTION = 0.6;

const url = env.SUPABASE_URL;
const anonKey = env.SUPABASE_ANON_KEY;

const fm1 = createClient(url, anonKey, {auth: {persistSession: true}});
const fm2 = createClient(url, anonKey, {auth: {persistSession: true}});

const log = (...a) => console.log(...a);
const fail = msg => {
  console.error(`FAIL: ${msg}`);
};

async function signIn(client, email, password, label) {
  const {data, error} = await client.auth.signInWithPassword({email, password});
  if (error) {
    throw new Error(`${label} sign-in failed: ${error.message}`);
  }
  if (!data.user) {
    throw new Error(`${label} sign-in returned no user`);
  }
  log(`${label} signed in as ${data.user.email}`);
  return data.user;
}

async function resolveTargets(client) {
  const {data: rack, error: rackErr} = await client
    .from('racks')
    .select('id, code')
    .eq('code', env.RACK_CODE)
    .is('archived_at', null)
    .maybeSingle();
  if (rackErr || !rack) {
    throw new Error(`Rack ${env.RACK_CODE} not found: ${rackErr?.message ?? 'no row'}`);
  }
  const {data: sku, error: skuErr} = await client
    .from('skus')
    .select('id, barcode, name')
    .eq('barcode', env.BARCODE)
    .maybeSingle();
  if (skuErr || !sku) {
    throw new Error(`SKU ${env.BARCODE} not found: ${skuErr?.message ?? 'no row'}`);
  }
  return {rack, sku};
}

async function readAvailable(client, rackId, skuId) {
  const {data, error} = await client
    .from('v_stock_available')
    .select('qty_on_hand, qty_reserved, qty_available')
    .eq('rack_id', rackId)
    .eq('sku_id', skuId)
    .maybeSingle();
  if (error) {
    throw new Error(`v_stock_available read failed: ${error.message}`);
  }
  return data ?? {qty_on_hand: 0, qty_reserved: 0, qty_available: 0};
}

async function readStock(client, rackId, skuId) {
  const {data, error} = await client
    .from('rack_stock')
    .select('qty_on_hand, qty_reserved')
    .eq('rack_id', rackId)
    .eq('sku_id', skuId)
    .maybeSingle();
  if (error) {
    throw new Error(`rack_stock read failed: ${error.message}`);
  }
  return data ?? {qty_on_hand: 0, qty_reserved: 0};
}

async function createSheet(client) {
  const {data, error} = await client.rpc('create_sheet', {
    p_type: 'out',
    p_note: 'race test',
  });
  if (error) {
    throw new Error(`create_sheet failed: ${error.message}`);
  }
  return data.id;
}

async function addLine(client, sheetId, skuId, rackId, qty) {
  const {data, error} = await client.rpc('add_sheet_line', {
    p_sheet: sheetId,
    p_sku: skuId,
    p_rack: rackId,
    p_qty_units: qty,
    p_pack_mode: false,
    p_pack_qty: 1,
    p_box_count: null,
  });
  if (error) {
    return {ok: false, error: error.message};
  }
  return {ok: true, data};
}

async function cancelSheet(client, sheetId) {
  const {error} = await client.rpc('cancel_sheet', {
    p_sheet: sheetId,
    p_reason: 'race test cleanup',
  });
  return error ? error.message : null;
}

async function main() {
  await signIn(fm1, env.FM1_EMAIL, env.FM1_PASSWORD, 'FM1');
  await signIn(fm2, env.FM2_EMAIL, env.FM2_PASSWORD, 'FM2');

  const {rack, sku} = await resolveTargets(fm1);
  log(`Rack ${rack.code} (${rack.id}) · SKU ${sku.name} (${sku.barcode})`);

  const before = await readAvailable(fm1, rack.id, sku.id);
  const available = before.qty_available;
  log(`Available on rack: ${available} (on hand ${before.qty_on_hand}, reserved ${before.qty_reserved})`);

  if (available < 1) {
    throw new Error(
      `Need at least 1 available unit on ${env.RACK_CODE} for ${env.BARCODE}; found ${available}. ` +
        `Seed stock first (see supabase/verify/seed_demo.sql).`,
    );
  }

  const qty = Math.max(1, Math.ceil(available * FRACTION));
  log(`Each FM will try to reserve ${qty} units per round, ${ROUNDS} rounds`);

  const createdSheets = [];
  let passes = 0;
  let failures = 0;

  try {
    for (let round = 1; round <= ROUNDS; round++) {
      const sheet1 = await createSheet(fm1);
      const sheet2 = await createSheet(fm2);
      createdSheets.push(sheet1, sheet2);

      const [res1, res2] = await Promise.all([
        addLine(fm1, sheet1, sku.id, rack.id, qty),
        addLine(fm2, sheet2, sku.id, rack.id, qty),
      ]);

      const successes = [res1, res2].filter(r => r.ok).length;
      const expected = 2 * qty <= available ? 2 : 1;

      const stock = await readStock(fm1, rack.id, sku.id);
      const reservedOk = stock.qty_reserved <= stock.qty_on_hand;
      const sumOk = stock.qty_reserved === successes * qty;
      const countOk = successes === expected;

      const roundPass = countOk && reservedOk && sumOk;
      if (roundPass) {
        passes++;
      } else {
        failures++;
      }

      log(
        `Round ${String(round).padStart(2)}: ${roundPass ? 'PASS' : 'FAIL'} · ` +
          `winners ${successes}/${expected} · ` +
          `reserved ${stock.qty_reserved} (expect ${successes * qty}) · ` +
          `on hand ${stock.qty_on_hand} · ` +
          `${reservedOk ? 'reserved<=on_hand OK' : 'RESERVED>ON_HAND'} ${sumOk ? 'sum OK' : 'SUM MISMATCH'}`,
      );
      if (!res1.ok) {
        log(`  FM1 error: ${res1.error}`);
      }
      if (!res2.ok) {
        log(`  FM2 error: ${res2.error}`);
      }

      await cancelSheet(fm1, sheet1);
      await cancelSheet(fm2, sheet2);
    }
  } finally {
    log('Cancelling any remaining sheets…');
    for (const id of createdSheets) {
      const err = await cancelSheet(fm1, id);
      if (err) {
        log(`  cancel ${id.slice(0, 8)}… failed: ${err}`);
      }
    }
    const after = await readStock(fm1, rack.id, sku.id);
    log(`Final stock: on hand ${after.qty_on_hand}, reserved ${after.qty_reserved}`);
    if (after.qty_reserved !== 0) {
      fail(`reserved is ${after.qty_reserved} after cleanup — expected 0`);
      failures++;
    }
  }

  log('');
  log(`SUMMARY: ${passes} pass, ${failures} fail, ${ROUNDS} rounds`);
  if (failures > 0) {
    process.exit(1);
  }
  log('RACE OK: no double reservation, invariants held every round.');
}

main().catch(err => {
  console.error(`FATAL: ${err.message}`);
  process.exit(1);
});
