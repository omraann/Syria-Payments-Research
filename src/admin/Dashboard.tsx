import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileText, LogOut, RefreshCw, RotateCcw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { QUESTIONS } from '../lib/survey';
import { useAdmin } from './AdminApp';
import { DEFAULT_FILTERS, Filters, applyFilters, filterEvents } from './data';
import { Select, useLang } from './ui';
import { Market, Overview } from './Analytics';
import Opportunity from './Opportunity';
import { Responses, SettingsPanel, Waitlist } from './Manage';

const TABS = ['overview', 'market', 'opportunity', 'responses', 'waitlist', 'settings'] as const;
type Tab = (typeof TABS)[number];

export default function Dashboard() {
  const { tr, lang, setLang } = useLang();
  const { role, email, responses, events, filters, loading, error, reload } = useAdmin();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.includes(params.get('tab') as Tab) ? params.get('tab') : 'overview') as Tab;

  const rows = useMemo(() => applyFilters(responses, filters), [responses, filters]);
  const evs = useMemo(() => filterEvents(events, filters), [events, filters]);

  const tabLabel: Record<Tab, string> = {
    overview: tr('Overview', 'نظرة عامة'),
    market: tr('Market intelligence', 'معلومات السوق'),
    opportunity: tr('Financial opportunity', 'الفرصة المالية'),
    responses: tr('Responses', 'الردود'),
    waitlist: tr('Waiting list', 'قائمة الانتظار'),
    settings: tr('Settings', 'الإعدادات'),
  };
  const visibleTabs = TABS.filter((t) => role !== 'viewer' || !['waitlist'].includes(t));

  return (
    <div className="min-h-[100dvh]">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2 font-semibold"><span className="h-2 w-2 rounded-full bg-emerald-600" />Syria Payments Research</div>
          <span className="rounded bg-paper px-2 py-0.5 text-[11px] text-ink-mute">{role}</span>
          <div className="ms-auto flex flex-wrap items-center gap-2">
            <Link to="/admin/report" className="btn-outline"><FileText size={15} />{tr('Bank report', 'تقرير المصرف')}</Link>
            <button className="btn-outline" onClick={() => reload()} disabled={loading} aria-label={tr('Refresh', 'تحديث')}><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /></button>
            <button className="btn-outline" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>{lang === 'en' ? 'العربية' : 'English'}</button>
            <button className="btn-outline" onClick={() => supabase.auth.signOut()} title={email}><LogOut size={15} />{tr('Sign out', 'خروج')}</button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4" aria-label="Sections">
          {visibleTabs.map((t) => (
            <button key={t} onClick={() => setParams({ tab: t })}
              className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors ${tab === t ? 'border-emerald-600 text-ink' : 'border-transparent text-ink-mute hover:text-ink'}`}>
              {tabLabel[t]}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
        {error && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
        {!['settings', 'waitlist'].includes(tab) && <FilterBar />}
        {tab === 'overview' && <Overview rows={rows} evs={evs} />}
        {tab === 'market' && <Market rows={rows} />}
        {tab === 'opportunity' && <Opportunity rows={rows} />}
        {tab === 'responses' && <Responses rows={rows} />}
        {tab === 'waitlist' && role !== 'viewer' && <Waitlist />}
        {tab === 'settings' && <SettingsPanel />}
      </main>
    </div>
  );
}

export function FilterBar() {
  const { tr, lang } = useLang();
  const { filters, setFilters, responses } = useAdmin();
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters({ ...filters, [k]: v });
  const opt = (qid: 'customer_segment' | 'geographic_region' | 'purchase_intent') =>
    QUESTIONS[qid].options.map((o) => ({ v: o.v, label: o[lang] }));
  const sources = useMemo(() => [...new Set(responses.map((r) => r.referral_source ?? 'unknown'))].sort(), [responses]);
  const all = { v: 'all', label: tr('All', 'الكل') };
  const active = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <div className="card no-print grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-11">
      <label className="flex flex-col gap-1 text-[12px] text-ink-mute">{tr('From', 'من')}
        <input type="date" className="rounded border border-line-strong bg-surface px-2 py-1 text-[13px] text-ink" value={filters.from} onChange={(e) => set('from', e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-[12px] text-ink-mute">{tr('To', 'إلى')}
        <input type="date" className="rounded border border-line-strong bg-surface px-2 py-1 text-[13px] text-ink" value={filters.to} onChange={(e) => set('to', e.target.value)} />
      </label>
      <Select label={tr('Segment', 'الشريحة')} value={filters.segment} onChange={(v) => set('segment', v)} options={[all, ...opt('customer_segment')]} />
      <Select label={tr('Region', 'المنطقة')} value={filters.region} onChange={(v) => set('region', v)}
        options={[all, { v: 'syria', label: tr('All inside Syria', 'داخل سوريا') }, ...opt('geographic_region')]} />
      <Select label={tr('Type', 'النوع')} value={filters.kind} onChange={(v) => set('kind', v as Filters['kind'])}
        options={[all, { v: 'individual', label: tr('Individuals', 'أفراد') }, { v: 'business', label: tr('Businesses', 'شركات') }]} />
      <Select label={tr('Waiting list', 'قائمة الانتظار')} value={filters.waitlist} onChange={(v) => set('waitlist', v as Filters['waitlist'])}
        options={[all, { v: 'joined', label: tr('Joined', 'منضم') }, { v: 'not', label: tr('Not joined', 'غير منضم') }]} />
      <Select label={tr('Payment difficulty', 'صعوبات الدفع')} value={filters.difficulty} onChange={(v) => set('difficulty', v as Filters['difficulty'])}
        options={[all, { v: 'failed', label: tr('Failed ≥1 in 30 days', 'تعثّر مرة على الأقل') }, { v: 'no_failure', label: tr('No recent failure', 'دون تعثّر') }]} />
      <Select label={tr('Purchase intent', 'نية الاستخدام')} value={filters.intent} onChange={(v) => set('intent', v)} options={[all, ...opt('purchase_intent')]} />
      <Select label={tr('Source', 'المصدر')} value={filters.source} onChange={(v) => set('source', v)} options={[all, ...sources.map((s) => ({ v: s, label: s }))]} />
      <Select label={tr('Data', 'البيانات')} value={filters.data} onChange={(v) => set('data', v as Filters['data'])}
        options={[{ v: 'genuine', label: tr('Genuine only', 'حقيقية فقط') }, { v: 'test', label: tr('Test only', 'اختبار فقط') }, { v: 'all', label: tr('All incl. excluded', 'الكل مع المستبعد') }]} />
      <div className="flex items-end">
        <button className="btn-outline w-full" disabled={!active} onClick={() => setFilters(DEFAULT_FILTERS)}><RotateCcw size={14} />{tr('Reset', 'إعادة')}</button>
      </div>
    </div>
  );
}
