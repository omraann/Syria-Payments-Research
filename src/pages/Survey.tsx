import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Copy, Loader2, Share2 } from 'lucide-react';
import {
  Answers, QUESTIONS, QuestionId, buildPayload, isAnswered, toggleMulti, visibleSteps,
} from '../lib/survey';
import { Persisted, clear, detectSource, isTestMode, load, save, uuid } from '../lib/session';
import { isConfigured, rpc, rpcWithRetry } from '../lib/rpc';
import { isValidEmail, normalizePhone } from '../lib/phone';

type Phase = Persisted['phase'];

function freshState(): Persisted {
  return { sessionId: uuid(), startedAt: Date.now(), answers: {}, phase: 'survey', source: detectSource(), isTest: isTestMode() };
}

export default function Survey() {
  const navigate = useNavigate();
  const [st, setSt] = useState<Persisted>(() => {
    const p = load();
    return p ?? freshState();
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const viewed = useRef<Set<string>>(new Set());
  const headingRef = useRef<HTMLHeadingElement>(null);
  const interacted = useRef(false);
  const advanceTimer = useRef<number | null>(null);

  const answers = st.answers as Answers;
  const steps = useMemo(() => visibleSteps(answers), [answers]);
  const idx = Math.max(0, st.stepId ? steps.indexOf(st.stepId as QuestionId) : 0);
  const qid = steps[idx] ?? steps[0];
  const q = QUESTIONS[qid];

  // persist on every change (recover after refresh or an interrupted connection)
  useEffect(() => { save(st); }, [st]);

  const track = useCallback((type: string, question?: string) => {
    if (!isConfigured) return;
    rpc('log_event', { p_session: st.sessionId, p_type: type, p_question: question ?? null, p_test: !!st.isTest }).catch(() => {});
  }, [st.sessionId, st.isTest]);

  // survey_started once per session
  useEffect(() => {
    const k = 'started:' + st.sessionId;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
    } catch { /* ignore */ }
    track('survey_started');
  }, [st.sessionId, track]);

  useEffect(() => {
    if (st.phase !== 'survey') return;
    if (!viewed.current.has(qid)) { viewed.current.add(qid); track('question_viewed', qid); }
    if (interacted.current) headingRef.current?.focus({ preventScroll: false });
  }, [qid, st.phase, track]);

  useEffect(() => () => { if (advanceTimer.current) window.clearTimeout(advanceTimer.current); }, []);

  const submit = useCallback(async (finalAnswers: Answers) => {
    setSt((s) => ({ ...s, phase: 'submitting', answers: finalAnswers }));
    setSubmitError(null);
    try {
      const payload = {
        ...buildPayload(finalAnswers),
        ...(st.source ?? {}),
        session_id: st.sessionId,
        completion_duration: Math.round((Date.now() - st.startedAt) / 1000),
        is_test: !!st.isTest,
        hp: (document.getElementById('hp-field') as HTMLInputElement | null)?.value ?? '',
      };
      const res = await rpcWithRetry<{ ok: boolean; response_id: string | null }>('submit_survey', { p: payload });
      if (!res?.ok) throw new Error('not_ok');
      if (!res.response_id) {
        setSt((s) => ({ ...s, phase: 'done', responseId: null }));
        return;
      }
      setSt((s) => ({ ...s, phase: 'waitlist', responseId: res.response_id }));
      track('waitlist_viewed');
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message ?? '';
      setSubmitError(
        msg.includes('rate_limited')
          ? 'وصلنا عدد كبير من المشاركات من نفس الشبكة خلال وقت قصير. يرجى المحاولة بعد قليل.'
          : 'تعذّر حفظ إجاباتك بسبب مشكلة في الاتصال. إجاباتك محفوظة على جهازك، ويمكنك إعادة المحاولة دون تكرار المشاركة.',
      );
      setSt((s) => ({ ...s, phase: 'submitting' }));
    }
  }, [st.sessionId, st.startedAt, st.source, st.isTest, track]);

  const goTo = useCallback((nextAnswers: Answers, fromId: QuestionId) => {
    const s2 = visibleSteps(nextAnswers);
    const i = s2.indexOf(fromId);
    const next = s2[i + 1];
    if (next) setSt((s) => ({ ...s, answers: nextAnswers, stepId: next }));
    else void submit(nextAnswers);
  }, [submit]);

  const setAnswer = (id: QuestionId, value: string | string[] | undefined) => {
    const next = { ...answers, [id]: value } as Answers;
    if (value === undefined) delete next[id];
    setSt((s) => ({ ...s, answers: next }));
    return next;
  };

  const chooseSingle = (value: string) => {
    interacted.current = true;
    const next = setAnswer(qid, value);
    track('question_answered', qid);
    if (qid === 'geographic_region' && value === 'other_syria') return; // wait for optional governorate
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    advanceTimer.current = window.setTimeout(() => goTo(next, qid), 200);
  };

  const toggle = (value: string) => {
    interacted.current = true;
    const cur = Array.isArray(answers[qid]) ? (answers[qid] as string[]) : [];
    setAnswer(qid, toggleMulti(q, cur, value));
  };

  const next = () => {
    interacted.current = true;
    if (q.kind === 'multi' && isAnswered(q, answers[qid])) track('question_answered', qid);
    goTo(answers, qid);
  };

  const skip = () => {
    interacted.current = true;
    const n = { ...answers } as Answers;
    delete n[qid];
    goTo(n, qid);
  };

  const back = () => {
    interacted.current = true;
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    if (idx === 0) navigate('/');
    else setSt((s) => ({ ...s, stepId: steps[idx - 1] }));
  };

  // keyboard: number keys pick options, Enter continues on multi-choice
  useEffect(() => {
    if (st.phase !== 'survey') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= q.options.length) {
        e.preventDefault();
        const v = q.options[n - 1].v;
        if (q.kind === 'single') chooseSingle(v); else toggle(v);
      } else if (e.key === 'Enter' && q.kind === 'multi' && (q.optional || isAnswered(q, answers[qid]))) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const restart = () => { clear(); setSt(freshState()); viewed.current = new Set(); };

  if (!isConfigured) {
    return <Centered><p className="text-ink-soft">الموقع قيد الإعداد. يرجى المحاولة لاحقاً.</p></Centered>;
  }

  // Honeypot: invisible to people, often filled by bots.
  const honeypot = (
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>Website<input id="hp-field" type="text" tabIndex={-1} autoComplete="off" /></label>
    </div>
  );

  if (st.phase === 'submitting') {
    return (
      <Centered>
        {honeypot}
        {submitError ? (
          <div className="space-y-5">
            <p className="leading-8 text-ink-soft" role="alert">{submitError}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn-primary" onClick={() => submit(answers)}>إعادة المحاولة</button>
              <button className="btn-ghost" onClick={() => { setSubmitError(null); setSt((s) => ({ ...s, phase: 'survey' })); }}>مراجعة الإجابات</button>
            </div>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-ink-soft" role="status"><Loader2 className="animate-spin" size={18} aria-hidden /> جارٍ حفظ إجاباتك…</p>
        )}
      </Centered>
    );
  }

  if (st.phase === 'waitlist') {
    return (
      <Waitlist
        st={st}
        onJoined={() => setSt((s) => ({ ...s, phase: 'done', joined: true }))}
        onSkip={() => setSt((s) => ({ ...s, phase: 'done', joined: false }))}
      />
    );
  }

  if (st.phase === 'done') return <Done joined={!!st.joined} onShare={() => track('share_clicked')} onRestart={restart} />;

  const value = answers[qid];
  const selectedMulti = Array.isArray(value) ? value : [];
  const canNext = q.optional || isAnswered(q, value);
  const progress = Math.round(((idx + 1) / steps.length) * 100);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      {honeypot}
      {st.isTest && <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-semibold text-amber-900">وضع الاختبار — لن تُحتسب هذه المشاركة في النتائج</div>}
      <header className="sticky top-0 z-10 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
          <button onClick={back} className="btn-ghost -mr-2 px-2 py-2" aria-label="السؤال السابق">
            <ArrowRight size={20} aria-hidden />
          </button>
          <div className="flex-1">
            <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={idx + 1} aria-valuemin={1} aria-valuemax={steps.length} aria-label="التقدّم في الاستبيان">
              <div className="h-full rounded-full bg-emerald-600 transition-[width] duration-300" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <span className="min-w-[3.5rem] text-left text-xs tabular-nums text-ink-mute">{idx + 1} من {steps.length}</span>
        </div>
      </header>

      <main className="flex-1 px-4 pb-28 pt-7">
        <div key={qid} className="step-enter mx-auto max-w-xl">
          <h1 ref={headingRef} tabIndex={-1} className="text-[21px] font-bold leading-[1.6] outline-none sm:text-2xl">{q.ar}</h1>
          {q.noteAr && <p className="mt-2 text-[14px] leading-7 text-ink-mute">{q.noteAr}</p>}

          <div className="mt-6 space-y-2.5" role={q.kind === 'single' ? 'radiogroup' : 'group'} aria-label={q.ar}>
            {q.options.map((o, i) => {
              const sel = q.kind === 'single' ? value === o.v : selectedMulti.includes(o.v);
              return (
                <button
                  key={o.v}
                  type="button"
                  role={q.kind === 'single' ? 'radio' : 'checkbox'}
                  aria-checked={sel}
                  onClick={() => (q.kind === 'single' ? chooseSingle(o.v) : toggle(o.v))}
                  className={`flex min-h-[54px] w-full items-center gap-3 rounded border px-4 py-3 text-right text-[16px] leading-7 transition-colors ${
                    sel ? 'border-emerald-600 bg-emerald-50 text-ink' : 'border-line-strong bg-surface hover:border-ink-mute'
                  }`}
                >
                  <span
                    aria-hidden
                    className={`flex h-5 w-5 shrink-0 items-center justify-center border transition-colors ${
                      q.kind === 'single' ? 'rounded-full' : 'rounded-[4px]'
                    } ${sel ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-line-strong bg-white'}`}
                  >
                    {sel && <Check size={13} strokeWidth={3} />}
                  </span>
                  <span className="flex-1">{o.ar}</span>
                  <span className="hidden text-xs text-ink-mute/70 sm:inline" aria-hidden>{i + 1}</span>
                </button>
              );
            })}
          </div>

          {qid === 'geographic_region' && value === 'other_syria' && (
            <div className="step-enter mt-5">
              <label htmlFor="gov" className="mb-2 block text-[15px] text-ink-soft">اسم المحافظة (اختياري)</label>
              <input
                id="gov"
                className="input"
                maxLength={60}
                value={answers.governorate_other ?? ''}
                onChange={(e) => setSt((s) => ({ ...s, answers: { ...s.answers, governorate_other: e.target.value } }))}
                onKeyDown={(e) => { if (e.key === 'Enter') goTo(answers, qid); }}
                placeholder="مثال: درعا"
              />
            </div>
          )}
        </div>
      </main>

      {(q.kind === 'multi' || (qid === 'geographic_region' && value === 'other_syria') || q.optional) && (
        <div className="fixed inset-x-0 bottom-0 border-t border-line bg-paper/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="mx-auto flex max-w-xl items-center gap-2 px-4 py-3">
            {(q.kind === 'multi' || qid === 'geographic_region') && (
              <button className="btn-primary flex-1 py-3.5" disabled={!canNext} onClick={next}>
                {q.optional && !isAnswered(q, value) ? 'تخطي' : 'التالي'}
                <ArrowLeft size={18} aria-hidden />
              </button>
            )}
            {q.optional && q.kind === 'single' && (
              <button className="btn-ghost flex-1 border border-line" onClick={skip}>تخطي هذا السؤال</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-[100dvh] items-center justify-center px-6 text-center">{children}</main>;
}

function Waitlist({ st, onJoined, onSkip }: { st: Persisted; onJoined: () => void; onSkip: () => void }) {
  const isBusiness = (st.answers as Answers).customer_segment === 'business_owner';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [early, setEarly] = useState(false);
  const [interview, setInterview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const em = email.trim();
    const ph = normalizePhone(phone);
    if (!em && !ph) return setError('يرجى إدخال البريد الإلكتروني أو رقم الهاتف.');
    if (em && !isValidEmail(em)) return setError('صيغة البريد الإلكتروني غير صحيحة.');
    if (ph === 'invalid') return setError('رقم الهاتف غير صحيح. مثال: 0944123456 أو ‎+963944123456 أو رقم دولي يبدأ بـ +.');
    if (!early && !interview) return setError('يرجى اختيار سبب واحد على الأقل للتواصل معك.');
    setBusy(true);
    try {
      await rpcWithRetry('join_waitlist', {
        p: {
          response_id: st.responseId, session_id: st.sessionId, name, email: em || null, phone: ph || null,
          company_name: isBusiness ? company : null, early_access_consent: early, interview_consent: interview,
          hp: (document.getElementById('hp-wl') as HTMLInputElement | null)?.value ?? '',
        },
      });
      onJoined();
    } catch (err: unknown) {
      const m = (err as { message?: string })?.message ?? '';
      setError(
        m.includes('invalid:email') ? 'صيغة البريد الإلكتروني غير صحيحة.'
          : m.includes('invalid:phone') ? 'رقم الهاتف غير صحيح.'
          : m.includes('rate_limited') ? 'عدد كبير من المحاولات. يرجى المحاولة بعد قليل.'
          : 'تعذّر التسجيل بسبب مشكلة في الاتصال. يرجى إعادة المحاولة.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <p className="mb-6 flex items-center gap-2 text-sm font-medium text-emerald-700"><CheckCircle2 size={17} aria-hidden /> تم حفظ إجاباتك بنجاح</p>
      <h1 className="text-2xl font-bold leading-[1.5]">كن من أوائل المهتمين</h1>
      <p className="mt-3 leading-8 text-ink-soft">إذا تم إطلاق منصة مالية رقمية مرخّصة مستقبلاً، يمكننا إبلاغك بالمستجدات وإمكانية الوصول المبكر.</p>

      <form onSubmit={join} className="mt-7 space-y-4" noValidate>
        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><input id="hp-wl" tabIndex={-1} autoComplete="off" /></div>
        <Field id="wl-name" label="الاسم" hint="اختياري">
          <input id="wl-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" />
        </Field>
        <fieldset className="space-y-3">
          <legend className="mb-1 text-[15px] font-medium">البريد الإلكتروني أو رقم الهاتف <span className="font-normal text-ink-mute">— واحد على الأقل</span></legend>
          <input aria-label="البريد الإلكتروني" className="input" type="email" inputMode="email" dir="ltr" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} />
          <input aria-label="رقم الهاتف" className="input text-right" type="tel" inputMode="tel" dir="ltr" placeholder="09xx xxx xxx" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={40} />
        </fieldset>
        {isBusiness && (
          <Field id="wl-co" label="اسم الشركة أو المشروع" hint="اختياري">
            <input id="wl-co" className="input" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={120} autoComplete="organization" />
          </Field>
        )}

        <fieldset className="space-y-2 pt-1">
          <legend className="mb-2 text-[15px] font-medium">أوافق على التواصل معي من أجل:</legend>
          <Consent checked={early} onChange={setEarly} text="مستجدات المشروع وإمكانية الوصول المبكر" />
          <Consent checked={interview} onChange={setInterview} text="مقابلة قصيرة لفهم احتياجاتي المالية" />
        </fieldset>

        <p className="text-[13px] leading-6 text-ink-mute">التسجيل لا يعني ضمان الحصول على حساب أو بطاقة أو أي خدمة مالية. <Link to="/privacy" className="underline underline-offset-4">إشعار الخصوصية</Link></p>

        {error && <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-[14px] text-red-800" role="alert">{error}</p>}

        <div className="flex flex-col gap-2 pt-2 sm:flex-row">
          <button type="submit" className="btn-primary flex-1 py-3.5" disabled={busy}>
            {busy && <Loader2 size={18} className="animate-spin" aria-hidden />}انضم إلى قائمة الانتظار
          </button>
          <button type="button" className="btn-ghost flex-1" onClick={onSkip} disabled={busy}>إنهاء دون تسجيل</button>
        </div>
      </form>
    </main>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium">{label} {hint && <span className="font-normal text-ink-mute">— {hint}</span>}</label>
      {children}
    </div>
  );
}

function Consent({ checked, onChange, text }: { checked: boolean; onChange: (v: boolean) => void; text: string }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded border px-4 py-3 transition-colors ${checked ? 'border-emerald-600 bg-emerald-50' : 'border-line-strong bg-surface'}`}>
      <input type="checkbox" className="mt-1.5 h-4 w-4 accent-emerald-600" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="text-[15px] leading-7">{text}</span>
    </label>
  );
}

function Done({ joined, onShare, onRestart }: { joined: boolean; onShare: () => void; onRestart: () => void }) {
  const [copied, setCopied] = useState(false);
  const shareText = 'شارك في دراسة احتياجات الدفع الإلكتروني الدولي في سوريا. الاستبيان قصير ومجاني.';
  const url = window.location.origin + '/';

  const share = async () => {
    onShare();
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try { await nav.share({ text: shareText, url }); return; } catch { /* cancelled → fall back silently */ return; }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('انسخ الرابط:', url);
    }
  };

  return (
    <Centered>
      <div className="max-w-md">
        <CheckCircle2 size={44} className="mx-auto mb-5 text-emerald-600" aria-hidden />
        <h1 className="text-2xl font-bold">شكراً لمشاركتك</h1>
        <p className="mt-3 leading-8 text-ink-soft">ساهمت في فهم احتياجات الدفع الإلكتروني في سوريا.</p>
        {joined && <p className="mt-4 text-sm text-emerald-700">تم حفظ تسجيلك في قائمة الانتظار.</p>}
        <button className="btn-primary mt-8 w-full sm:w-auto sm:px-8" onClick={share}>
          {copied ? <Copy size={18} aria-hidden /> : <Share2 size={18} aria-hidden />}
          {copied ? 'تم نسخ الرابط' : 'شارك الدراسة'}
        </button>
        <div className="mt-6 flex justify-center gap-4 text-sm text-ink-mute">
          <Link to="/" className="underline underline-offset-4" onClick={onRestart}>الصفحة الرئيسية</Link>
        </div>
      </div>
    </Centered>
  );
}

export type { Phase };
