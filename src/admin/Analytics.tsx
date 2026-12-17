import { useMemo } from 'react';
import { Download } from 'lucide-react';
import { QUESTIONS, QuestionId } from '../lib/survey';
import { Ev, FAILED, HIGH_INTENT, Resp, countBy, daily, distribution, funnel, median, pct } from './data';
import { exportAggregates, exportBusiness, exportResponses } from './exports';
import { DistChart, Empty, GrowthChart, Kpi, Section, SimpleBars, useLang } from './ui';

export function computeKpis(rows: Resp[], evs: Ev[]) {
  const f = funnel(evs);
  const n = rows.length;
  const joined = rows.filter((r) => r.joined_waitlist).length;
  return {
    n,
    joined,
    individuals: rows.filter((r) => r.customer_segment !== 'business_owner').length,
    business: rows.filter((r) => r.customer_segment === 'business_owner').length,
    syria: rows.filter((r) => r.geographic_region !== 'outside').length,
    outside: rows.filter((r) => r.geographic_region === 'outside').length,
    completionRate: f.rate,
    funnel: f,
    conversion: n ? (joined / n) * 100 : null,
    failures: rows.filter((r) => FAILED.includes(r.failed_payment_frequency ?? '')).length,
    highIntent: rows.filter((r) => HIGH_INTENT.includes(r.purchase_intent)).length,
    medianSec: median(rows.map((r) => r.completion_duration ?? NaN).filter((x) => x > 0)),
    interviews: rows.filter((r) => r.interview_volunteer).length,
  };
}

const share = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(0)}%` : '—');

export function Overview({ rows, evs }: { rows: Resp[]; evs: Ev[] }) {
  const { tr, lang } = useLang();
  const k = useMemo(() => computeKpis(rows, evs), [rows, evs]);
  const growth = useMemo(() => daily(rows.map((r) => r.created_at)), [rows]);
  const wlGrowth = useMemo(() => daily(rows.filter((r) => r.joined_waitlist_at).map((r) => r.joined_waitlist_at!)), [rows]);
  const sources = useMemo(() => countBy(rows, (r) => r.referral_source ?? 'unknown').map((x) => ({ name: x.key, value: x.count })), [rows]);
  const qLabel = (q: string) => (q in QUESTIONS ? QUESTIONS[q as QuestionId][lang === 'ar' ? 'ar' : 'en'] : q === '(landing)' ? tr('Before first question', 'قبل السؤال الأول') : q);
  const abandon = k.funnel.abandon.sort((a, b) => b.count - a.count).map((a) => ({ name: qLabel(a.q), value: a.count }));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Kpi label={tr('Completed responses', 'ردود مكتملة')} value={k.n} />
        <Kpi label={tr('Waiting-list registrations', 'تسجيلات قائمة الانتظار')} value={k.joined} sub={tr('unique (deduplicated)', 'فريدة بعد إزالة التكرار')} />
        <Kpi label={tr('Individuals', 'أفراد')} value={k.individuals} sub={share(k.individuals, k.n)} />
        <Kpi label={tr('Businesses', 'شركات')} value={k.business} sub={share(k.business, k.n)} />
        <Kpi label={tr('Residents in Syria', 'مقيمون في سوريا')} value={k.syria} sub={share(k.syria, k.n)} />
        <Kpi label={tr('Outside Syria', 'خارج سوريا')} value={k.outside} sub={tr('not in domestic market', 'خارج السوق المحلي')} />
        <Kpi label={tr('Survey completion rate', 'معدل إكمال الاستبيان')} value={pct(k.completionRate, 0)} sub={`${k.funnel.completed} / ${k.funnel.started} ${tr('started', 'بدأوا')}`} />
        <Kpi label={tr('Waiting-list conversion', 'التحويل إلى قائمة الانتظار')} value={pct(k.conversion, 0)} />
        <Kpi label={tr('Recent payment failures', 'تعثّر دفع مؤخراً')} value={k.failures} sub={tr('≥1 failure in last 30 days', 'مرة على الأقل خلال 30 يوماً')} />
        <Kpi label={tr('High-intent respondents', 'نية استخدام مرتفعة')} value={k.highIntent} sub={tr('first week or first month', 'أول أسبوع أو أول شهر')} />
        <Kpi label={tr('Median completion time', 'الوسيط لمدة الإكمال')} value={k.medianSec === null ? '—' : `${Math.round(k.medianSec)}s`} />
        <Kpi label={tr('Interview volunteers', 'متطوعون للمقابلة')} value={k.interviews} />
      </div>
      <p className="text-[12px] leading-5 text-ink-mute">
        {tr('Completion rate is based on anonymous funnel events and responds to the date and data-type filters only. High intent is stated intention, not a confirmed customer.',
          'يُحسب معدل الإكمال من أحداث مجهولة الهوية ويتأثر بفلتر التاريخ ونوع البيانات فقط. النية المرتفعة تعبير عن نية وليست عميلاً مؤكداً.')}
      </p>
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title={tr('Daily response growth', 'نمو الردود اليومي')} note={tr('Green: cumulative. Amber: per day.', 'الأخضر: تراكمي. البني: يومي.')}><GrowthChart data={growth} label={tr('Total', 'الإجمالي')} /></Section>
        <Section title={tr('Waiting-list growth', 'نمو قائمة الانتظار')}><GrowthChart data={wlGrowth} label={tr('Total', 'الإجمالي')} /></Section>
        <Section title={tr('Survey abandonment by question', 'التسرّب حسب السؤال')} note={tr('Sessions that started but did not finish, by the last question they saw.', 'جلسات بدأت ولم تكتمل، حسب آخر سؤال ظهر لها.')}>
          {abandon.length ? <SimpleBars data={abandon} /> : <Empty text={tr('No abandoned sessions.', 'لا توجد جلسات متروكة.')} />}
        </Section>
        <Section title={tr('Acquisition source', 'مصدر الوصول')} note={tr('From ?src= / utm_source links, else the referring site. In-app browsers often send no referrer (shown as direct).', 'من روابط ‎?src=‎ أو utm_source، وإلا من الموقع المُحيل. متصفحات التطبيقات غالباً لا ترسل المُحيل (تظهر كـ direct).')}>
          <SimpleBars data={sources} />
        </Section>
      </div>
    </div>
  );
}

export const MARKET_SECTIONS: { qid: QuestionId; en: string; ar: string }[] = [
  { qid: 'geographic_region', en: 'Geographic distribution', ar: 'التوزع الجغرافي' },
  { qid: 'customer_segment', en: 'Customer segmentation', ar: 'شرائح العملاء' },
  { qid: 'financial_needs', en: 'Financial service demand', ar: 'الطلب على الخدمات المالية' },
  { qid: 'current_payment_methods', en: 'Current payment methods', ar: 'وسائل الدفع الحالية' },
  { qid: 'failed_payment_frequency', en: 'Payment failures (last 30 days)', ar: 'تعثّر الدفع (آخر 30 يوماً)' },
  { qid: 'current_monthly_spending_range', en: 'Current monthly spending', ar: 'الإنفاق الشهري الحالي' },
  { qid: 'additional_monthly_spending_range', en: 'Additional unmet monthly spending', ar: 'الإنفاق الإضافي غير الملبّى' },
  { qid: 'incoming_monthly_payment_range', en: 'Incoming international payments', ar: 'الدفعات الدولية الواردة' },
  { qid: 'incoming_payment_status', en: 'Actual vs confirmed unmet vs speculative incoming', ar: 'الوارد الفعلي مقابل المؤكد غير الملبّى مقابل المتوقع' },
  { qid: 'fee_willingness', en: 'Willingness to pay (fee on $100)', ar: 'الاستعداد للدفع (عمولة على 100 دولار)' },
  { qid: 'purchase_intent', en: 'Purchase intent', ar: 'نية الاستخدام' },
  { qid: 'business_size', en: 'Business size', ar: 'حجم الشركة' },
  { qid: 'business_needs', en: 'Business financial needs', ar: 'احتياجات الشركات' },
];

export function Market({ rows }: { rows: Resp[] }) {
  const { tr } = useLang();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button className="btn-outline" onClick={() => exportResponses(rows)}><Download size={14} />{tr('Anonymized responses CSV', 'الردود مجهولة الهوية CSV')}</button>
        <button className="btn-outline" onClick={() => exportAggregates(rows)}><Download size={14} />{tr('Aggregated statistics CSV', 'الإحصاءات الإجمالية CSV')}</button>
        <button className="btn-outline" onClick={() => exportBusiness(rows)}><Download size={14} />{tr('Business responses CSV', 'ردود الشركات CSV')}</button>
      </div>
      <p className="text-[12px] text-ink-mute">{tr(`n = ${rows.length} responses in current filter. Exports respect the active filters.`, `عدد الردود ضمن الفلتر: ${rows.length}. التصدير يلتزم بالفلاتر الحالية.`)}</p>
      <div className="grid gap-5 lg:grid-cols-2">
        {MARKET_SECTIONS.map((s) => (
          <Section key={s.qid} title={tr(s.en, s.ar)}>
            <DistChart dist={distribution(rows, s.qid)} title={tr(s.en, s.ar)} />
          </Section>
        ))}
      </div>
    </div>
  );
}
