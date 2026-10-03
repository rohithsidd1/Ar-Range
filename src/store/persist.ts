import AsyncStorage from '@react-native-async-storage/async-storage';

import {setCurrentLang} from '../i18n/langStore';

export const LEGACY_STORAGE_KEY = '@arrange/local/v1';
const PREFS_KEY = '@arrange/prefs';

export type CountMode = 'unit' | 'box';

export type Lang = 'en' | 'te' | 'hi';

export type Prefs = {
  lastUsedRack: string;
  countMode: CountMode;
  lang: Lang;
};

export async function clearLegacyInventory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function loadPrefs(): Promise<Prefs> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return {lastUsedRack: '', countMode: 'unit', lang: 'en'};
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    const lang: Lang =
      parsed.lang === 'te' || parsed.lang === 'hi' ? parsed.lang : 'en';
    // The screens that render before the store exists read the language from
    // here; see src/i18n/langStore.ts.
    setCurrentLang(lang);
    return {
      lastUsedRack:
        typeof parsed.lastUsedRack === 'string' ? parsed.lastUsedRack : '',
      countMode: parsed.countMode === 'box' ? 'box' : 'unit',
      lang,
    };
  } catch {
    return {lastUsedRack: '', countMode: 'unit', lang: 'en'};
  }
}

export async function savePrefs(prefs: Prefs): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

export const stamp = (d = new Date()) => ({
  time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  day: `${d.getDate()} ${MONTHS[d.getMonth()]}`,
  last: `Today ${pad(d.getHours())}:${pad(d.getMinutes())}`,
});

export const todayLabel = () => stamp().day;

export const clockLabel = (ms?: number) =>
  stamp(ms == null ? new Date() : new Date(ms)).time;
