// Notification copy, rendered from row params — mirrors
// supabase/functions/push/strings.json; keep the two in step. Values such
// as names, racks and numbers are data and stay untranslated.

import type {Lang} from '../store/persist';
import type {IssueKind, IssueResolution, NotificationKind} from '../store/types';

export type NotificationParams = Record<string, string | number | null | undefined>;

type Copy = {title: string; body: string};

type LangPack = Record<NotificationKind, Copy> & {
  takenTitle: string;
  takenBody: string;
  issueKind: Record<IssueKind, string>;
  resolution: Record<IssueResolution, string>;
};

const en: LangPack = {
  sheet_assigned: {title: 'New sheet: {number}', body: '{lines} lines · {units} units · {rack}'},
  sheet_reassigned: {title: '{number} reassigned', body: '{number} was moved to {picker}'},
  takenTitle: '{number} taken back',
  takenBody: '{number} was taken back',
  sheet_cancelled: {title: '{number} cancelled', body: '{reason}'},
  sheet_completed: {title: 'Sheet complete: {number}', body: '{number} · {lines} lines · {units} units shelved'},
  sheet_picked: {title: 'Ready at the desk: {number}', body: '{number} is at the desk · {lines} lines'},
  line_escalated: {title: 'Problem on {number}', body: '{requester} · {item} at {rack} · {kind}'},
  issue_resolved: {title: '{number}: {resolution}', body: '{item} at {rack}'},
  catalog_request: {title: 'New item request', body: '{barcode} · {name} · by {requester}'},
  catalog_approved: {title: '{name} is in the catalog', body: '{barcode} · pack {pack}. You can add it to your sheet now'},
  catalog_rejected: {title: 'Request declined: {name}', body: '{reason}'},
  rack_request: {title: 'Rack requested: {item}', body: '{item} · {scope} · by {requester}'},
  rack_request_approved: {title: 'Rack approved: {item}', body: '{item} → {rack}'},
  rack_request_rejected: {title: 'Rack request declined: {item}', body: '{reason}'},
  line_backlogged: {title: 'Bring to desk: {item}', body: '{number} · {qty} {item} to the desk'},
  backlog_received: {title: 'At the desk: {item}', body: '{number} · {qty} {item}'},
  backlog_reissued: {title: 'Back on the shelf: {item}', body: '{number} · {qty} {item} · {rack}'},
  issueKind: {
    rack_full: 'Rack full',
    short_stock: 'Short stock',
    wrong_item: 'Wrong item',
    damaged: 'Damaged',
    other: 'Other',
  },
  resolution: {
    accepted_count: 'Count accepted',
    rack_changed: 'Rack changed',
    sent_back: 'Try again',
    dismissed: 'Dismissed',
    to_backlog: 'To desk',
  },
};

const te: LangPack = {
  sheet_assigned: {title: 'కొత్త షీట్: {number}', body: '{lines} లైన్లు · {units} యూనిట్లు · {rack}'},
  sheet_reassigned: {title: '{number} మార్చారు', body: '{number} ను {picker} కు ఇచ్చారు'},
  takenTitle: '{number} వెనక్కి తీసుకున్నారు',
  takenBody: '{number} వెనక్కి తీసుకున్నారు',
  sheet_cancelled: {title: '{number} రద్దు చేశారు', body: '{reason}'},
  sheet_completed: {title: 'షీట్ పూర్తయింది: {number}', body: '{number} · {lines} లైన్లు · {units} యూనిట్లు పెట్టారు'},
  sheet_picked: {title: 'డెస్క్ దగ్గర సిద్ధం: {number}', body: '{number} డెస్క్ దగ్గర ఉంది · {lines} లైన్లు'},
  line_escalated: {title: '{number} మీద సమస్య', body: '{requester} · {rack} దగ్గర {item} · {kind}'},
  issue_resolved: {title: '{number}: {resolution}', body: '{rack} దగ్గర {item}'},
  catalog_request: {title: 'కొత్త ఐటెమ్ అభ్యర్థన', body: '{barcode} · {name} · {requester} అడిగారు'},
  catalog_approved: {title: '{name} కేటలాగ్‌లో ఉంది', body: '{barcode} · పెట్టెకు {pack}. ఇప్పుడు షీట్‌లో చేర్చండి'},
  catalog_rejected: {title: 'అభ్యర్థన తిరస్కరించారు: {name}', body: '{reason}'},
  rack_request: {title: 'ర్యాక్ అభ్యర్థన: {item}', body: '{item} · {scope} · {requester} అడిగారు'},
  rack_request_approved: {title: 'ర్యాక్ ఆమోదం: {item}', body: '{item} → {rack}'},
  rack_request_rejected: {title: 'ర్యాక్ అభ్యర్థన తిరస్కారం: {item}', body: '{reason}'},
  line_backlogged: {title: 'డెస్క్‌కు తీసుకురండి: {item}', body: '{number} · {qty} {item} డెస్క్‌కు'},
  backlog_received: {title: 'డెస్క్ దగ్గర: {item}', body: '{number} · {qty} {item}'},
  backlog_reissued: {title: 'తిరిగి షెల్ఫ్‌లో: {item}', body: '{number} · {qty} {item} · {rack}'},
  issueKind: {
    rack_full: 'ర్యాక్ నిండింది',
    short_stock: 'స్టాక్ తక్కువ',
    wrong_item: 'తప్పు వస్తువు',
    damaged: 'పాడైంది',
    other: 'ఇతర',
  },
  resolution: {
    accepted_count: 'లెక్క ఆమోదించారు',
    rack_changed: 'ర్యాక్ మార్చారు',
    sent_back: 'మళ్లీ ప్రయత్నించండి',
    dismissed: 'కొట్టివేశారు',
    to_backlog: 'డెస్క్‌కు',
  },
};

const hi: LangPack = {
  sheet_assigned: {title: 'नई शीट: {number}', body: '{lines} लाइनें · {units} यूनिट · {rack}'},
  sheet_reassigned: {title: '{number} बदली', body: '{number} को {picker} को दी'},
  takenTitle: '{number} वापस ले ली',
  takenBody: '{number} वापस ले ली',
  issue_resolved: {title: '{number}: {resolution}', body: '{rack} पर {item}'},
  sheet_cancelled: {title: '{number} रद्द की', body: '{reason}'},
  sheet_completed: {title: 'शीट पूरी: {number}', body: '{number} · {lines} लाइनें · {units} यूनिट रखे'},
  sheet_picked: {title: 'डेस्क पर तैयार: {number}', body: '{number} डेस्क पर है · {lines} लाइनें'},
  line_escalated: {title: '{number} पर दिक्कत', body: '{requester} · {rack} पर {item} · {kind}'},
  catalog_request: {title: 'नया आइटम अनुरोध', body: '{barcode} · {name} · {requester} ने मांगा'},
  catalog_approved: {title: '{name} कैटलॉग में है', body: '{barcode} · पैक {pack}। अब शीट में जोड़ें'},
  catalog_rejected: {title: 'अनुरोध ठुकराया: {name}', body: '{reason}'},
  rack_request: {title: 'रैक अनुरोध: {item}', body: '{item} · {scope} · {requester} ने मांगा'},
  rack_request_approved: {title: 'रैक माना: {item}', body: '{item} → {rack}'},
  rack_request_rejected: {title: 'रैक अनुरोध ठुकराया: {item}', body: '{reason}'},
  line_backlogged: {title: 'डेस्क पर लाएँ: {item}', body: '{number} · {qty} {item} डेस्क पर'},
  backlog_received: {title: 'डेस्क पर: {item}', body: '{number} · {qty} {item}'},
  backlog_reissued: {title: 'वापस शेल्फ़ पर: {item}', body: '{number} · {qty} {item} · {rack}'},
  issueKind: {
    rack_full: 'रैक भरा',
    short_stock: 'स्टॉक कम',
    wrong_item: 'ग़लत सामान',
    damaged: 'ख़राब',
    other: 'अन्य',
  },
  resolution: {
    accepted_count: 'गिनती मानी',
    rack_changed: 'रैक बदला',
    sent_back: 'फिर कोशिश करें',
    dismissed: 'खारिज',
    to_backlog: 'डेस्क पर',
  },
};

export const NOTIFICATION_STRINGS: Record<Lang, LangPack> = {en, te, hi};

const fill = (tpl: string, params: NotificationParams): string =>
  tpl.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = params[k];
    return v == null ? '' : String(v);
  });

export const renderNotification = (
  kind: NotificationKind,
  params: NotificationParams | null | undefined,
  lang: Lang,
): Copy => {
  const pack = NOTIFICATION_STRINGS[lang] ?? NOTIFICATION_STRINGS.en;
  const p: NotificationParams = Object.create(null) as NotificationParams;
  if (params && typeof params === 'object' && !Array.isArray(params)) {
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'string' ||
          (typeof value === 'number' && Number.isFinite(value)) || value == null) {
        p[key] = value;
      }
    }
  }
  if (kind === 'line_escalated' && typeof p.kind === 'string') {
    p.kind = Object.prototype.hasOwnProperty.call(pack.issueKind, p.kind)
      ? pack.issueKind[p.kind as IssueKind] : p.kind;
    if (p.counted != null && p.counted !== '') {
      const base = fill(pack.line_escalated.body, p);
      return {title: fill(pack.line_escalated.title, p), body: `${base} · ${p.counted}`};
    }
  }
  if (kind === 'issue_resolved') {
    if (typeof p.resolution === 'string') {
      p.resolution = Object.prototype.hasOwnProperty.call(pack.resolution, p.resolution)
        ? pack.resolution[p.resolution as IssueResolution] : p.resolution;
    }
    if (p.newRack != null && p.newRack !== '') {
      return {
        title: fill(pack.issue_resolved.title, p),
        body: `${p.item ?? ''}: ${p.rack ?? ''} → ${p.newRack}`,
      };
    }
    const base = fill(pack.issue_resolved.body, p);
    return {
      title: fill(pack.issue_resolved.title, p),
      body: p.note ? `${base} · ${p.note}` : base,
    };
  }
  if (kind === 'sheet_reassigned' && (p.picker == null || p.picker === '')) {
    return {title: fill(pack.takenTitle, p), body: fill(pack.takenBody, p)};
  }
  const tpl = pack[kind];
  if (!tpl || typeof tpl !== 'object' || !('title' in tpl)) {
    return {title: kind, body: ''};
  }
  return {title: fill(tpl.title, p), body: fill(tpl.body, p)};
};
