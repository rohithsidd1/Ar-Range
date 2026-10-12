import {useSession} from '../store/AppStore';
import {tr, type TrParams} from './dict';

// Strings for the current language, with {name} interpolation.
export const useStrings = () => {
  const {lang} = useSession();
  return (key: string, params?: TrParams): string => tr(lang, key, params);
};
