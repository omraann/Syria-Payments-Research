import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { Loader2 } from 'lucide-react';
import { isConfigured, supabase } from '../lib/supabase';
import { LangProvider, useLang } from './ui';
import { DEFAULT_FILTERS, Ev, Filters, Resp, WL, fetchAll } from './data';
import Dashboard from './Dashboard';
import Report from './Report';

export type Role = 'owner' | 'admin' | 'viewer';
export type Settings = { research_contact_email: string | null; organizer_name: string | null };

type DataCtx = {
  role: Role;
  email: string;
  responses: Resp[];
  events: Ev[];
  waitlist: WL[];
  settings: Settings;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  filters: Filters;
  setFilters: (f: Filters) => void;
  setResponses: React.Dispatch<React.SetStateAction<Resp[]>>;
  setWaitlist: React.Dispatch<React.SetStateAction<WL[]>>;
  setSettings: (s: Settings) => void;
};
const Ctx = createContext<DataCtx | null>(null);
export const useAdmin = () => useContext(Ctx)!;

export default function AdminApp() {
  return (
    <LangProvider>
      <div className="min-h-[100dvh] bg-paper" dir="auto">
        {isConfigured ? <Gate /> : <Message text="Database not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY." />}
      </div>
    </LangProvider>
  );
}

function Gate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [role, setRole] = useState<Role | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const checkRole = useCallback(async () => {
    if (!session) { setRole(null); return; }
    const { data, error } = await supabase.rpc('admin_role');
    setRole(error ? null : ((data as Role | null) ?? null));
  }, [session]);

  useEffect(() => { void checkRole(); }, [checkRole]);

  if (session === undefined || (session && role === undefined)) return <Spinner />;
  if (!session) return <Login />;
  if (!role) return <NoAccess email={session.user.email ?? ''} onGranted={checkRole} />;
  return <DataProvider role={role} email={session.user.email ?? ''} />;
}

function DataProvider({ role, email }: { role: Role; email: string }) {
  const [responses, setResponses] = useState<Resp[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);
  const [waitlist, setWaitlist] = useState<WL[]>([]);
  const [settings, setSettings] = useState<Settings>({ research_contact_email: null, organizer_name: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, e, s] = await Promise.all([
        fetchAll<Resp>('survey_responses'),
        fetchAll<Ev>('survey_events', 'session_id,event_type,question_id,is_test,created_at', 'id'),
        supabase.from('app_settings').select('research_contact_email,organizer_name').eq('id', 1).maybeSingle(),
      ]);
      setResponses(r);
      setEvents(e);
      if (s.data) setSettings(s.data as Settings);
      if (role !== 'viewer') setWaitlist(await fetchAll<WL>('waitlist_registrations'));
    } catch (err: unknown) {
      // Never surface backend error text: it discloses tables, columns and policy structure.
      console.debug('[admin]', err);
      setError('Could not load the research data. Check your connection and reload.');
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => { void reload(); }, [reload]);

  const value: DataCtx = {
    role, email, responses, events, waitlist, settings, loading, error, reload, filters, setFilters,
    setResponses, setWaitlist, setSettings,
  };
  return (
    <Ctx.Provider value={value}>
      <Routes>
        <Route path="report" element={<Report />} />
        <Route path="*" element={<Dashboard />} />
      </Routes>
    </Ctx.Provider>
  );
}

function Spinner() {
  return <div className="flex min-h-[60vh] items-center justify-center text-ink-mute"><Loader2 className="animate-spin" aria-label="Loading" /></div>;
}

function Message({ text }: { text: string }) {
  return <div className="p-10 text-center text-ink-soft">{text}</div>;
}

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  const { lang, setLang } = useLang();
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold"><span className="h-2 w-2 rounded-full bg-emerald-600" />Syria Payments Research</div>
        <button className="text-xs text-ink-mute underline" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>{lang === 'en' ? 'العربية' : 'English'}</button>
      </div>
      <h1 className="mb-6 text-xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}

function Login() {
  const { tr } = useLang();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    supabase.rpc('admin_setup_needed').then(({ data }) => {
      if (data === true) { setSetupNeeded(true); setMode('signup'); }
    });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        if (password.length < 10) throw new Error(tr('Use at least 10 characters.', 'استخدم 10 أحرف على الأقل.'));
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (!data.session) {
          setMsg({ type: 'info', text: tr('If that address can be registered, check your inbox to confirm it, then sign in.', 'إذا كان بالإمكان تسجيل هذا البريد، فتحقق من بريدك لتأكيده ثم سجّل الدخول.') });
          setMode('signin');
        }
      }
    } catch (err: unknown) {
      console.debug('[auth]', err);
      setMsg({
        type: 'error',
        text: mode === 'signin'
          ? tr('Incorrect email or password.', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.')
          : tr('Could not create the account. Check the email address and use a longer password.', 'تعذّر إنشاء الحساب. تحقق من البريد واستخدم كلمة مرور أطول.'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title={mode === 'signin' ? tr('Admin sign in', 'دخول الإدارة') : setupNeeded ? tr('Create the owner account', 'إنشاء حساب المالك') : tr('Create an invited account', 'إنشاء حساب بدعوة')}>
      {setupNeeded && mode === 'signup' && (
        <p className="mb-5 rounded border border-amber-200 bg-amber-50 p-3 text-[13px] leading-5 text-amber-900">
          {tr('First-time setup: the first account created here becomes the owner. Setup locks automatically afterwards.', 'الإعداد الأول: أول حساب يُنشأ هنا يصبح المالك، ثم يُقفل الإعداد تلقائياً.')}
        </p>
      )}
      <form onSubmit={submit} className="space-y-3">
        <input className="input" type="email" dir="ltr" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="input" type="password" dir="ltr" placeholder={tr('Password', 'كلمة المرور')} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} required />
        {msg && <p className={`text-[13px] ${msg.type === 'error' ? 'text-red-700' : 'text-emerald-700'}`} role="alert">{msg.text}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{mode === 'signin' ? tr('Sign in', 'دخول') : tr('Create account', 'إنشاء الحساب')}</button>
      </form>
      <button className="mt-4 text-[13px] text-ink-mute underline" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
        {mode === 'signin' ? tr('Invited? Create your account', 'لديك دعوة؟ أنشئ حسابك') : tr('Already have an account? Sign in', 'لديك حساب؟ سجّل الدخول')}
      </button>
    </AuthShell>
  );
}

function NoAccess({ email, onGranted }: { email: string; onGranted: () => void }) {
  const { tr } = useLang();
  const [setupNeeded, setSetupNeeded] = useState<boolean | null>(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { supabase.rpc('admin_setup_needed').then(({ data }) => setSetupNeeded(data === true)); }, []);

  const claimOwner = async () => {
    setBusy(true); setErr(null);
    const { error } = await supabase.rpc('claim_first_owner');
    setBusy(false);
    if (error) { console.debug('[admin]', error); setErr(tr('First-time setup is not available for this account. Only the first account registered for this project can become the owner.', 'الإعداد الأول غير متاح لهذا الحساب. يمكن لأول حساب مسجّل في هذا المشروع فقط أن يصبح المالك.')); } else onGranted();
  };
  const claimInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const { error } = await supabase.rpc('claim_admin_invite', { p_code: code });
    setBusy(false);
    if (error) setErr(tr('Invalid or expired code for this email.', 'الرمز غير صالح أو منتهي لهذا البريد.')); else onGranted();
  };

  return (
    <AuthShell title={tr('Access', 'الصلاحيات')}>
      <p className="mb-5 text-[13px] text-ink-mute" dir="ltr">{email}</p>
      {setupNeeded ? (
        <button className="btn-primary w-full" onClick={claimOwner} disabled={busy}>{tr('Become the owner (first-time setup)', 'تفعيل حساب المالك (الإعداد الأول)')}</button>
      ) : (
        <form onSubmit={claimInvite} className="space-y-3">
          <p className="text-[13px] text-ink-soft">{tr('This account has no admin access. Enter the invite code you received from the owner.', 'لا يملك هذا الحساب صلاحية. أدخل رمز الدعوة الذي أرسله لك المالك.')}</p>
          <input className="input font-mono uppercase" dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder="INVITE CODE" />
          <button className="btn-primary w-full" disabled={busy || !code.trim()}>{tr('Redeem invite', 'تفعيل الدعوة')}</button>
        </form>
      )}
      {err && <p className="mt-3 text-[13px] text-red-700" role="alert">{err}</p>}
      <button className="mt-6 text-[13px] text-ink-mute underline" onClick={() => supabase.auth.signOut()}>{tr('Sign out', 'تسجيل الخروج')}</button>
    </AuthShell>
  );
}
