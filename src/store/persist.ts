import AsyncStorage from '@react-native-async-storage/async-storage';

import {currentLang, setCurrentLang} from '../i18n/langStore';
import {tr} from '../i18n/dict';

const PREFS_KEY = '@inwhen/prefs';

export type CountMode = 'unit' | 'box';

export type Lang = 'en' | 'te' | 'hi';

export type Prefs = {
  lastUsedRack: string;
  countMode: CountMode;
  lang: Lang;
};

export async function loadPrefs(): Promise<Prefs> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) {
      setCurrentLang('en');
      return {lastUsedRack: '', countMode: 'unit', lang: 'en'};
    }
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
    setCurrentLang('en');
    return {lastUsedRack: '', countMode: 'unit', lang: 'en'};
  }
}

export async function savePrefs(prefs: Prefs): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

const localeOf = (): string => {
  const l = currentLang();
  return l === 'te' ? 'te-IN-u-nu-latn' : l === 'hi' ? 'hi-IN-u-nu-latn' : 'en-IN';
};

const dtf = (opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
  try {
    return new Intl.DateTimeFormat(localeOf(), opts);
  } catch {
    return new Intl.DateTimeFormat('en-IN', opts);
  }
};

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export const stamp = (d = new Date()) => {
  const time = dtf({hour: '2-digit', minute: '2-digit', hour12: false}).format(d);
  const day = dtf({day: 'numeric', month: 'short'}).format(d);
  const last = sameDay(d, new Date())
    ? `${tr(currentLang(), 'today')} ${time}`
    : `${day} ${time}`;
  return {time, day, last};
};

export const todayLabel = (d: Date = new Date()) => stamp(d).day;

export const yesterdayLabel = () =>
  stamp(new Date(Date.now() - 86400000)).day;

export const clockLabel = (ms?: number) =>
  stamp(ms == null ? new Date() : new Date(ms)).time;
