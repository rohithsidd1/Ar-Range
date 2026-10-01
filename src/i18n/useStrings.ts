import {useAppData} from '../store/AppStore';
import {str} from './strings';

// Strings for the current language (from prefs, default en).
export const useStrings = () => {
  const {lang} = useAppData();
  return (key: string): string => str(lang, key);
};
