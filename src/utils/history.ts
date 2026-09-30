import AsyncStorage from '@react-native-async-storage/async-storage';
import { BarcodeResult } from '../types';

const KEY = 'arrange:scan-history';

export const loadHistory = async (): Promise<BarcodeResult[]> => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveHistory = async (items: BarcodeResult[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // ignore
  }
};

export const appendHistory = async (item: BarcodeResult): Promise<BarcodeResult[]> => {
  const history = await loadHistory();
  const next = [item, ...history];
  await saveHistory(next);
  return next;
};

export const clearHistory = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
};
