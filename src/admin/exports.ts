import { downloadCsv } from '../lib/csv';
import { QUESTIONS, QuestionId, label } from '../lib/survey';
import { Resp, WL, distribution } from './data';

const stamp = () => new Date().toISOString().slice(0, 10);
const L = (qid: QuestionId, v: string | null) => label(qid, v, 'en');
const LA = (qid: QuestionId, v: string[] | null) => (v ? v.map((x) => label(qid, x, 'en')) : null);

const RESPONSE_HEADERS = [
  'response_id', 'created_at', 'survey_version', 'customer_segment', 'geographic_region', 'governorate_other', 'financial_needs',
  'current_payment_methods', 'failed_payment_frequency_30d', 'current_monthly_spending', 'additional_monthly_spending',
  'incoming_monthly_payments', 'incoming_payment_status', 'fee_willingness_on_100usd', 'purchase_intent', 'business_size',
  'business_needs', 'referral_source', 'campaign_source', 'campaign_medium', 'campaign_name', 'completion_seconds',
  'joined_waitlist', 'interview_volunteer', 'is_test', 'flagged_duplicate', 'excluded', 'quality_flag',
];

const responseRow = (r: Resp) => [
  r.id, r.created_at, r.survey_version, L('customer_segment', r.customer_segment), L('geographic_region', r.geographic_region), r.governorate_other,
  LA('financial_needs', r.financial_needs), LA('current_payment_methods', r.current_payment_methods), L('failed_payment_frequency', r.failed_payment_frequency),
  L('current_monthly_spending_range', r.current_monthly_spending_range), L('additional_monthly_spending_range', r.additional_monthly_spending_range),
  L('incoming_monthly_payment_range', r.incoming_monthly_payment_range), L('incoming_payment_status', r.incoming_payment_status),
  L('fee_willingness', r.fee_willingness), L('purchase_intent', r.purchase_intent), L('business_size', r.business_size),
  LA('business_needs', r.business_needs), r.referral_source, r.campaign_source, r.campaign_medium, r.campaign_name, r.completion_duration,
  r.joined_waitlist, r.interview_volunteer, r.is_test, r.is_flagged_duplicate, r.exclude_from_analytics, r.quality_flag,
];

/** Anonymized: no contact details and no network hash. */
export function exportResponses(rows: Resp[]) {
  downloadCsv(`survey-responses-${stamp()}.csv`, RESPONSE_HEADERS, rows.map(responseRow));
}

export function exportBusiness(rows: Resp[]) {
  downloadCsv(`business-responses-${stamp()}.csv`, RESPONSE_HEADERS, rows.filter((r) => r.customer_segment === 'business_owner').map(responseRow));
}

export function exportAggregates(rows: Resp[]) {
  const out: (string | number)[][] = [];
  for (const qid of Object.keys(QUESTIONS) as QuestionId[]) {
    const d = distribution(rows, qid);
    for (const r of d.rows) {
      out.push([qid, QUESTIONS[qid].en, QUESTIONS[qid].ar, r.en, r.ar, r.count, Number(r.pct.toFixed(2)), d.base, d.multi ? 'multi (may exceed 100%)' : 'single', d.notApplicable, d.unanswered]);
    }
  }
  downloadCsv(`market-statistics-${stamp()}.csv`,
    ['question_id', 'question_en', 'question_ar', 'option_en', 'option_ar', 'count', 'percent_of_respondents', 'base_respondents', 'type', 'not_applicable', 'unanswered'], out);
}

const WL_HEADERS = ['registered_at', 'name', 'email', 'phone', 'company', 'segment', 'early_access_consent', 'interview_consent', 'consent_timestamp', 'consent_version', 'status', 'survey_response_id'];
const wlRow = (w: WL) => [w.created_at, w.name, w.normalized_email, w.normalized_phone, w.company_name, w.customer_segment ? L('customer_segment', w.customer_segment) : '',
  w.early_access_consent, w.interview_consent, w.consent_timestamp, w.consent_version, w.registration_status, w.survey_response_id];

/** Only contacts who consented to updates / early access. */
export function exportWaitlist(list: WL[]) {
  downloadCsv(`waitlist-consented-${stamp()}.csv`, WL_HEADERS, list.filter((w) => w.early_access_consent).map(wlRow));
}

/** Only contacts who consented to an interview. */
export function exportInterviews(list: WL[]) {
  downloadCsv(`interview-volunteers-${stamp()}.csv`, WL_HEADERS, list.filter((w) => w.interview_consent).map(wlRow));
}
