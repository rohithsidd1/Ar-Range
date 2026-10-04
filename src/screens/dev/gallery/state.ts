import {useState} from 'react';

import type {Lang} from '../../../store/persist';
import type {Detent} from '../../../platform';

/**
 * THE GALLERY'S STATE, IN ONE PLACE.
 *
 * The board is interactive — a search field takes a value, a chip row selects,
 * a sheet opens — so the groups are not static specimens. Splitting the file
 * by group would otherwise mean threading fifteen `useState` pairs through
 * every group component; instead they live here, and each group destructures
 * the two or three it actually uses.
 */
export interface GalleryState {
  /* Inputs */
  q: string;
  setQ: (v: string) => void;
  field: string;
  setField: (v: string) => void;
  draft: string;
  setDraft: (v: string) => void;
  /* Selection */
  chip: string;
  setChip: (v: string) => void;
  seg: string;
  setSeg: (v: string) => void;
  step: number;
  setStep: (v: number) => void;
  tab: string;
  setTab: (v: string) => void;
  /* Toggles */
  gun: boolean;
  setGun: (v: boolean) => void;
  auto: boolean;
  setAuto: (v: boolean) => void;
  /* Sheets and dialogs */
  sheet: boolean;
  setSheet: (v: boolean) => void;
  sheetOpen: boolean;
  setSheetOpen: (v: boolean) => void;
  detent: Detent;
  setDetent: (v: Detent) => void;
  confirmed: string | null;
  setConfirmed: (v: string | null) => void;
  /* Fonts */
  fontLang: Lang;
  setFontLang: (v: Lang) => void;
}

/** The five tab items the tab-bar and rail specimens draw. */
export const GALLERY_TABS = [
  {key: 'home', label: 'Home', icon: 'inbox' as const},
  {key: 'sheets', label: 'Sheets', icon: 'clipboard-list' as const},
  {key: 'inbox', label: 'Inbox', icon: 'archive' as const},
  {key: 'stock', label: 'Stock', icon: 'boxes' as const},
  {key: 'more', label: 'More', icon: 'info' as const},
];

export const useGalleryState = (): GalleryState => {
  const [q, setQ] = useState('');
  const [field, setField] = useState('');
  const [draft, setDraft] = useState('');
  const [chip, setChip] = useState('all');
  const [seg, setSeg] = useState('one');
  const [step, setStep] = useState(18);
  const [tab, setTab] = useState('home');
  const [gun, setGun] = useState(true);
  const [auto, setAuto] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [detent, setDetent] = useState<Detent>('content');
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [fontLang, setFontLang] = useState<Lang>('en');
  return {
    q, setQ,
    field, setField,
    draft, setDraft,
    chip, setChip,
    seg, setSeg,
    step, setStep,
    tab, setTab,
    gun, setGun,
    auto, setAuto,
    sheet, setSheet,
    sheetOpen, setSheetOpen,
    detent, setDetent,
    confirmed, setConfirmed,
    fontLang, setFontLang,
  };
};
