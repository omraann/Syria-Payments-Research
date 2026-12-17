// Survey definition: questions, options (Arabic + English labels), monetary ranges and branching.
// Stored values are stable English codes; labels are display only.

export type Opt = { v: string; ar: string; en: string; lo?: number; hi?: number | null };

export type QuestionId =
  | 'customer_segment'
  | 'geographic_region'
  | 'financial_needs'
  | 'current_payment_methods'
  | 'failed_payment_frequency'
  | 'current_monthly_spending_range'
  | 'additional_monthly_spending_range'
  | 'incoming_monthly_payment_range'
  | 'incoming_payment_status'
  | 'fee_willingness'
  | 'purchase_intent'
  | 'business_size'
  | 'business_needs';

export type Question = {
  id: QuestionId;
  kind: 'single' | 'multi';
  ar: string;
  en: string;
  noteAr?: string;
  optional?: boolean;
  exclusive?: string[]; // multi: values that cannot be combined with any other value
  options: Opt[];
};

export type Answers = Partial<Record<QuestionId, string | string[]>> & { governorate_other?: string };

const OUT_RANGES: Opt[] = [
  { v: 'usd_1_24', ar: '1–24 دولاراً', en: '$1–24', lo: 1, hi: 24 },
  { v: 'usd_25_49', ar: '25–49 دولاراً', en: '$25–49', lo: 25, hi: 49 },
  { v: 'usd_50_99', ar: '50–99 دولاراً', en: '$50–99', lo: 50, hi: 99 },
  { v: 'usd_100_249', ar: '100–249 دولاراً', en: '$100–249', lo: 100, hi: 249 },
  { v: 'usd_250_499', ar: '250–499 دولاراً', en: '$250–499', lo: 250, hi: 499 },
  { v: 'usd_500_999', ar: '500–999 دولار', en: '$500–999', lo: 500, hi: 999 },
  { v: 'usd_1000_plus', ar: '1,000 دولار أو أكثر', en: '$1,000+', lo: 1000, hi: null },
];
const UNKNOWN: Opt = { v: 'unknown', ar: 'لا أعرف', en: "Don't know" };

export const QUESTIONS: Record<QuestionId, Question> = {
  customer_segment: {
    id: 'customer_segment', kind: 'single', ar: 'ما طبيعة عملك؟', en: 'Occupation',
    options: [
      { v: 'student', ar: 'طالب', en: 'Student' },
      { v: 'employee', ar: 'موظف', en: 'Employee' },
      { v: 'freelancer', ar: 'مستقل (Freelancer)', en: 'Freelancer' },
      { v: 'business_owner', ar: 'صاحب شركة أو مشروع', en: 'Business owner' },
      { v: 'other', ar: 'أخرى', en: 'Other' },
    ],
  },
  geographic_region: {
    id: 'geographic_region', kind: 'single', ar: 'أين تقيم حالياً؟', en: 'Current residence',
    options: [
      { v: 'damascus', ar: 'دمشق وريفها', en: 'Damascus & Rural Damascus' },
      { v: 'aleppo', ar: 'حلب', en: 'Aleppo' },
      { v: 'homs', ar: 'حمص', en: 'Homs' },
      { v: 'hama', ar: 'حماة', en: 'Hama' },
      { v: 'coast', ar: 'اللاذقية وطرطوس', en: 'Latakia & Tartus' },
      { v: 'other_syria', ar: 'محافظة سورية أخرى', en: 'Other Syrian governorate' },
      { v: 'outside', ar: 'خارج سوريا', en: 'Outside Syria' },
    ],
  },
  financial_needs: {
    id: 'financial_needs', kind: 'multi', ar: 'ما الخدمات التي تحتاجها؟', en: 'Services needed',
    noteAr: 'يمكنك اختيار أكثر من إجابة',
    exclusive: ['none'],
    options: [
      { v: 'ai_software', ar: 'دفع اشتراكات الذكاء الاصطناعي والبرامج', en: 'AI & software subscriptions' },
      { v: 'online_shopping', ar: 'الشراء من المواقع العالمية', en: 'Buying from international websites' },
      { v: 'receive_payments', ar: 'استقبال دفعات من عملاء خارج سوريا', en: 'Receiving payments from clients abroad' },
      { v: 'ads_digital', ar: 'الدفع مقابل الإعلانات والخدمات الرقمية', en: 'Ads & digital services' },
      { v: 'intl_transfer', ar: 'تحويل الأموال دولياً', en: 'International money transfers' },
      { v: 'none', ar: 'لا أحتاج إلى هذه الخدمات حالياً', en: "Don't need these services now" },
    ],
  },
  current_payment_methods: {
    id: 'current_payment_methods', kind: 'multi', ar: 'كيف تدفع للمواقع والخدمات الدولية حالياً؟', en: 'Current payment methods',
    noteAr: 'يمكنك اختيار أكثر من إجابة',
    exclusive: ['cannot_pay', 'no_need'],
    options: [
      { v: 'syrian_card', ar: 'بطاقة مصرفية سورية', en: 'Syrian bank card' },
      { v: 'foreign_card', ar: 'بطاقة مصرفية أجنبية', en: 'Foreign bank card' },
      { v: 'virtual_prepaid', ar: 'بطاقة افتراضية أو مسبقة الدفع', en: 'Virtual / prepaid card' },
      { v: 'intermediary', ar: 'عن طريق وسيط مقابل عمولة', en: 'Paid intermediary' },
      { v: 'person_abroad', ar: 'عن طريق شخص خارج سوريا', en: 'Someone outside Syria' },
      { v: 'cannot_pay', ar: 'لا أستطيع الدفع', en: 'Cannot pay' },
      { v: 'no_need', ar: 'لا أحتاج إلى الدفع حالياً', en: "Don't need to pay now" },
    ],
  },
  failed_payment_frequency: {
    id: 'failed_payment_frequency', kind: 'single', ar: 'خلال آخر 30 يوماً، كم مرة تعذّر عليك إتمام دفعة دولية؟', en: 'Failed payments (last 30 days)',
    options: [
      { v: 'not_attempted', ar: 'لم أحاول الدفع', en: "Didn't attempt" },
      { v: 'no_problem', ar: 'لم أواجه أي مشكلة', en: 'No problems' },
      { v: 'once', ar: 'مرة واحدة', en: 'Once' },
      { v: 'two_five', ar: 'مرتان إلى 5 مرات', en: '2–5 times' },
      { v: 'more_five', ar: 'أكثر من 5 مرات', en: 'More than 5 times' },
    ],
  },
  current_monthly_spending_range: {
    id: 'current_monthly_spending_range', kind: 'single', ar: 'كم تدفع حالياً شهرياً للمواقع والخدمات الدولية؟', en: 'Current monthly spending',
    options: [{ v: 'usd_0', ar: '0 دولار', en: '$0', lo: 0, hi: 0 }, ...OUT_RANGES, UNKNOWN],
  },
  additional_monthly_spending_range: {
    id: 'additional_monthly_spending_range', kind: 'single', ar: 'كم مبلغاً إضافياً قد تدفع شهرياً إذا أصبحت المدفوعات الدولية متاحة بسهولة؟', en: 'Additional monthly spending',
    noteAr: 'المقصود هو المبلغ الإضافي فوق ما تدفعه حالياً',
    options: [{ v: 'usd_0', ar: 'لن أدفع مبلغاً إضافياً', en: 'No additional spending', lo: 0, hi: 0 }, ...OUT_RANGES, UNKNOWN],
  },
  incoming_monthly_payment_range: {
    id: 'incoming_monthly_payment_range', kind: 'single', ar: 'كم تستقبل شهرياً من عملاء خارج سوريا، أو تتوقع أن تستقبل مقابل أعمالك؟', en: 'Monthly incoming international payments',
    options: [
      { v: 'usd_0', ar: 'لا أستقبل ولا أتوقع استقبال دفعات', en: 'None', lo: 0, hi: 0 },
      { v: 'usd_1_99', ar: '1–99 دولاراً', en: '$1–99', lo: 1, hi: 99 },
      { v: 'usd_100_249', ar: '100–249 دولاراً', en: '$100–249', lo: 100, hi: 249 },
      { v: 'usd_250_499', ar: '250–499 دولاراً', en: '$250–499', lo: 250, hi: 499 },
      { v: 'usd_500_999', ar: '500–999 دولار', en: '$500–999', lo: 500, hi: 999 },
      { v: 'usd_1000_2499', ar: '1,000–2,499 دولاراً', en: '$1,000–2,499', lo: 1000, hi: 2499 },
      { v: 'usd_2500_4999', ar: '2,500–4,999 دولاراً', en: '$2,500–4,999', lo: 2500, hi: 4999 },
      { v: 'usd_5000_plus', ar: '5,000 دولار أو أكثر', en: '$5,000+', lo: 5000, hi: null },
      UNKNOWN,
    ],
  },
  incoming_payment_status: {
    id: 'incoming_payment_status', kind: 'single', ar: 'هل هذا المبلغ فعلي أم متوقع؟', en: 'Incoming amount status',
    options: [
      { v: 'actual', ar: 'أستقبله حالياً', en: 'Actual (received now)' },
      { v: 'confirmed_unmet', ar: 'لدي عملاء أو أعمال مؤكدة ولكن أواجه صعوبة في الاستقبال', en: 'Confirmed but hard to receive' },
      { v: 'speculative', ar: 'أتوقع استقبال هذا المبلغ مستقبلاً', en: 'Expected in the future' },
    ],
  },
  fee_willingness: {
    id: 'fee_willingness', kind: 'single', ar: 'ما العمولة التي تقبل دفعها مقابل عملية دولية ناجحة بقيمة 100 دولار؟', en: 'Acceptable fee on a $100 transaction',
    noteAr: 'سؤال افتراضي لأغراض البحث فقط، ولا يمثّل أسعاراً معلنة.',
    options: [
      { v: 'none', ar: 'لا أقبل أي عمولة إضافية', en: 'No extra fee' },
      { v: 'pct_1', ar: 'دولار واحد (1%)', en: '$1 (1%)' },
      { v: 'pct_2', ar: 'دولاران (2%)', en: '$2 (2%)' },
      { v: 'pct_3', ar: '3 دولارات (3%)', en: '$3 (3%)' },
      { v: 'pct_5', ar: '5 دولارات (5%)', en: '$5 (5%)' },
      { v: 'depends', ar: 'يعتمد على سرعة الخدمة وموثوقيتها', en: 'Depends on speed & reliability' },
      UNKNOWN,
    ],
  },
  purchase_intent: {
    id: 'purchase_intent', kind: 'single', ar: 'إذا توفرت خدمة مرخّصة وموثوقة، متى تتوقع استخدامها؟', en: 'Expected time to use',
    options: [
      { v: 'week', ar: 'خلال أول أسبوع', en: 'Within the first week' },
      { v: 'month', ar: 'خلال أول شهر', en: 'Within the first month' },
      { v: 'three_months', ar: 'خلال 3 أشهر', en: 'Within 3 months' },
      { v: 'maybe_later', ar: 'ربما لاحقاً', en: 'Maybe later' },
      { v: 'never', ar: 'لا أتوقع استخدامها', en: "Don't expect to use it" },
    ],
  },
  business_size: {
    id: 'business_size', kind: 'single', optional: true, ar: 'كم شخصاً يعمل ضمن شركتك أو مشروعك؟', en: 'Business size',
    noteAr: 'سؤال اختياري',
    options: [
      { v: 's1', ar: 'شخص واحد', en: '1 person' },
      { v: 's2_5', ar: '2–5 أشخاص', en: '2–5' },
      { v: 's6_20', ar: '6–20 شخصاً', en: '6–20' },
      { v: 's21_50', ar: '21–50 شخصاً', en: '21–50' },
      { v: 's50_plus', ar: 'أكثر من 50 شخصاً', en: '50+' },
    ],
  },
  business_needs: {
    id: 'business_needs', kind: 'multi', optional: true, ar: 'ما الخدمات الأكثر أهمية لشركتك؟', en: 'Business priorities',
    noteAr: 'سؤال اختياري — يمكنك اختيار أكثر من إجابة',
    options: [
      { v: 'employee_subscriptions', ar: 'دفع اشتراكات الموظفين والبرامج', en: 'Staff & software subscriptions' },
      { v: 'intl_customer_payments', ar: 'استقبال دفعات العملاء الدوليين', en: 'Receiving international customer payments' },
      { v: 'payment_links', ar: 'إنشاء روابط دفع وفواتير', en: 'Payment links & invoices' },
      { v: 'employee_cards', ar: 'بطاقات مخصصة للموظفين', en: 'Employee cards' },
      { v: 'expense_mgmt', ar: 'إدارة المصاريف والتقارير المالية', en: 'Expense management & reporting' },
      { v: 'other', ar: 'أخرى', en: 'Other' },
    ],
  },
};

export const OUTGOING_NEEDS = ['ai_software', 'online_shopping', 'ads_digital', 'intl_transfer'];

const asArr = (v: unknown): string[] => (Array.isArray(v) ? v : []);

/** Ordered list of questions this respondent will see, given the answers so far. */
export function visibleSteps(a: Answers): QuestionId[] {
  const steps: QuestionId[] = ['customer_segment', 'geographic_region', 'financial_needs'];
  const needs = asArr(a.financial_needs);
  const seg = a.customer_segment as string | undefined;
  const noNeed = needs.length === 1 && needs[0] === 'none';
  const hasOut = needs.some((n) => OUTGOING_NEEDS.includes(n));
  const showInc = seg === 'freelancer' || seg === 'business_owner' || needs.includes('receive_payments');

  if (!noNeed) steps.push('current_payment_methods', 'failed_payment_frequency');
  if (hasOut) steps.push('current_monthly_spending_range', 'additional_monthly_spending_range');
  if (showInc) {
    steps.push('incoming_monthly_payment_range');
    const inc = a.incoming_monthly_payment_range;
    if (typeof inc === 'string' && inc !== 'usd_0' && inc !== 'unknown') steps.push('incoming_payment_status');
  }
  if (!noNeed) steps.push('fee_willingness');
  steps.push('purchase_intent');
  if (seg === 'business_owner') steps.push('business_size', 'business_needs');
  return steps;
}

/** Payload for submit_survey. Hidden questions are omitted (server records them as not_applicable). */
export function buildPayload(a: Answers): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const id of visibleSteps(a)) {
    const v = a[id];
    if (v === undefined) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[id] = v;
  }
  if (a.geographic_region === 'other_syria' && a.governorate_other?.trim()) {
    out.governorate_other = a.governorate_other.trim().slice(0, 60);
  }
  return out;
}

export function isAnswered(q: Question, v: unknown): boolean {
  if (q.kind === 'multi') return asArr(v).length > 0;
  return typeof v === 'string' && v.length > 0;
}

/** Toggle a value in a multi-select, enforcing mutually exclusive options. */
export function toggleMulti(q: Question, current: string[], value: string): string[] {
  const ex = q.exclusive ?? [];
  if (current.includes(value)) return current.filter((x) => x !== value);
  if (ex.includes(value)) return [value];
  return [...current.filter((x) => !ex.includes(x)), value];
}

export const label = (qid: QuestionId, v: string | null | undefined, lang: 'en' | 'ar'): string => {
  if (v === null || v === undefined) return lang === 'ar' ? 'بلا إجابة' : 'Unanswered';
  if (v === 'not_applicable') return lang === 'ar' ? 'لا ينطبق' : 'Not applicable';
  const o = QUESTIONS[qid].options.find((x) => x.v === v);
  return o ? o[lang] : v;
};
