// Anonymous session + acquisition source. No fingerprinting, no cookies beyond sessionStorage.
const KEY = 'spr_survey_v1';

export type Persisted = {
  sessionId: string;
  startedAt: number;
  answers: Record<string, unknown>;
  stepId?: string;
  phase: 'survey' | 'submitting' | 'waitlist' | 'done';
  responseId?: string | null;
  joined?: boolean;
  source?: Source;
  isTest?: boolean;
};

export type Source = { referral_source?: string; campaign_source?: string; campaign_medium?: string; campaign_name?: string };

export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function load(): Persisted | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Persisted) : null;
  } catch {
    return null;
  }
}
export function save(p: Persisted) {
  try { sessionStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable */ }
}
export function clear() {
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
}

const KNOWN: [RegExp, string][] = [
  [/instagram/, 'instagram'], [/whatsapp|wa\.me/, 'whatsapp'], [/telegram|t\.me/, 'telegram'],
  [/facebook|fb\./, 'facebook'], [/linkedin|lnkd/, 'linkedin'], [/twitter|x\.com|t\.co/, 'x'],
  [/tiktok/, 'tiktok'], [/google/, 'google'],
];

/** Captured automatically: ?src= / utm_* if present, otherwise the referring site. */
export function detectSource(): Source {
  try {
    const q = new URLSearchParams(window.location.search);
    const raw = q.get('src') || q.get('utm_source') || '';
    let ref = raw.toLowerCase();
    if (!ref && document.referrer) {
      const host = new URL(document.referrer).hostname.toLowerCase();
      if (host !== window.location.hostname) ref = host;
    }
    let norm = ref ? 'other' : 'direct';
    for (const [re, name] of KNOWN) if (re.test(ref)) { norm = name; break; }
    if (raw && norm === 'other') norm = raw.toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40) || 'other';
    return {
      referral_source: norm,
      campaign_source: raw || undefined,
      campaign_medium: q.get('utm_medium') || undefined,
      campaign_name: q.get('utm_campaign') || undefined,
    };
  } catch {
    return { referral_source: 'direct' };
  }
}

export const isTestMode = () => {
  try { return new URLSearchParams(window.location.search).get('test') === '1'; } catch { return false; }
};
