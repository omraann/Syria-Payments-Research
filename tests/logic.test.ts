// Logic tests: branching, payloads, exclusivity, money ranges, phone, CSV safety, scenario math.
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPayload, toggleMulti, visibleSteps, QUESTIONS, Answers } from '../src/lib/survey';
import { normalizePhone, isValidEmail } from '../src/lib/phone';
import { csvCell, toCsv } from '../src/lib/csv';
import { moneySum, scenario, distribution, funnel, suspectedDuplicates, applyFilters, DEFAULT_FILTERS, Resp } from '../src/admin/data';

test('student with no needs sees only core questions', () => {
  const a: Answers = { customer_segment: 'student', geographic_region: 'damascus', financial_needs: ['none'] };
  assert.deepEqual(visibleSteps(a), ['customer_segment', 'geographic_region', 'financial_needs', 'purchase_intent']);
});

test('freelancer with outgoing + incoming sees spending, incoming and status follow-up', () => {
  const a: Answers = { customer_segment: 'freelancer', geographic_region: 'aleppo', financial_needs: ['ai_software'], incoming_monthly_payment_range: 'usd_500_999' };
  const s = visibleSteps(a);
  for (const q of ['current_payment_methods', 'failed_payment_frequency', 'current_monthly_spending_range', 'additional_monthly_spending_range', 'incoming_monthly_payment_range', 'incoming_payment_status', 'fee_willingness', 'purchase_intent'])
    assert.ok(s.includes(q as never), q);
  assert.ok(!s.includes('business_size'));
});

test('incoming status hidden for zero / unknown amounts', () => {
  for (const v of ['usd_0', 'unknown']) {
    const s = visibleSteps({ customer_segment: 'freelancer', financial_needs: ['receive_payments'], incoming_monthly_payment_range: v });
    assert.ok(!s.includes('incoming_payment_status'));
  }
});

test('employee needing only incoming sees no spending questions', () => {
  const s = visibleSteps({ customer_segment: 'employee', financial_needs: ['receive_payments'] });
  assert.ok(s.includes('incoming_monthly_payment_range'));
  assert.ok(!s.includes('current_monthly_spending_range'));
});

test('employee with outgoing only does not see incoming', () => {
  const s = visibleSteps({ customer_segment: 'employee', financial_needs: ['online_shopping'] });
  assert.ok(!s.includes('incoming_monthly_payment_range'));
});

test('business owner gets optional business questions; outside-Syria flows normally', () => {
  const s = visibleSteps({ customer_segment: 'business_owner', geographic_region: 'outside', financial_needs: ['none'] });
  assert.deepEqual(s.slice(-3), ['purchase_intent', 'business_size', 'business_needs']);
  assert.ok(s.includes('incoming_monthly_payment_range'));
});

test('payload drops answers for questions hidden after going back and changing', () => {
  const a: Answers = { customer_segment: 'student', geographic_region: 'homs', financial_needs: ['none'], current_monthly_spending_range: 'usd_25_49', purchase_intent: 'week', governorate_other: 'x' };
  const p = buildPayload(a);
  assert.equal(p.current_monthly_spending_range, undefined);
  assert.equal(p.governorate_other, undefined);
  assert.equal(p.purchase_intent, 'week');
});

test('mutually exclusive options', () => {
  const needs = QUESTIONS.financial_needs;
  assert.deepEqual(toggleMulti(needs, ['ai_software', 'online_shopping'], 'none'), ['none']);
  assert.deepEqual(toggleMulti(needs, ['none'], 'ai_software'), ['ai_software']);
  const m = QUESTIONS.current_payment_methods;
  assert.deepEqual(toggleMulti(m, ['syrian_card'], 'cannot_pay'), ['cannot_pay']);
  assert.deepEqual(toggleMulti(m, ['cannot_pay'], 'no_need'), ['no_need']);
  assert.deepEqual(toggleMulti(m, ['no_need'], 'intermediary'), ['intermediary']);
});

test('phone normalization (mirrors database)', () => {
  assert.equal(normalizePhone('0944 123 456'), '+963944123456');
  assert.equal(normalizePhone('٠٩٤٤١٢٣٤٥٦'), '+963944123456');
  assert.equal(normalizePhone('00905321234567'), '+905321234567');
  assert.equal(normalizePhone('+1 (415) 555-1234'), '+14155551234');
  assert.equal(normalizePhone('011234567'), 'invalid');
  assert.equal(normalizePhone('+963 11 222 3333'), 'invalid');
  assert.equal(normalizePhone(''), null);
  assert.ok(isValidEmail('a@b.co'));
  assert.ok(!isValidEmail('a@b'));
});

test('CSV: BOM, Arabic, quoting and formula injection', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell('+963944'), "'+963944");
  assert.equal(csvCell('@SUM'), "'@SUM");
  assert.equal(csvCell(-5), '-5');
  assert.equal(csvCell(['a', 'b']), '"a; b"');
  const c = toCsv(['h'], [['دمشق']]);
  assert.ok(c.startsWith('\uFEFF'));
  assert.ok(c.includes('دمشق'));
});

const base = (o: Partial<Resp>): Resp => ({
  id: Math.random().toString(36), anonymous_session_id: 's', survey_version: 'v1', created_at: '2026-12-17T10:00:00Z',
  customer_segment: 'employee', geographic_region: 'damascus', governorate_other: null, financial_needs: ['online_shopping'],
  current_payment_methods: ['intermediary'], failed_payment_frequency: 'once', current_monthly_spending_range: 'not_applicable',
  additional_monthly_spending_range: 'not_applicable', incoming_monthly_payment_range: 'not_applicable', incoming_payment_status: 'not_applicable',
  fee_willingness: 'pct_2', purchase_intent: 'month', business_size: 'not_applicable', business_needs: null, referral_source: 'direct',
  campaign_source: null, campaign_medium: null, campaign_name: null, completion_duration: 60, completion_status: 'completed', is_test: false,
  is_flagged_duplicate: false, exclude_from_analytics: false, quality_flag: null, admin_note: null, joined_waitlist: false, joined_waitlist_at: null,
  interview_volunteer: false, ip_hash: 'h', ...o,
});

test('money sums: bounds, open-ended, zero vs unknown vs n/a', () => {
  const rows = [
    base({ current_monthly_spending_range: 'usd_25_49' }),
    base({ current_monthly_spending_range: 'usd_1000_plus' }),
    base({ current_monthly_spending_range: 'usd_0' }),
    base({ current_monthly_spending_range: 'unknown' }),
    base({ current_monthly_spending_range: 'not_applicable' }),
  ];
  const lo = moneySum(rows, 'current_monthly_spending_range', 'low', null);
  assert.equal(lo.total, 25 + 1000);
  assert.equal(lo.valid, 3); assert.equal(lo.zero, 1); assert.equal(lo.unknown, 1); assert.equal(lo.notApplicable, 1); assert.equal(lo.openEnded, 1);
  assert.equal(moneySum(rows, 'current_monthly_spending_range', 'mid', null).total, 37 + 1000);
  assert.equal(moneySum(rows, 'current_monthly_spending_range', 'high', null).total, 49 + 1000);
  assert.equal(moneySum(rows, 'current_monthly_spending_range', 'high', 2500).total, 49 + 2500);
});

test('incoming split by status', () => {
  const rows = [
    base({ incoming_monthly_payment_range: 'usd_500_999', incoming_payment_status: 'actual' }),
    base({ incoming_monthly_payment_range: 'usd_100_249', incoming_payment_status: 'speculative' }),
  ];
  assert.equal(moneySum(rows, 'incoming_monthly_payment_range', 'low', null, (r) => r.incoming_payment_status === 'actual').total, 500);
  assert.equal(moneySum(rows, 'incoming_monthly_payment_range', 'low', null, (r) => r.incoming_payment_status === 'speculative').total, 100);
});

test('multi-select distribution is % of respondents (can exceed 100%)', () => {
  const rows = [base({ financial_needs: ['ai_software', 'online_shopping'] }), base({ financial_needs: ['ai_software'] })];
  const d = distribution(rows, 'financial_needs');
  assert.equal(d.base, 2);
  assert.equal(d.rows.find((r) => r.v === 'ai_software')!.pct, 100);
  assert.equal(d.rows.find((r) => r.v === 'online_shopping')!.pct, 50);
});

test('genuine filter excludes test / flagged / excluded', () => {
  const rows = [base({}), base({ is_test: true }), base({ is_flagged_duplicate: true }), base({ exclude_from_analytics: true })];
  assert.equal(applyFilters(rows, DEFAULT_FILTERS).length, 1);
  assert.equal(applyFilters(rows, { ...DEFAULT_FILTERS, data: 'test' }).length, 1);
  assert.equal(applyFilters(rows, { ...DEFAULT_FILTERS, data: 'all' }).length, 4);
});

test('funnel completion and abandonment', () => {
  const ev = (s: string, t: string, q: string | null, at: string) => ({ session_id: s, event_type: t, question_id: q, is_test: false, created_at: at });
  const f = funnel([
    ev('a', 'survey_started', null, '1'), ev('a', 'question_viewed', 'customer_segment', '2'), ev('a', 'survey_completed', null, '3'),
    ev('b', 'survey_started', null, '1'), ev('b', 'question_viewed', 'customer_segment', '2'), ev('b', 'question_viewed', 'financial_needs', '3'),
  ]);
  assert.equal(f.rate, 50);
  assert.deepEqual(f.abandon, [{ q: 'financial_needs', count: 1 }]);
});

test('duplicate hint requires same network + identical answers within 30 min', () => {
  const a = base({ id: 'a', created_at: '2026-12-17T10:00:00Z' });
  const b = base({ id: 'b', created_at: '2026-12-17T10:10:00Z' });
  const c = base({ id: 'c', created_at: '2026-12-17T10:12:00Z', purchase_intent: 'week' });
  const d = base({ id: 'd', created_at: '2026-12-17T12:00:00Z' });
  assert.deepEqual([...suspectedDuplicates([a, b, c, d])], ['b']);
});

test('revenue scenario math', () => {
  const r = scenario({ prospects: 1000, conversion: 10, avgOut: 100, avgIn: 500, issuingRate: 1, acquiringRate: 2, bankShare: 50, opex: 500 });
  assert.equal(r.active, 100);
  assert.equal(r.monthly.outVol, 10000);
  assert.equal(r.monthly.inVol, 50000);
  assert.equal(r.monthly.gross, 100 + 1000);
  assert.equal(r.monthly.retained, 550);
  assert.equal(r.monthly.contribution, 50);
  assert.equal(r.annual.gross, 1100 * 12);
});
