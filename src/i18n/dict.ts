// Combined string registry. Every area file under ./strings exports
// {en, te, hi} with identical key sets; keys are unique across areas and
// merge here into one lookup for t()/sharedTr().

import type {Lang} from '../store/persist';
import {auth} from './strings/auth';
import {home} from './strings/home';
import {inbox} from './strings/inbox';
import {inventory} from './strings/inventory';
import {picker} from './strings/picker';
import {racks} from './strings/racks';
import {settings} from './strings/settings';
import {sheet} from './strings/sheet';
import {sheets} from './strings/sheets';
import {stock} from './strings/stock';
import {shared} from './strings/shared';
import {users} from './strings/users';

type Dict = Record<string, string>;

const tables: Record<Lang, Dict>[] = [
  shared,
  picker,
  auth,
  home,
  sheets,
  sheet,
  stock,
  inbox,
  racks,
  inventory,
  users,
  settings,
];

const dictionaries: Record<Lang, Dict> = {
  en: Object.assign(Object.create(null), ...tables.map(t => t.en)) as Dict,
  te: Object.assign(Object.create(null), ...tables.map(t => t.te)) as Dict,
  hi: Object.assign(Object.create(null), ...tables.map(t => t.hi)) as Dict,
};

export type TrParams = Record<string, string | number | null | undefined>;

const fill = (tpl: string, params: TrParams): string =>
  tpl.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = params[k];
    return v == null ? `{${k}}` : String(v);
  });

export const tr = (lang: Lang, key: string, params: TrParams = {}): string => {
  const table = dictionaries[lang] ?? dictionaries.en;
  const tpl = table[key] ?? dictionaries.en[key] ?? key;
  return fill(tpl, params);
};
