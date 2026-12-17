import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { useAdmin } from './AdminApp';
import { DEFAULT_FILTERS, applyFilters, distribution, filterEvents, usd, pct } from './data';
import { computeKpis } from './Analytics';
import { useVolumes } from './Opportunity';
import { DistChart, Kpi, useLang } from './ui';
import type { QuestionId } from '../lib/survey';

export default function Report() {
  const { tr, lang, setLang } = useLang();
  const { responses, events, filters, loading } = useAdmin();
  // The report always uses genuine data only (tests, duplicates and excluded rows removed).
  const f = useMemo(() => ({ ...filters, data: 'genuine' as const }), [filters]);
  const rows = useMemo(() => applyFilters(responses, f), [responses, f]);
  const evs = useMemo(() => filterEvents(events, f), [events, f]);
  const k = useMemo(() => computeKpis(rows, evs), [rows, evs]);
  const low = useVolumes(rows, 'low', null, null);
  const mid = useVolumes(rows, 'mid', null, null);

  const dates = rows.map((r) => r.created_at.slice(0, 10)).sort();
  const period = dates.length ? `${dates[0]} — ${dates[dates.length - 1]}` : '—';
  const filtered = JSON.stringify({ ...filters, data: 'genuine' }) !== JSON.stringify(DEFAULT_FILTERS);
  const today = new Date().toISOString().slice(0, 10);
  const share = (a: number) => (k.n ? `${((a / k.n) * 100).toFixed(0)}%` : '—');
  const D = (qid: QuestionId) => <DistChart dist={distribution(rows, qid)} />;

  if (loading) return <div className="p-10 text-center text-ink-mute">Loading…</div>;

  return (
    <div className="bg-white">
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <Link to="/admin?tab=overview" className="btn-outline"><ArrowLeft size={15} className="rtl:rotate-180" />{tr('Dashboard', 'لوحة التحكم')}</Link>
        <button className="btn-primary py-2 text-sm" onClick={() => window.print()}><Printer size={15} />{tr('Print / Save as PDF', 'طباعة / حفظ PDF')}</button>
        <button className="btn-outline" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>{lang === 'en' ? 'العربية' : 'English'}</button>
        {filtered && <span className="text-[12px] text-amber-800">{tr('Dashboard filters are applied to this report.', 'فلاتر لوحة التحكم مطبّقة على هذا التقرير.')}</span>}
      </div>

      <article className="mx-auto max-w-[860px] px-6 py-10 text-[14px] leading-7 text-ink">
        <header className="mb-10 border-b-2 border-ink pb-6">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-emerald-700">{tr('Market research report', 'تقرير دراسة سوق')}</p>
          <h1 className="mt-2 text-3xl font-bold leading-tight">{tr('Demand for International Digital Payments in Syria', 'الطلب على الدفع الإلكتروني الدولي في سوريا')}</h1>
          <p className="mt-2 text-ink-soft">{tr('Independent survey of residents, freelancers, professionals and businesses', 'استبيان مستقل للأفراد والمستقلين والمهنيين والشركات')}</p>
          <p className="mt-4 text-[12px] text-ink-mute">{tr('Prepared', 'تاريخ الإعداد')}: {today} · {tr('Collection period', 'فترة الجمع')}: {period} · n = {k.n}</p>
        </header>

        <H>{tr('1. Executive summary', '1. الملخص التنفيذي')}</H>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label={tr('Completed responses', 'ردود مكتملة')} value={k.n} />
          <Kpi label={tr('Residents in Syria', 'مقيمون في سوريا')} value={k.syria} sub={share(k.syria)} />
          <Kpi label={tr('Recent payment failure', 'تعثّر دفع مؤخراً')} value={share(k.failures)} sub={`${k.failures} ${tr('respondents', 'مشاركاً')}`} />
          <Kpi label={tr('High stated intent', 'نية استخدام مرتفعة')} value={share(k.highIntent)} sub={tr('first week / month', 'أسبوع / شهر')} />
          <Kpi label={tr('Waiting-list conversion', 'التحويل لقائمة الانتظار')} value={pct(k.conversion, 0)} sub={`${k.joined}`} />
          <Kpi label={tr('Business respondents', 'شركات')} value={k.business} sub={share(k.business)} />
          <Kpi label={tr('Current outgoing (mid)', 'الصادر الحالي (منتصف)')} value={usd(mid.current.total)} sub={tr('per month, sample total', 'شهرياً، مجموع العينة')} />
          <Kpi label={tr('Actual + confirmed incoming (mid)', 'الوارد الفعلي + المؤكد (منتصف)')} value={usd(mid.actual.total + mid.confirmed.total)} sub={tr('per month, sample total', 'شهرياً، مجموع العينة')} />
        </div>

        <H>{tr('2. Research methodology', '2. منهجية البحث')}</H>
        <p>{tr(
          `Voluntary, anonymous online questionnaire (version v1) of 10 core questions plus 2 optional business questions, distributed through social and messaging channels. Questions adapt to earlier answers: respondents only see questions relevant to them, and skipped questions are recorded as "not applicable" rather than zero. Monetary questions use ranges; "don't know" answers are excluded from monetary totals and reported separately. Contact details were optional, collected only after the research answers were saved, and are excluded from this report. Test submissions, flagged duplicates and manually excluded responses are removed. Median completion time: ${k.medianSec === null ? '—' : Math.round(k.medianSec) + ' seconds'}. Completion rate of started surveys: ${pct(k.completionRate, 0)}.`,
          `استبيان إلكتروني طوعي ومجهول الهوية (الإصدار v1) من 10 أسئلة أساسية وسؤالين اختياريين للشركات، وُزّع عبر قنوات التواصل الاجتماعي والمراسلة. تتكيّف الأسئلة مع الإجابات السابقة، ويُسجَّل السؤال المتخطّى على أنه "لا ينطبق" وليس صفراً. الأسئلة المالية بفئات، وتُستبعد إجابات "لا أعرف" من المجاميع وتُعرض منفصلة. بيانات التواصل اختيارية وجُمعت بعد حفظ الإجابات، ولا تظهر في هذا التقرير. استُبعدت ردود الاختبار والمكررة والمستبعدة يدوياً. الوسيط لمدة الإكمال: ${k.medianSec === null ? '—' : Math.round(k.medianSec) + ' ثانية'}. معدل الإكمال: ${pct(k.completionRate, 0)}.`)}</p>

        <H>{tr('3. Respondent demographics and segments', '3. الخصائص والشرائح')}</H>
        <Two a={<Sub t={tr('Customer segment', 'الشريحة')}>{D('customer_segment')}</Sub>} b={<Sub t={tr('Geographic coverage', 'التغطية الجغرافية')}>{D('geographic_region')}</Sub>} />
        <p className="mt-3 text-[13px] text-ink-soft">{tr(`${k.outside} respondents (${share(k.outside)}) live outside Syria; they are shown separately and should not be counted as the domestic addressable market.`, `${k.outside} مشاركاً (${share(k.outside)}) يقيمون خارج سوريا؛ يُعرضون منفصلين ولا يُحتسبون ضمن السوق المحلي.`)}</p>

        <H brk>{tr('4. Current payment problems', '4. مشكلات الدفع الحالية')}</H>
        <Two a={<Sub t={tr('Services needed', 'الخدمات المطلوبة')}>{D('financial_needs')}</Sub>} b={<Sub t={tr('How they pay today', 'كيف يدفعون حالياً')}>{D('current_payment_methods')}</Sub>} />
        <Sub t={tr('Failed international payments in the last 30 days', 'تعثّر الدفعات الدولية خلال آخر 30 يوماً')}>{D('failed_payment_frequency')}</Sub>

        <H brk>{tr('5. Quantified unmet demand', '5. الطلب غير الملبّى بالأرقام')}</H>
        <VolTable rows={[
          [tr('Current outgoing spending', 'الإنفاق الصادر الحالي'), low.current, mid.current],
          [tr('Additional outgoing if payments were easy', 'الإنفاق الإضافي عند تيسّر الدفع'), low.additional, mid.additional],
        ]} />
        <Two a={<Sub t={tr('Current monthly spending', 'الإنفاق الشهري الحالي')}>{D('current_monthly_spending_range')}</Sub>} b={<Sub t={tr('Additional monthly spending', 'الإنفاق الشهري الإضافي')}>{D('additional_monthly_spending_range')}</Sub>} />

        <H brk>{tr('6. International payment opportunity (incoming)', '6. فرصة الدفعات الواردة')}</H>
        <VolTable rows={[
          [tr('Actual incoming (received today)', 'الوارد الفعلي'), low.actual, mid.actual],
          [tr('Confirmed unmet incoming', 'الوارد المؤكد غير الملبّى'), low.confirmed, mid.confirmed],
          [tr('Speculative future incoming', 'الوارد المتوقع مستقبلاً'), low.speculative, mid.speculative],
        ]} />
        <Two a={<Sub t={tr('Monthly incoming amount', 'المبلغ الوارد شهرياً')}>{D('incoming_monthly_payment_range')}</Sub>} b={<Sub t={tr('Actual vs confirmed vs speculative', 'فعلي / مؤكد / متوقع')}>{D('incoming_payment_status')}</Sub>} />

        <H brk>{tr('7. Business customer demand', '7. طلب الشركات')}</H>
        <p className="mb-3">{tr(`${k.business} business owners responded (${share(k.business)} of the sample).`, `شارك ${k.business} من أصحاب الشركات (${share(k.business)} من العينة).`)}</p>
        <Two a={<Sub t={tr('Business size', 'حجم الشركة')}>{D('business_size')}</Sub>} b={<Sub t={tr('Most important services', 'الخدمات الأهم')}>{D('business_needs')}</Sub>} />

        <H brk>{tr('8. Willingness to pay and intent', '8. الاستعداد للدفع والنية')}</H>
        <p className="mb-3 text-[13px] text-ink-soft">{tr('Fee question was explicitly framed as hypothetical, not an announced price. Stated intent is not a confirmed customer commitment.', 'سؤال العمولة طُرح كسؤال افتراضي وليس سعراً معلناً. النية المعلنة ليست التزاماً مؤكداً.')}</p>
        <Two a={<Sub t={tr('Acceptable fee on a $100 transaction', 'العمولة المقبولة على 100 دولار')}>{D('fee_willingness')}</Sub>} b={<Sub t={tr('Expected time to adopt a licensed service', 'متى يتوقعون الاستخدام')}>{D('purchase_intent')}</Sub>} />

        <H>{tr('9. Waiting-list conversion', '9. التحويل إلى قائمة الانتظار')}</H>
        <p>{tr(`${k.joined} of ${k.n} respondents (${pct(k.conversion, 0)}) voluntarily joined the waiting list after completing the survey, with explicit, separate, opt-in consent. ${k.interviews} volunteered for a follow-up interview. Registrations are deduplicated by normalized email and phone. No contact details are included in this report.`,
          `انضم ${k.joined} من أصل ${k.n} مشاركاً (${pct(k.conversion, 0)}) طوعاً إلى قائمة الانتظار بعد إكمال الاستبيان، بموافقة صريحة ومنفصلة. تطوّع ${k.interviews} لمقابلة لاحقة. أُزيل التكرار حسب البريد والهاتف. لا يتضمن هذا التقرير أي بيانات تواصل.`)}</p>

        <H brk>{tr('10. Research limitations', '10. حدود البحث')}</H>
        <ul className="list-disc space-y-1.5 ps-5">
          <li>{tr('Voluntary online sample, not a probability sample; results may not be statistically representative of the entire Syrian population.', 'عينة طوعية إلكترونية وليست احتمالية؛ قد لا تمثّل سكان سوريا إحصائياً.')}</li>
          <li>{tr('Self-selection: people with international payment needs or problems are more likely to respond. Only people with internet and social-media access were reached.', 'الاختيار الذاتي: من لديهم احتياجات أو مشكلات دفع أكثر ميلاً للمشاركة، ولم يصل الاستبيان إلا لمستخدمي الإنترنت.')}</li>
          <li>{tr('All amounts are self-reported ranges. Totals are sums for this sample only and are not extrapolated to the population. Open-ended top ranges are counted at their lower threshold.', 'المبالغ فئات مُبلَّغ عنها ذاتياً. المجاميع للعينة فقط دون تعميم. الفئات المفتوحة محتسبة بحدها الأدنى.')}</li>
          <li>{tr('Stated intent and willingness to pay typically overstate actual behaviour.', 'النية المعلنة والاستعداد للدفع عادةً أعلى من السلوك الفعلي.')}</li>
          <li>{tr('Transaction volume is not revenue or profit.', 'حجم المعاملات ليس إيراداً ولا ربحاً.')}</li>
        </ul>

        <footer className="mt-12 border-t border-line pt-4 text-[12px] leading-6 text-ink-mute">
          {tr('Disclaimer: This is an independent research initiative. It is not an operational banking or payment service, holds no financial licence, and no banking partnership is implied. The survey was voluntary and may not be statistically representative of the entire Syrian population.',
            'إخلاء مسؤولية: هذه مبادرة بحثية مستقلة، وليست خدمة مصرفية أو خدمة دفع عاملة، ولا تملك ترخيصاً مالياً، ولا تعني وجود شراكة مصرفية. الاستبيان طوعي وقد لا يمثّل سكان سوريا إحصائياً.')}
        </footer>
      </article>
    </div>
  );
}

function H({ children, brk }: { children: React.ReactNode; brk?: boolean }) {
  return <h2 className={`mb-4 mt-10 border-b border-line pb-2 text-xl font-semibold ${brk ? 'print-break' : ''}`}>{children}</h2>;
}
function Sub({ t, children }: { t: string; children: React.ReactNode }) {
  return <div className="avoid-break mt-4"><h4 className="mb-2 text-[13px] font-semibold text-ink-soft">{t}</h4>{children}</div>;
}
function Two({ a, b }: { a: React.ReactNode; b: React.ReactNode }) {
  return <div className="grid gap-6 md:grid-cols-2 print:grid-cols-1">{a}{b}</div>;
}
function VolTable({ rows }: { rows: [string, { total: number; valid: number; unknown: number }, { total: number }][] }) {
  const { tr } = useLang();
  return (
    <table className="avoid-break mb-2 w-full text-[13px]">
      <thead><tr className="border-b border-line text-ink-mute">
        <th className="py-1.5 text-start font-medium">{tr('Monthly, sample total', 'شهرياً، مجموع العينة')}</th>
        <th className="py-1.5 text-end font-medium">{tr('Conservative', 'متحفّظ')}</th>
        <th className="py-1.5 text-end font-medium">{tr('Midpoint', 'منتصف')}</th>
        <th className="py-1.5 text-end font-medium">{tr('Answers / don’t know', 'إجابات / لا أعرف')}</th>
      </tr></thead>
      <tbody className="tabular-nums">
        {rows.map(([n, l, m]) => (
          <tr key={n} className="border-b border-line/60">
            <td className="py-1.5">{n}</td><td className="py-1.5 text-end">{usd(l.total)}</td><td className="py-1.5 text-end font-semibold">{usd(m.total)}</td>
            <td className="py-1.5 text-end text-ink-mute">{l.valid} / {l.unknown}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
