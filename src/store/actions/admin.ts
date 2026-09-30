import {supabase} from '../../lib/supabase';
import {
  friendlyError,
  mapRack,
  mapSku,
  toDbTemplate,
} from '../../lib/cloud';
import type {Permission, RoleTemplate} from '../types';
import {vibrateSuccess} from '../../utils/haptics';
import {refreshPeople, type ActionCtx} from './ctx';

export const makeAdminActions = (ctx: ActionCtx) => {
  const {snap, setters, say} = ctx;
  const actorWith = (p: Permission) => {
    const actor = snap.current.users.find(u => u.id === snap.current.meId);
    if (!actor?.perms[p]) return null;
    return actor;
  };

  return {
    addRack: async (
      code: string,
      zone: string,
      note: string,
    ): Promise<string | null> => {
      if (!actorWith('create_rack')) return 'Missing create_rack.';
      const c = code.trim().toUpperCase();
      if (!c) return 'Code is required.';
      if (snap.current.racks.some(r => r.code === c)) {
        return 'That rack code already exists.';
      }
      const id = snap.current.godownId;
      const owner = snap.current.meId;
      if (!id || !owner) return 'Not signed in.';
      const {data, error} = await supabase
        .from('racks')
        .insert({
          godown_id: id,
          code: c,
          zone: zone.trim(),
          note: note.trim(),
          created_by: owner,
        })
        .select('id, code, zone, note, fill_level, qr_token, fill_updated_at')
        .single();
      if (error) return friendlyError(error, 'Could not create rack.');
      const rack = mapRack(data);
      setters.setRacks(prev => [...prev, rack]);
      snap.current = {...snap.current, racks: [...snap.current.racks, rack]};
      vibrateSuccess();
      say(`Rack ${c} created.`);
      return null;
    },
    updateRack: async (
      code: string,
      zone: string,
      note: string,
    ): Promise<string | null> => {
      if (!actorWith('edit_rack')) return 'Missing edit_rack.';
      const rack = snap.current.racks.find(r => r.code === code);
      if (!rack) return 'Unknown rack.';
      const {error} = await supabase
        .from('racks')
        .update({zone: zone.trim(), note: note.trim()})
        .eq('id', rack.id);
      if (error) return friendlyError(error, 'Could not save rack.');
      const next = snap.current.racks.map(r =>
        r.id === rack.id
          ? {...r, zone: zone.trim(), note: note.trim()}
          : r,
      );
      snap.current = {...snap.current, racks: next};
      setters.setRacks(next);
      vibrateSuccess();
      say(`Rack ${code} saved.`);
      return null;
    },
    archiveRack: async (code: string): Promise<string | null> => {
      if (!actorWith('archive_rack')) return 'Missing archive_rack.';
      const rack = snap.current.racks.find(r => r.code === code);
      if (!rack) return 'Unknown rack.';
      const held = Object.values(snap.current.stock[code] || {}).reduce(
        (n, q) => n + (q?.onHand || 0),
        0,
      );
      if (held > 0) {
        return `Empty the rack before archive. ${held} units remain.`;
      }
      const {error} = await supabase.rpc('archive_rack', {p_rack_id: rack.id});
      if (error) return friendlyError(error, 'Could not archive rack.');
      const next = snap.current.racks.filter(r => r.id !== rack.id);
      snap.current = {...snap.current, racks: next};
      setters.setRacks(next);
      vibrateSuccess();
      say(`Rack ${code} archived.`);
      return null;
    },
    addUser: async (
      name: string,
      email: string,
      password: string,
      template: RoleTemplate,
    ): Promise<string | null> => {
      if (!actorWith('manage_users')) return 'Missing manage_users.';
      const n = name.trim();
      const e = email.trim().toLowerCase();
      if (!n) return 'Name is required.';
      if (!e.includes('@')) return 'Email is required.';
      if (password.length < 6) {
        return 'Password must be at least 6 characters.';
      }
      if (snap.current.users.some(u => u.email === e)) {
        return 'That email already exists.';
      }
      const {error} = await supabase.rpc('create_staff', {
        p_name: n,
        p_email: e,
        p_password: password,
        p_template: toDbTemplate(template),
      });
      if (error) return friendlyError(error, 'Could not create user.');
      const peopleErr = await refreshPeople(snap, setters);
      if (peopleErr) return peopleErr;
      return null;
    },
    setUserActive: async (
      userId: string,
      active: boolean,
    ): Promise<string | null> => {
      if (!actorWith('manage_users')) return 'Missing manage_users.';
      if (userId === snap.current.meId && !active) {
        return 'You cannot disable yourself.';
      }
      const {error} = await supabase
        .from('profiles')
        .update({active})
        .eq('id', userId);
      if (error) return friendlyError(error, 'Could not update user.');
      return refreshPeople(snap, setters);
    },
    resetPassword: async (
      userId: string,
      password: string,
    ): Promise<string | null> => {
      if (!actorWith('manage_users')) return 'Missing manage_users.';
      if (password.length < 6) {
        return 'Password must be at least 6 characters.';
      }
      const {error} = await supabase.rpc('reset_staff_password', {
        p_user: userId,
        p_password: password,
      });
      if (error) return friendlyError(error, 'Could not reset password.');
      return null;
    },
    addSku: async (input: {
      barcode: string;
      name: string;
      code: string;
      pack: number;
      applyScan?: boolean;
    }): Promise<string | null> => {
      if (!actorWith('create_sku')) return 'Missing create_sku.';
      const b = input.barcode.trim();
      const n = input.name.trim();
      const c = (input.code.trim() || b).toUpperCase();
      if (!b) return 'Barcode is required.';
      if (!n) return 'Name is required.';
      if (!input.pack || input.pack < 1) return 'Pack qty must be at least 1.';
      const s = snap.current;
      if (s.skus.some(x => x.barcode === b)) {
        return 'That barcode already exists.';
      }
      if (s.skus.some(x => x.code === c)) {
        return 'That SKU code already exists.';
      }
      if (!s.godownId || !s.meId) return 'Not signed in.';
      const {data, error} = await supabase
        .from('skus')
        .insert({
          godown_id: s.godownId,
          barcode: b,
          sku_code: c,
          name: n,
          pack_qty: input.pack,
          created_by: s.meId,
        })
        .select('id, barcode, sku_code, name, pack_qty, image_path')
        .single();
      if (error) return friendlyError(error, 'Could not create item.');
      const sku = mapSku(data);
      const next = [...s.skus, sku];
      snap.current.skus = next;
      setters.setSkus(next);
      vibrateSuccess();
      say(`${n} saved to catalog.`);
      return null;
    },
    updateSku: async (input: {
      id: string;
      name: string;
      pack: number;
    }): Promise<string | null> => {
      if (!actorWith('edit_sku')) return 'Missing edit_sku.';
      const n = input.name.trim();
      if (!n) return 'Name is required.';
      if (!input.pack || input.pack < 1) return 'Pack qty must be at least 1.';
      const {error} = await supabase
        .from('skus')
        .update({name: n, pack_qty: input.pack})
        .eq('id', input.id);
      if (error) return friendlyError(error, 'Could not save item.');
      const next = snap.current.skus.map(s =>
        s.id === input.id ? {...s, name: n, pack: input.pack} : s,
      );
      snap.current.skus = next;
      setters.setSkus(next);
      vibrateSuccess();
      say(`${n} saved.`);
      return null;
    },
    applyTemplate: async (
      userId: string,
      template: RoleTemplate,
    ): Promise<string | null> => {
      const s = snap.current;
      const actor = s.users.find(u => u.id === s.meId);
      if (!actor?.perms.manage_users) {
        say('You can apply a template only with manage_users.');
        return 'Missing manage_users.';
      }
      const {error} = await supabase.rpc('apply_role_template', {
        p_user: userId,
        p_template: toDbTemplate(template),
      });
      if (error) {
        const msg = friendlyError(error, 'Could not apply template.');
        say(msg);
        return msg;
      }
      return refreshPeople(snap, setters);
    },
    togglePerm: async (
      userId: string,
      key: Permission,
    ): Promise<string | null> => {
      const s = snap.current;
      const actor = s.users.find(u => u.id === s.meId);
      const target = s.users.find(u => u.id === userId);
      if (!target) return 'User missing.';
      const locked =
        target.template === 'Admin' ||
        (target.id === actor?.id && key === 'manage_users');
      if (locked) {
        const msg =
          target.template === 'Admin'
            ? 'Admin always has every permission.'
            : 'You cannot remove manage_users from yourself.';
        say(msg);
        return msg;
      }
      if (!actor?.perms.manage_permissions) {
        say('Only manage_permissions can flip individual ticks.');
        return 'Missing manage_permissions.';
      }
      const on = !!target.perms[key];
      const {error} = await supabase.rpc('set_permission', {
        p_user: userId,
        p_permission: key,
        p_granted: !on,
      });
      if (error) {
        const msg = friendlyError(error, 'Could not change permission.');
        say(msg);
        return msg;
      }
      return refreshPeople(snap, setters);
    },
  };
};
