import {useMemo} from 'react';

import {useAppData} from '../store/AppStore';
import type {Lang} from '../store/persist';

/**
 * LANGUAGE — the active language and the font chain that goes with it.
 *
 * Onest carries no Telugu or Devanagari glyphs. The design's declared
 * fallback chain is
 *
 *   Onest, "Noto Sans", "Noto Sans Telugu", "Noto Sans Devanagari",
 *   system-ui, sans-serif
 *
 * React Native does not honour a CSS font stack, so the chain cannot simply
 * be written out: a single `fontFamily` string is looked up as one name. The
 * app therefore picks the primary family per language and keeps the system
 * fallback implicit.
 *
 * English keeps Onest, which already falls back correctly for Latin and for
 * the occasional symbol. Telugu and Hindi switch the whole family, because
 * those scripts must be set in Noto throughout — mixing Onest metrics with
 * Noto within one line produces visibly uneven baselines, which is worse than
 * losing Onest's numerals.
 */

/** The family each language is set in. */
export const FONT_BY_LANG: Record<Lang, 'Onest' | 'NotoSansTelugu' | 'NotoSansDevanagari'> = {
  en: 'Onest',
  te: 'NotoSansTelugu',
  hi: 'NotoSansDevanagari',
};

/** Nominal weights in the design: 400 and 500 only for the Noto fallbacks. */
export const NOTO_WEIGHTS = ['NotoSansTelugu-Regular', 'NotoSansTelugu-Medium'] as const;

export interface LangInfo {
  lang: Lang;
  /** Family name to hand to `fontFamily`. */
  family: string;
  /** True when the active language is not set in Onest. */
  needsFallback: boolean;
}

/** The active language, resolved. Defaults to English. */
export const useLang = (): LangInfo => {
  const {lang} = useAppData();
  const resolved: Lang = lang === 'te' || lang === 'hi' ? lang : 'en';
  return useMemo(
    () => ({
      lang: resolved,
      family: FONT_BY_LANG[resolved],
      needsFallback: resolved !== 'en',
    }),
    [resolved],
  );
};
