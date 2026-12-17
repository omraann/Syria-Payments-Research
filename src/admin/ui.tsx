import { createContext, useContext, useEffect, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { Dist } from './data';

// ------------------------------------------------------------------ language
export type Lang = 'en' | 'ar';
const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'en', setLang: () => {} });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try { return (localStorage.getItem('spr_admin_lang') as Lang) || 'en'; } catch { return 'en'; }
  });
  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem('spr_admin_lang', l); } catch { /* ignore */ }
  };
  useEffect(() => {
    const html = document.documentElement;
    const prev = { dir: html.dir, lang: html.lang };
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    html.lang = lang;
    return () => { html.dir = prev.dir; html.lang = prev.lang; };
  }, [lang]);
  return <LangCtx.Provider value={{ lang, setLang }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  const { lang, setLang } = useContext(LangCtx);
  const tr = (en: string, ar: string) => (lang === 'ar' ? ar : en);
  return { lang, setLang, tr };
}

// ------------------------------------------------------------------ primitives
export const EMERALD = '#0F7552';
export const PALETTE = ['#0F7552', '#3E8F73', '#7DB8A1', '#B5862B', '#6E6F69'];

export function Kpi({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card avoid-break px-4 py-4">
      <div className="text-[12px] font-medium text-ink-mute">{label}</div>
      <div className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      {sub && <div className="mt-1 text-[12px] text-ink-mute">{sub}</div>}
    </div>
  );
}

export function Section({ title, note, children, className = '' }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card avoid-break p-5 ${className}`}>
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {note && <p className="mt-1 text-[12px] leading-5 text-ink-mute">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="py-8 text-center text-sm text-ink-mute">{text}</div>;
}

/** Horizontal bar chart of a distribution, labelled with % of respondents. */
export function DistChart({ dist, title }: { dist: Dist; title?: string }) {
  const { lang, tr } = useLang();
  if (!dist.base) return <Empty text={tr('No answers in the current filter.', 'لا توجد إجابات ضمن الفلتر الحالي.')} />;
  const data = dist.rows.map((r) => ({ name: lang === 'ar' ? r.ar : r.en, pct: Number(r.pct.toFixed(1)), count: r.count }));
  const h = Math.max(140, data.length * 38 + 20);
  return (
    <div aria-label={title}>
      <div style={{ height: h }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, left: 4, bottom: 0 }}>
            <XAxis type="number" hide domain={[0, 100]} />
            <YAxis type="category" dataKey="name" width={lang === 'ar' ? 190 : 210} tick={{ fontSize: 12, fill: '#4A4B47' }} axisLine={false} tickLine={false}
              />
            <Tooltip cursor={{ fill: 'rgba(0,0,0,.03)' }} formatter={(v: number, _n, p) => [`${v}% (n=${(p.payload as { count: number }).count})`, tr('Respondents', 'المشاركون')]} />
            <Bar dataKey="pct" fill={EMERALD} radius={[0, 3, 3, 0]} barSize={18} isAnimationActive={false}>
              <LabelList dataKey="pct" position="right" formatter={(v: number) => `${v}%`} style={{ fontSize: 11, fill: '#1B1C1A' }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-ink-mute">
        {tr(`Base: ${dist.base} respondents who were shown and answered this question.`, `الأساس: ${dist.base} مشاركاً عُرض عليهم السؤال وأجابوا عنه.`)}
        {dist.multi && ' ' + tr('Multiple answers allowed — percentages are of respondents and may total more than 100%.', 'يُسمح بأكثر من إجابة — النسب من عدد المشاركين وقد يتجاوز مجموعها 100%.')}
        {dist.notApplicable > 0 && ' ' + tr(`Not applicable (skipped by branching): ${dist.notApplicable}.`, `لا ينطبق (تخطٍّ بحسب التفرّع): ${dist.notApplicable}.`)}
        {dist.unanswered > 0 && ' ' + tr(`Unanswered: ${dist.unanswered}.`, `بلا إجابة: ${dist.unanswered}.`)}
      </p>
    </div>
  );
}

export function SimpleBars({ data, unit = '' }: { data: { name: string; value: number }[]; unit?: string }) {
  if (!data.length) return <Empty text="—" />;
  const h = Math.max(120, data.length * 34 + 20);
  return (
    <div style={{ height: h }} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, left: 4, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12, fill: '#4A4B47' }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: 'rgba(0,0,0,.03)' }} />
          <Bar dataKey="value" fill={EMERALD} radius={[0, 3, 3, 0]} barSize={16} isAnimationActive={false}>
            <LabelList dataKey="value" position="right" formatter={(v: number) => `${v}${unit}`} style={{ fontSize: 11, fill: '#1B1C1A' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GrowthChart({ data, label }: { data: { day: string; count: number; total: number }[]; label: string }) {
  if (!data.length) return <Empty text="—" />;
  return (
    <div style={{ height: 220 }} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="#EEEAE1" vertical={false} />
          <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#6E6F69' }} tickFormatter={(d: string) => d.slice(5)} minTickGap={24} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6E6F69' }} />
          <Tooltip />
          <Line type="monotone" dataKey="total" name={label} stroke={EMERALD} strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="count" name="/day" stroke="#B5862B" strokeWidth={1.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Select({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: { v: string; label: string }[];
}) {
  return (
    <label className="flex flex-col gap-1 text-[12px] text-ink-mute">
      {label}
      <select className="rounded border border-line-strong bg-surface px-2 py-1.5 text-[13px] text-ink" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function NumberInput({ label, value, onChange, suffix, step = 1, min = 0 }: {
  label: string; value: number; onChange: (n: number) => void; suffix?: string; step?: number; min?: number;
}) {
  return (
    <label className="flex flex-col gap-1 text-[12px] text-ink-mute">
      {label}
      <div className="flex items-center rounded border border-line-strong bg-surface focus-within:border-emerald-600">
        <input type="number" className="w-full bg-transparent px-2 py-1.5 text-[14px] tabular-nums text-ink focus:outline-none" value={Number.isFinite(value) ? value : 0}
          min={min} step={step} onChange={(e) => onChange(Math.max(min, Number(e.target.value) || 0))} />
        {suffix && <span className="px-2 text-[12px] text-ink-mute">{suffix}</span>}
      </div>
    </label>
  );
}
