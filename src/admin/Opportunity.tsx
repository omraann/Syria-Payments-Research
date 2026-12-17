import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { HIGH_INTENT, Mode, MoneyResult, Resp, Scenario, moneySum, scenario, usd } from './data';
import { NumberInput, Section, useLang } from './ui';

export function useVolumes(rows: Resp[], mode: Mode, openOut: number | null, openIn: number | null) {
  return useMemo(() => ({
    current: moneySum(rows, 'current_monthly_spending_range', mode, openOut),
    additional: moneySum(rows, 'additional_monthly_spending_range', mode, openOut),
    actual: moneySum(rows, 'incoming_monthly_payment_range', mode, openIn, (r) => r.incoming_payment_status === 'actual'),
    confirmed: moneySum(rows, 'incoming_monthly_payment_range', mode, openIn, (r) => r.incoming_payment_status === 'confirmed_unmet'),
    speculative: moneySum(rows, 'incoming_monthly_payment_range', mode, openIn, (r) => r.incoming_payment_status === 'speculative'),
    incomingAll: moneySum(rows, 'incoming_monthly_payment_range', mode, openIn),
  }), [rows, mode, openOut, openIn]);
}

export function VolumeCard({ title, desc, m }: { title: string; desc: string; m: MoneyResult }) {
  const { tr } = useLang();
  return (
    <div className="card avoid-break p-4">
      <div className="text-[12px] font-medium text-ink-mute">{title}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{usd(m.total)}<span className="text-sm font-normal text-ink-mute"> /{tr('mo', 'شهر')}</span></div>
      <p className="mt-1 text-[12px] leading-5 text-ink-soft">{desc}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-ink-mute">
        <dt>{tr('Counted answers', 'إجابات محتسبة')}</dt><dd className="tabular-nums">{m.valid}</dd>
        <dt>{tr('…of which $0', '…منها صفر')}</dt><dd className="tabular-nums">{m.zero}</dd>
        <dt>{tr('Open-ended top range', 'الفئة العليا المفتوحة')}</dt><dd className="tabular-nums">{m.openEnded}</dd>
        <dt>{tr('Excluded: don’t know', 'مستبعد: لا أعرف')}</dt><dd className="tabular-nums">{m.unknown}</dd>
        <dt>{tr('Excluded: not applicable', 'مستبعد: لا ينطبق')}</dt><dd className="tabular-nums">{m.notApplicable}</dd>
        <dt>{tr('Excluded: unanswered', 'مستبعد: بلا إجابة')}</dt><dd className="tabular-nums">{m.unanswered}</dd>
      </dl>
    </div>
  );
}

const modeLabel = (m: Mode, tr: (a: string, b: string) => string) =>
  m === 'low' ? tr('Conservative (lower bounds)', 'متحفّظ (الحد الأدنى)') : m === 'mid' ? tr('Midpoint', 'نقطة المنتصف') : tr('Upper bounds', 'الحد الأعلى');

export default function Opportunity({ rows }: { rows: Resp[] }) {
  const { tr } = useLang();
  const [mode, setMode] = useState<Mode>('mid');
  const [openOutStr, setOpenOutStr] = useState('');
  const [openInStr, setOpenInStr] = useState('');
  const openOut = openOutStr ? Number(openOutStr) : null;
  const openIn = openInStr ? Number(openInStr) : null;
  const v = useVolumes(rows, mode, openOut, openIn);

  const highIntent = rows.filter((r) => HIGH_INTENT.includes(r.purchase_intent)).length;
  const avgOut = v.current.valid ? v.current.total / v.current.valid : 0;
  const avgIn = v.incomingAll.valid ? v.incomingAll.total / v.incomingAll.valid : 0;
  const defaults: Scenario = { prospects: highIntent, conversion: 30, avgOut: Math.round(avgOut), avgIn: Math.round(avgIn), issuingRate: 1.5, acquiringRate: 2, bankShare: 50, opex: 2000 };
  const [s, setS] = useState<Scenario>(defaults);
  const touched = useRef(false);
  const defaultsKey = `${defaults.prospects}|${defaults.avgOut}|${defaults.avgIn}`;
  // follow the data (loading, filter changes) until the user edits an input
  useEffect(() => { if (!touched.current) setS(defaults); }, [defaultsKey]); // eslint-disable-line
  const out = scenario(s);
  const set = (k: keyof Scenario) => (n: number) => { touched.current = true; setS({ ...s, [k]: n }); };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2 rounded border border-amber-200 bg-amber-50 p-3 text-[13px] leading-6 text-amber-900">
        <AlertTriangle size={16} className="mt-1 shrink-0" />
        {tr('Figures below are sums of self-reported ranges from this sample only. They are not extrapolated to the Syrian population, and transaction volume is not revenue or profit.',
          'الأرقام أدناه مجموع فئات مُبلَّغ عنها ذاتياً من هذه العينة فقط، دون تعميم على سكان سوريا. حجم المعاملات ليس إيراداً ولا ربحاً.')}
      </div>

      <Section title={tr('Estimation method', 'طريقة التقدير')}>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex overflow-hidden rounded border border-line-strong text-[13px]">
            {(['low', 'mid', 'high'] as Mode[]).map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 ${mode === m ? 'bg-emerald-600 text-white' : 'bg-surface hover:bg-paper'}`}>{modeLabel(m, tr)}</button>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-[12px] text-ink-mute">
            {tr('Scenario assumption for "$1,000+" spending (blank = $1,000)', 'افتراض سيناريو لفئة "1,000+ دولار" (فارغ = 1,000)')}
            <input type="number" min={1000} className="w-56 rounded border border-line-strong bg-surface px-2 py-1.5 text-[13px]" value={openOutStr} onChange={(e) => setOpenOutStr(e.target.value)} placeholder="1000" />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-ink-mute">
            {tr('Scenario assumption for "$5,000+" incoming (blank = $5,000)', 'افتراض سيناريو لفئة "5,000+ دولار" (فارغ = 5,000)')}
            <input type="number" min={5000} className="w-56 rounded border border-line-strong bg-surface px-2 py-1.5 text-[13px]" value={openInStr} onChange={(e) => setOpenInStr(e.target.value)} placeholder="5000" />
          </label>
        </div>
        <p className="mt-3 text-[12px] leading-5 text-ink-mute">
          {tr('Closed ranges use the selected bound. Open-ended top ranges always use their lower threshold unless you enter an explicit assumption above; no upper bound is invented. "Don’t know", not applicable and unanswered are excluded and counted, never treated as $0.',
            'الفئات المغلقة تستخدم الحد المختار. الفئات المفتوحة تستخدم حدها الأدنى ما لم تُدخل افتراضاً صريحاً؛ لا نخترع حداً أعلى. "لا أعرف" وغير المنطبق وغير المُجاب تُستبعد وتُعدّ، ولا تُعامل كصفر.')}
          {(openOut !== null || openIn !== null) && <strong className="ms-1 text-amber-800">{tr('Scenario assumption active.', 'افتراض سيناريو مفعّل.')}</strong>}
        </p>
      </Section>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <VolumeCard title={tr('Current outgoing volume', 'المدفوعات الصادرة الحالية')} desc={tr('What respondents already pay abroad monthly.', 'ما يدفعه المشاركون حالياً للخارج شهرياً.')} m={v.current} />
        <VolumeCard title={tr('Additional potential outgoing', 'الصادر الإضافي المحتمل')} desc={tr('Extra spending on top of current, if payments were easy.', 'إنفاق إضافي فوق الحالي إذا أصبح الدفع سهلاً.')} m={v.additional} />
        <VolumeCard title={tr('Actual incoming volume', 'الوارد الفعلي')} desc={tr('Received from abroad today.', 'يُستقبل من الخارج حالياً.')} m={v.actual} />
        <VolumeCard title={tr('Confirmed unmet incoming', 'الوارد المؤكد غير الملبّى')} desc={tr('Confirmed clients/work, but hard to receive.', 'عملاء أو أعمال مؤكدة مع صعوبة الاستقبال.')} m={v.confirmed} />
        <VolumeCard title={tr('Speculative incoming', 'الوارد المتوقع')} desc={tr('Expected in the future — least reliable.', 'متوقع مستقبلاً — الأقل موثوقية.')} m={v.speculative} />
      </div>
      <p className="text-[12px] leading-5 text-ink-mute">
        {tr(`If combined: current + additional outgoing = ${usd(v.current.total + v.additional.total)}/mo (additional is on top of current, never double-counted). Actual + confirmed unmet incoming = ${usd(v.actual.total + v.confirmed.total)}/mo (speculative excluded).`,
          `عند الجمع: الصادر الحالي + الإضافي = ${usd(v.current.total + v.additional.total)} شهرياً (الإضافي فوق الحالي دون تكرار). الوارد الفعلي + المؤكد = ${usd(v.actual.total + v.confirmed.total)} شهرياً (دون المتوقع).`)}
      </p>

      <Section title={tr('Revenue scenario calculator (hypothetical)', 'حاسبة سيناريو الإيرادات (افتراضية)')}
        note={tr('Defaults: prospects = high-intent respondents in the current filter; average spend/incoming = sample averages for the selected method. Rates and costs are placeholders — adjust them.',
          'القيم الافتراضية: العملاء المحتملون = أصحاب النية المرتفعة ضمن الفلتر؛ المتوسطات من العينة حسب الطريقة المختارة. النسب والتكاليف قيم مبدئية للتعديل.')}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <NumberInput label={tr('Prospective active customers', 'العملاء المحتملون')} value={s.prospects} onChange={set('prospects')} />
          <NumberInput label={tr('Customer conversion rate', 'نسبة التحويل')} value={s.conversion} onChange={set('conversion')} suffix="%" step={1} />
          <NumberInput label={tr('Avg monthly outgoing / customer', 'متوسط الصادر الشهري للعميل')} value={s.avgOut} onChange={set('avgOut')} suffix="$" />
          <NumberInput label={tr('Avg monthly incoming / customer', 'متوسط الوارد الشهري للعميل')} value={s.avgIn} onChange={set('avgIn')} suffix="$" />
          <NumberInput label={tr('Issuing revenue rate', 'نسبة إيراد الإصدار')} value={s.issuingRate} onChange={set('issuingRate')} suffix="%" step={0.1} />
          <NumberInput label={tr('Acquiring revenue rate', 'نسبة إيراد الاستقبال')} value={s.acquiringRate} onChange={set('acquiringRate')} suffix="%" step={0.1} />
          <NumberInput label={tr('Bank revenue share', 'حصة المصرف من الإيراد')} value={s.bankShare} onChange={set('bankShare')} suffix="%" step={1} />
          <NumberInput label={tr('Monthly operating expenses', 'المصاريف التشغيلية الشهرية')} value={s.opex} onChange={set('opex')} suffix="$" />
        </div>
        <button className="btn-outline mt-3" onClick={() => { touched.current = false; setS(defaults); }}>{tr('Reset to survey-based defaults', 'إعادة إلى قيم العينة')}</button>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[520px] text-[13px]">
            <thead><tr className="border-b border-line text-ink-mute"><th className="py-2 text-start font-medium" /><th className="py-2 text-end font-medium">{tr('Monthly', 'شهرياً')}</th><th className="py-2 text-end font-medium">{tr('Annual', 'سنوياً')}</th></tr></thead>
            <tbody className="tabular-nums">
              <Row k={tr('Active customers', 'العملاء النشطون')} m={Math.round(out.active).toLocaleString('en-US')} a="" />
              <Row k={tr('Outgoing transaction volume', 'حجم المعاملات الصادرة')} m={usd(out.monthly.outVol)} a={usd(out.annual.outVol)} />
              <Row k={tr('Incoming transaction volume', 'حجم المعاملات الواردة')} m={usd(out.monthly.inVol)} a={usd(out.annual.inVol)} />
              <Row k={tr('Total transaction volume (not revenue)', 'إجمالي حجم المعاملات (ليس إيراداً)')} m={usd(out.monthly.volume)} a={usd(out.annual.volume)} />
              <Row k={tr('Gross revenue', 'الإيراد الإجمالي')} m={usd(out.monthly.gross)} a={usd(out.annual.gross)} strong />
              <Row k={tr('Retained revenue (after bank share)', 'الإيراد المحتفظ به (بعد حصة المصرف)')} m={usd(out.monthly.retained)} a={usd(out.annual.retained)} strong />
              <Row k={tr('Estimated operating contribution', 'المساهمة التشغيلية التقديرية')} m={usd(out.monthly.contribution)} a={usd(out.annual.contribution)} strong neg={out.monthly.contribution < 0} />
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12px] leading-5 text-ink-mute">
          {tr('Gross revenue = outgoing volume × issuing rate + incoming volume × acquiring rate. Retained = gross × (1 − bank share). Contribution = retained − operating expenses. Hypothetical projection only.',
            'الإيراد الإجمالي = الصادر × نسبة الإصدار + الوارد × نسبة الاستقبال. المحتفظ به = الإجمالي × (1 − حصة المصرف). المساهمة = المحتفظ به − المصاريف. إسقاط افتراضي فقط.')}
        </p>
      </Section>
    </div>
  );
}

function Row({ k, m, a, strong, neg }: { k: string; m: string; a: string; strong?: boolean; neg?: boolean }) {
  return (
    <tr className="border-b border-line/70">
      <td className={`py-2 ${strong ? 'font-semibold' : ''}`}>{k}</td>
      <td className={`py-2 text-end ${strong ? 'font-semibold' : ''} ${neg ? 'text-red-700' : ''}`}>{m}</td>
      <td className={`py-2 text-end ${strong ? 'font-semibold' : ''} ${neg ? 'text-red-700' : ''}`}>{a}</td>
    </tr>
  );
}
