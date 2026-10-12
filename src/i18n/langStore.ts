import type {Lang} from '../store/persist';
import {tr, type TrParams} from './dict';

/**
 * THE LANGUAGE, FOR SCREENS THAT RENDER BEFORE THE STORE EXISTS.
 *
 * Three screens are picker-facing and sit outside the store's React tree:
 * `2 — Sign in` (there is no session yet), `3 — Update needed` (App blocks on
 * the minimum version before it mounts a navigator) and `4 — Something broke`
 * (the boundary wraps everything, including the store's own provider). They
 * still have to speak the picker's language — a Telugu picker whose phone is
 * too old to run the app must be told why in Telugu — and none of them can call
 * `useStrings()`, which reads the language out of the store context.
 *
 * So the resolved language is also kept in a module-level cache, written by the
 * two places that already know it: `loadPrefs()` on the way in and the store's
 * `setLang` on every change. `useStrings()` remains the hook screens use; this
 * is only the non-React reader, and it is why `loadPrefs` has to be the writer
 * — it resolves before anything renders.
 *
 * The cost is honest: on a cold start the very first paint, before prefs have
 * been read, is English. Every one of the three screens is reached after that
 * read except the crash boundary, which is the one case where falling back to
 * English is the right answer anyway.
 */

export const LANGS: Array<{code: Lang; label: string}> = [
  {code: 'en', label: 'English'},
  {code: 'te', label: 'తెలుగు'},
  {code: 'hi', label: 'हिन्दी'},
];

let current: Lang = 'en';

/** Record the resolved language. Called by `loadPrefs` and by the store. */
export const setCurrentLang = (lang: Lang): void => {
  current = lang === 'te' || lang === 'hi' ? lang : 'en';
};

/** The resolved language, for code that cannot use a hook. */
export const currentLang = (): Lang => current;

/**
 * Translate outside React, with {name} interpolation. Falls back to the
 * English string, and to the key itself if the key is unknown, exactly as
 * `useStrings` does.
 */
export const sharedTr = (key: string, params?: TrParams): string =>
  tr(currentLang(), key, params);
