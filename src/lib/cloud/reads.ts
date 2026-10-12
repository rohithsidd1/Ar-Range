import {supabase} from '../supabase';
import {currentLang} from '../../i18n/langStore';
import {translateError} from '../cloud';

export const pollSinceDefault = (): string => new Date(0).toISOString();

export const fetchPollRaw = async (since: string): Promise<{data: unknown | null; error: string | null}> => {
  const {data, error} = await supabase.rpc('poll_changes', {p_since: since});
  if (error) return {data: null, error: translateError(error, currentLang())};
  return {data: data ?? null, error: null};
};
