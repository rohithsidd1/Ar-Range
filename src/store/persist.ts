import AsyncStorage from '@react-native-async-storage/async-storage';

export const LEGACY_STORAGE_KEY = '@arrange/local/v1';
const PREFS_KEY = '@arrange/prefs';

export type Prefs = {
  lastUsedRack: string;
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
    if (!raw) return {lastUsedRack: ''};
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      lastUsedRack:
        typeof parsed.lastUsedRack === 'string' ? parsed.lastUsedRack : '',
    };
  } catch {
    return {lastUsedRack: ''};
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
