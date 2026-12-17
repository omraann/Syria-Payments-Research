import { supabase } from '../lib/supabase';
import { QUESTIONS, QuestionId } from '../lib/survey';

export type Resp = {
  id: string;
  anonymous_session_id: string;
  survey_version: string;
  created_at: string;
  customer_segment: string;
  geographic_region: string;
  governorate_other: string | null;
  financial_needs: string[] | null;
  current_payment_methods: string[] | null;
  failed_payment_frequency: string | null;
  current_monthly_spending_range: string | null;
  additional_monthly_spending_range: string | null;
  incoming_monthly_payment_range: string | null;
  incoming_payment_status: string | null;
  fee_willingness: string | null;
  purchase_intent: string;
  business_size: string | null;
  business_needs: string[] | null;
  referral_source: string | null;
  campaign_source: string | null;
  campaign_medium: string | null;
  campaign_name: string | null;
  completion_duration: number | null;
  completion_status: string;
  is_test: boolean;
  is_flagged_duplicate: boolean;
  exclude_from_analytics: boolean;
  quality_flag: string | null;
  admin_note: string | null;
  joined_waitlist: boolean;
  joined_waitlist_at: string | null;
  interview_volunteer: boolean;
  ip_hash: string | null;
};

export type Ev = { session_id: string; event_type: string; question_id: string | null; is_test: boolean; created_at: string };

export type WL = {
  id: string;
  survey_response_id: string | null;
  created_at: string;
  name: string | null;
  normalized_email: string | null;
  normalized_phone: string | null;
  company_name: string | null;
  customer_segment: string | null;
  early_access_consent: boolean;
  interview_consent: boolean;
  consent_timestamp: string;
  consent_version: string;
  registration_status: string;
  admin_note: string | null;
};

/** Page through a table (PostgREST caps each request at 1000 rows). */
export async function fetchAll<T>(table: string, columns = '*', order = 'created_at'): Promise<T[]> {
  const out: T[] = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase.from(table).select(columns).order(order, { ascending: true }).range(from, from + size - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < size) break;
  }
  return out;
}

// ------------------------------------------------------------------ filters
export type Filters = {
  from: string; // yyyy-mm-dd or ''
  to: string;
  segment: string;
  region: string; // all | syria | outside | <code>
  kind: 'all' | 'individual' | 'business';
  waitlist: 'all' | 'joined' | 'not';
  difficulty: 'all' | 'failed' | 'no_failure';
  intent: string;
  source: string;
  data: 'genuine' | 'test' | 'all';
};

export const DEFAULT_FILTERS: Filters = {
  from: '', to: '', segment: 'all', region: 'all', kind: 'all', waitlist: 'all', difficulty: 'all', intent: 'all', source: 'all', data: 'genuine',
};

export const FAILED = ['once', 'two_five', 'more_five'];
export const HIGH_INTENT = ['week', 'month'];

export const isGenuine = (r: Resp) => !r.is_test && !r.exclude_from_analytics && !r.is_flagged_duplicate;

function inDate(iso: string, f: Filters) {
  const d = iso.slice(0, 10);
  if (f.from && d < f.from) return false;
  if (f.to && d > f.to) return false;
  return true;
}

export function applyFilters(rows: Resp[], f: Filters): Resp[] {
  return rows.filter((r) => {
    if (f.data === 'genuine' && !isGenuine(r)) return false;
    if (f.data === 'test' && !r.is_test) return false;
    if (!inDate(r.created_at, f)) return false;
    if (f.segment !== 'all' && r.customer_segment !== f.segment) return false;
    if (f.region === 'syria' && r.geographic_region === 'outside') return false;
    else if (f.region !== 'all' && f.region !== 'syria' && r.geographic_region !== f.region) return false;
    if (f.kind === 'business' && r.customer_segment !== 'business_owner') return false;
    if (f.kind === 'individual' && r.customer_segment === 'business_owner') return false;
    if (f.waitlist === 'joined' && !r.joined_waitlist) return false;
    if (f.waitlist === 'not' && r.joined_waitlist) return false;
    if (f.difficulty === 'failed' && !FAILED.includes(r.failed_payment_frequency ?? '')) return false;
    if (f.difficulty === 'no_failure' && FAILED.includes(r.failed_payment_frequency ?? '')) return false;
    if (f.intent !== 'all' && r.purchase_intent !== f.intent) return false;
    if (f.source !== 'all' && (r.referral_source ?? 'unknown') !== f.source) return false;
    return true;
  });
}

export function filterEvents(evs: Ev[], f: Filters): Ev[] {
  return evs.filter((e) => {
    if (f.data === 'genuine' && e.is_test) return false;
    if (f.data === 'test' && !e.is_test) return false;
    return inDate(e.created_at, f);
  });
}

// ------------------------------------------------------------------ distributions
export type DistRow = { v: string; en: string; ar: string; count: number; pct: number };
export type Dist = { rows: DistRow[]; base: number; notApplicable: number; unanswered: number; multi: boolean };

export function distribution(rows: Resp[], qid: QuestionId): Dist {
  const q = QUESTIONS[qid];
  const counts = new Map<string, number>();
  let base = 0, na = 0, un = 0;
  for (const r of rows) {
    const v = (r as unknown as Record<string, unknown>)[qid];
    if (v === 'not_applicable') { na++; continue; }
    if (v === null || v === undefined || (Array.isArray(v) && v.length === 0)) {
      // multi-select questions are NULL when hidden by branching for non-business respondents
      if (qid === 'business_needs' && r.customer_segment !== 'business_owner') na++;
      else if (qid === 'current_payment_methods' && (r.financial_needs ?? []).join() === 'none') na++;
      else un++;
      continue;
    }
    base++;
    for (const x of Array.isArray(v) ? v : [v]) counts.set(x as string, (counts.get(x as string) ?? 0) + 1);
  }
  return {
    multi: q.kind === 'multi',
    base,
    notApplicable: na,
    unanswered: un,
    rows: q.options.map((o) => {
      const c = counts.get(o.v) ?? 0;
      return { v: o.v, en: o.en, ar: o.ar, count: c, pct: base ? (c / base) * 100 : 0 };
    }),
  };
}

export function countBy<T>(items: T[], key: (t: T) => string): { key: string; count: number }[] {
  const m = new Map<string, number>();
  for (const it of items) m.set(key(it), (m.get(key(it)) ?? 0) + 1);
  return [...m.entries()].map(([k, c]) => ({ key: k, count: c })).sort((a, b) => b.count - a.count);
}

export function median(xs: number[]): number | null {
  const a = xs.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

export function daily(dates: string[]): { day: string; count: number; total: number }[] {
  const m = new Map<string, number>();
  for (const d of dates) m.set(d.slice(0, 10), (m.get(d.slice(0, 10)) ?? 0) + 1);
  const days = [...m.keys()].sort();
  if (!days.length) return [];
  const out: { day: string; count: number; total: number }[] = [];
  let total = 0;
  const cur = new Date(days[0] + 'T00:00:00Z');
  const end = new Date(days[days.length - 1] + 'T00:00:00Z');
  while (cur <= end) {
    const k = cur.toISOString().slice(0, 10);
    const c = m.get(k) ?? 0;
    total += c;
    out.push({ day: k, count: c, total });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

// ------------------------------------------------------------------ money
export type Mode = 'low' | 'mid' | 'high';
export type MoneyResult = {
  total: number; valid: number; zero: number; unknown: number; notApplicable: number; unanswered: number; openEnded: number;
};

/**
 * Sum a monetary range question across respondents.
 * low = lower bounds, mid = midpoints, high = upper bounds.
 * Open-ended top ranges use the lower threshold unless an explicit scenario assumption is given.
 * Unknown / not applicable / unanswered are excluded and counted separately (never treated as zero).
 */
export function moneySum(rows: Resp[], qid: QuestionId, mode: Mode, openAssumption: number | null, only?: (r: Resp) => boolean): MoneyResult {
  const opts = QUESTIONS[qid].options;
  const res: MoneyResult = { total: 0, valid: 0, zero: 0, unknown: 0, notApplicable: 0, unanswered: 0, openEnded: 0 };
  for (const r of rows) {
    if (only && !only(r)) continue;
    const v = (r as unknown as Record<string, string | null>)[qid];
    if (v === null || v === undefined) { res.unanswered++; continue; }
    if (v === 'not_applicable') { res.notApplicable++; continue; }
    if (v === 'unknown') { res.unknown++; continue; }
    const o = opts.find((x) => x.v === v);
    if (!o || o.lo === undefined) { res.unanswered++; continue; }
    res.valid++;
    if (o.lo === 0 && o.hi === 0) { res.zero++; continue; }
    if (o.hi === null || o.hi === undefined) {
      res.openEnded++;
      res.total += openAssumption !== null && openAssumption >= o.lo ? openAssumption : o.lo;
      continue;
    }
    res.total += mode === 'low' ? o.lo : mode === 'high' ? o.hi : (o.lo + o.hi) / 2;
  }
  return res;
}

// ------------------------------------------------------------------ funnel
export function funnel(evs: Ev[]) {
  const started = new Set<string>();
  const completed = new Set<string>();
  const lastViewed = new Map<string, { q: string; t: string }>();
  const reached = new Map<string, Set<string>>();
  for (const e of evs) {
    if (e.event_type === 'survey_started') started.add(e.session_id);
    if (e.event_type === 'survey_completed') completed.add(e.session_id);
    if (e.event_type === 'question_viewed' && e.question_id) {
      const prev = lastViewed.get(e.session_id);
      if (!prev || e.created_at >= prev.t) lastViewed.set(e.session_id, { q: e.question_id, t: e.created_at });
      if (!reached.has(e.question_id)) reached.set(e.question_id, new Set());
      reached.get(e.question_id)!.add(e.session_id);
    }
  }
  const abandon = new Map<string, number>();
  for (const s of started) {
    if (completed.has(s)) continue;
    const lv = lastViewed.get(s)?.q ?? '(landing)';
    abandon.set(lv, (abandon.get(lv) ?? 0) + 1);
  }
  const startedN = started.size;
  const completedOfStarted = [...completed].filter((s) => started.has(s)).length;
  return {
    started: startedN,
    completed: completedOfStarted,
    rate: startedN ? (completedOfStarted / startedN) * 100 : null,
    abandon: [...abandon.entries()].map(([q, c]) => ({ q, count: c })),
    reached: new Map([...reached.entries()].map(([q, s]) => [q, s.size])),
  };
}

// ------------------------------------------------------------------ duplicate hints
/** Same network hash + identical answers within 30 minutes. A hint only — never auto-excluded. */
export function suspectedDuplicates(rows: Resp[]): Set<string> {
  const groups = new Map<string, Resp[]>();
  for (const r of rows) {
    if (!r.ip_hash) continue;
    const sig = [r.ip_hash, r.customer_segment, r.geographic_region, (r.financial_needs ?? []).join(), (r.current_payment_methods ?? []).join(),
      r.failed_payment_frequency, r.current_monthly_spending_range, r.additional_monthly_spending_range, r.incoming_monthly_payment_range,
      r.incoming_payment_status, r.fee_willingness, r.purchase_intent, r.business_size, (r.business_needs ?? []).join()].join('|');
    if (!groups.has(sig)) groups.set(sig, []);
    groups.get(sig)!.push(r);
  }
  const out = new Set<string>();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    g.sort((a, b) => a.created_at.localeCompare(b.created_at));
    for (let i = 1; i < g.length; i++) {
      if (new Date(g[i].created_at).getTime() - new Date(g[i - 1].created_at).getTime() < 30 * 60 * 1000) {
        out.add(g[i].id);
      }
    }
  }
  return out;
}

// ------------------------------------------------------------------ revenue scenario
export type Scenario = {
  prospects: number; conversion: number; avgOut: number; avgIn: number;
  issuingRate: number; acquiringRate: number; bankShare: number; opex: number;
};

export function scenario(s: Scenario) {
  const active = s.prospects * (s.conversion / 100);
  const outVol = active * s.avgOut;
  const inVol = active * s.avgIn;
  const gross = outVol * (s.issuingRate / 100) + inVol * (s.acquiringRate / 100);
  const retained = gross * (1 - s.bankShare / 100);
  const contribution = retained - s.opex;
  return {
    active,
    monthly: { outVol, inVol, volume: outVol + inVol, gross, retained, contribution },
    annual: { outVol: outVol * 12, inVol: inVol * 12, volume: (outVol + inVol) * 12, gross: gross * 12, retained: retained * 12, contribution: contribution * 12 },
  };
}

export const usd = (n: number) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
export const pct = (n: number | null, d = 1) => (n === null || !Number.isFinite(n) ? '—' : n.toFixed(d) + '%');
