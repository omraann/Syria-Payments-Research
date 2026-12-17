import { useEffect, useMemo, useState } from 'react';
import { Download, Search, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { QUESTIONS, QuestionId, label } from '../lib/survey';
import { isValidEmail } from '../lib/phone';
import { useAdmin } from './AdminApp';
import { Resp, WL, suspectedDuplicates } from './data';
import { exportInterviews, exportResponses, exportWaitlist } from './exports';
import { Empty, Section, Select, useLang } from './ui';

/** Never render backend error text: it discloses tables, columns and policy structure. */
const logDetail = (e: unknown) => { if (e) console.debug('[admin]', e); };

const PAGE = 50;
const fmtDate = (s: string) => s.replace('T', ' ').slice(0, 16);

function Badge({ children, tone = 'gray' }: { children: React.ReactNode; tone?: 'gray' | 'amber' | 'red' | 'green' }) {
  const c = { gray: 'bg-paper text-ink-mute border-line', amber: 'bg-amber-50 text-amber-800 border-amber-200', red: 'bg-red-50 text-red-700 border-red-200', green: 'bg-emerald-50 text-emerald-700 border-emerald-100' }[tone];
  return <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium ${c}`}>{children}</span>;
}

// ------------------------------------------------------------------ responses
export function Responses({ rows }: { rows: Resp[] }) {
  const { tr, lang } = useLang();
  const { role, responses } = useAdmin();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Resp | null>(null);
  const suspects = useMemo(() => suspectedDuplicates(responses), [responses]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = [...rows].reverse();
    if (!s) return list;
    return list.filter((r) => [r.id, r.customer_segment, r.geographic_region, r.governorate_other, r.referral_source, r.purchase_intent,
      label('customer_segment', r.customer_segment, lang), label('geographic_region', r.geographic_region, lang)]
      .some((x) => (x ?? '').toLowerCase().includes(s)));
  }, [rows, q, lang]);
  useEffect(() => setPage(0), [q, rows]);
  const pageRows = filtered.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={15} className="absolute top-1/2 -translate-y-1/2 text-ink-mute ltr:left-2.5 rtl:right-2.5" />
          <input className="w-full rounded border border-line-strong bg-surface py-2 text-[13px] ltr:pl-8 ltr:pr-3 rtl:pr-8 rtl:pl-3" placeholder={tr('Search by ID, segment, region, source…', 'بحث بالمعرّف أو الشريحة أو المنطقة أو المصدر…')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn-outline" onClick={() => exportResponses(filtered)}><Download size={14} />CSV</button>
      </div>
      <p className="text-[12px] text-ink-mute">{tr('Anonymized responses. Use the Data filter above to show test or excluded submissions. "Possible duplicate" means same network + identical answers within 30 min — review before flagging; shared connections are common.',
        'ردود مجهولة الهوية. استخدم فلتر البيانات لإظهار ردود الاختبار أو المستبعدة. "تكرار محتمل" يعني نفس الشبكة وإجابات متطابقة خلال 30 دقيقة — راجعها قبل التعليم، فالشبكات المشتركة شائعة.')}</p>

      {!filtered.length ? <Empty text={tr('No responses.', 'لا توجد ردود.')} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead className="border-b border-line text-[12px] text-ink-mute">
              <tr>{[tr('Date', 'التاريخ'), tr('Segment', 'الشريحة'), tr('Region', 'المنطقة'), tr('Needs', 'الاحتياجات'), tr('Intent', 'النية'), tr('Duration', 'المدة'), tr('Status', 'الحالة')].map((h) => <th key={h} className="px-3 py-2 text-start font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.id} className="cursor-pointer border-b border-line/60 hover:bg-paper" onClick={() => setOpen(r)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(r)}>
                  <td className="px-3 py-2 tabular-nums text-ink-mute" dir="ltr">{fmtDate(r.created_at)}</td>
                  <td className="px-3 py-2">{label('customer_segment', r.customer_segment, lang)}</td>
                  <td className="px-3 py-2">{label('geographic_region', r.geographic_region, lang)}</td>
                  <td className="px-3 py-2">{(r.financial_needs ?? []).length}</td>
                  <td className="px-3 py-2">{label('purchase_intent', r.purchase_intent, lang)}</td>
                  <td className="px-3 py-2 tabular-nums">{r.completion_duration ?? '—'}s</td>
                  <td className="space-x-1 px-3 py-2 rtl:space-x-reverse">
                    {r.is_test && <Badge tone="amber">test</Badge>}
                    {r.is_flagged_duplicate && <Badge tone="red">duplicate</Badge>}
                    {r.exclude_from_analytics && <Badge tone="red">excluded</Badge>}
                    {r.quality_flag && <Badge tone="amber">{r.quality_flag}</Badge>}
                    {suspects.has(r.id) && !r.is_flagged_duplicate && <Badge>{tr('possible duplicate', 'تكرار محتمل')}</Badge>}
                    {r.joined_waitlist && <Badge tone="green">waitlist</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {filtered.length > PAGE && (
        <div className="flex items-center justify-center gap-3 text-[13px]">
          <button className="btn-outline" disabled={page === 0} onClick={() => setPage(page - 1)}>‹</button>
          <span className="tabular-nums text-ink-mute">{page + 1} / {Math.ceil(filtered.length / PAGE)}</span>
          <button className="btn-outline" disabled={(page + 1) * PAGE >= filtered.length} onClick={() => setPage(page + 1)}>›</button>
        </div>
      )}
      {open && <ResponseDrawer r={open} canManage={role !== 'viewer'} onClose={() => setOpen(null)} onChange={setOpen} />}
    </div>
  );
}

function ResponseDrawer({ r, canManage, onClose, onChange }: { r: Resp; canManage: boolean; onClose: () => void; onChange: (r: Resp | null) => void }) {
  const { tr, lang } = useLang();
  const { setResponses } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState(r.admin_note ?? '');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const patch = async (p: Partial<Pick<Resp, 'is_test' | 'is_flagged_duplicate' | 'exclude_from_analytics' | 'admin_note'>>) => {
    setBusy(true); setErr(null);
    const { data, error } = await supabase.from('survey_responses').update(p).eq('id', r.id).select().single();
    setBusy(false);
    if (error) { logDetail(error); return setErr(tr('Could not save that change.', 'تعذّر حفظ التغيير.')); }
    const updated = data as Resp;
    setResponses((list) => list.map((x) => (x.id === r.id ? updated : x)));
    onChange(updated);
  };
  const del = async () => {
    if (!window.confirm(tr('Permanently delete this response? Its funnel events stay; a linked waiting-list registration is kept but unlinked. This cannot be undone.',
      'حذف هذا الرد نهائياً؟ تبقى أحداث المسار، ويبقى تسجيل قائمة الانتظار المرتبط دون ربط. لا يمكن التراجع.'))) return;
    setBusy(true);
    const { error } = await supabase.from('survey_responses').delete().eq('id', r.id);
    setBusy(false);
    if (error) { logDetail(error); return setErr(tr('Could not delete this response.', 'تعذّر حذف هذا الرد.')); }
    setResponses((list) => list.filter((x) => x.id !== r.id));
    onChange(null);
  };

  const fields: QuestionId[] = Object.keys(QUESTIONS) as QuestionId[];
  const val = (qid: QuestionId) => {
    const v = (r as unknown as Record<string, unknown>)[qid];
    if (Array.isArray(v)) return v.map((x) => label(qid, x, lang)).join('، ');
    return label(qid, v as string | null, lang);
  };
  const deletable = r.is_test || r.is_flagged_duplicate || r.exclude_from_analytics;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/20" onClick={onClose} role="dialog" aria-modal="true">
      <div className="h-full w-full max-w-lg overflow-y-auto bg-surface p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold">{tr('Response', 'الرد')}</h3>
          <button className="btn-ghost p-1" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <p className="mb-4 break-all text-[11px] text-ink-mute" dir="ltr">{r.id} · {fmtDate(r.created_at)} · {r.completion_duration}s · {r.referral_source ?? '—'}</p>
        <dl className="space-y-3 text-[13px]">
          {fields.map((qid) => (
            <div key={qid}>
              <dt className="text-[12px] text-ink-mute">{QUESTIONS[qid][lang === 'ar' ? 'ar' : 'en']}</dt>
              <dd>{val(qid)}{qid === 'geographic_region' && r.governorate_other ? ` — ${r.governorate_other}` : ''}</dd>
            </div>
          ))}
        </dl>
        {canManage && (
          <div className="mt-6 space-y-3 border-t border-line pt-4">
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={r.is_test} disabled={busy} onChange={(e) => patch({ is_test: e.target.checked })} />{tr('Test submission', 'رد اختباري')}</label>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={r.is_flagged_duplicate} disabled={busy} onChange={(e) => patch({ is_flagged_duplicate: e.target.checked })} />{tr('Suspected duplicate', 'تكرار مشتبه')}</label>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={r.exclude_from_analytics} disabled={busy} onChange={(e) => patch({ exclude_from_analytics: e.target.checked })} />{tr('Exclude from analytics', 'استبعاد من التحليلات')}</label>
            <div className="flex gap-2">
              <input className="flex-1 rounded border border-line-strong px-2 py-1.5 text-[13px]" maxLength={500} placeholder={tr('Internal note', 'ملاحظة داخلية')} value={note} onChange={(e) => setNote(e.target.value)} />
              <button className="btn-outline" disabled={busy || note === (r.admin_note ?? '')} onClick={() => patch({ admin_note: note.trim() || null })}>{tr('Save', 'حفظ')}</button>
            </div>
            <button className="btn-outline text-red-700" disabled={busy || !deletable} onClick={del} title={deletable ? '' : tr('Mark as test, duplicate or excluded first', 'علّمه أولاً كاختبار أو تكرار أو مستبعد')}>
              <Trash2 size={14} />{tr('Delete response', 'حذف الرد')}
            </button>
            {!deletable && <p className="text-[11px] text-ink-mute">{tr('Only test, duplicate or excluded responses can be deleted.', 'يمكن حذف ردود الاختبار أو المكررة أو المستبعدة فقط.')}</p>}
            {err && <p className="text-[12px] text-red-700">{err}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ waiting list
const STATUSES = ['new', 'contacted', 'interviewed', 'not_interested'] as const;

export function Waitlist() {
  const { tr, lang } = useLang();
  const { waitlist, setWaitlist } = useAdmin();
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [err, setErr] = useState<string | null>(null);

  const statusLabel = (s: string) => ({ new: tr('New', 'جديد'), contacted: tr('Contacted', 'تم التواصل'), interviewed: tr('Interviewed', 'تمت المقابلة'), not_interested: tr('Not interested', 'غير مهتم') } as Record<string, string>)[s] ?? s;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...waitlist].reverse().filter((w) => {
      if (type === 'business' && w.customer_segment !== 'business_owner') return false;
      if (type === 'interview' && !w.interview_consent) return false;
      if (type === 'early' && !w.early_access_consent) return false;
      if (status !== 'all' && w.registration_status !== status) return false;
      if (s && ![w.name, w.normalized_email, w.normalized_phone, w.company_name].some((x) => (x ?? '').toLowerCase().includes(s))) return false;
      return true;
    });
  }, [waitlist, q, type, status]);

  const update = async (w: WL, registration_status: string) => {
    setErr(null);
    const { error } = await supabase.from('waitlist_registrations').update({ registration_status }).eq('id', w.id);
    if (error) { logDetail(error); return setErr(tr('Could not update the status.', 'تعذّر تحديث الحالة.')); }
    setWaitlist((l) => l.map((x) => (x.id === w.id ? { ...x, registration_status } : x)));
  };
  const remove = async (w: WL) => {
    if (!window.confirm(tr(`Permanently remove ${w.normalized_email ?? w.normalized_phone}? Use this for removal requests. This cannot be undone.`, `حذف ${w.normalized_email ?? w.normalized_phone} نهائياً؟ استخدم هذا لطلبات الحذف. لا يمكن التراجع.`))) return;
    setErr(null);
    const { error } = await supabase.from('waitlist_registrations').delete().eq('id', w.id);
    if (error) { logDetail(error); return setErr(tr('Could not remove this registration.', 'تعذّر حذف هذا التسجيل.')); }
    setWaitlist((l) => l.filter((x) => x.id !== w.id));
  };

  return (
    <div className="space-y-4">
      <div className="rounded border border-line bg-surface p-3 text-[12px] text-ink-mute">
        {tr('Restricted: personal contact details. Never shown in analytics, report or public pages. Contact people only for what they consented to.',
          'مقيّد: بيانات تواصل شخصية. لا تظهر في التحليلات أو التقرير أو الصفحات العامة. تواصل فقط للغرض الذي وافقوا عليه.')}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute top-1/2 -translate-y-1/2 text-ink-mute ltr:left-2.5 rtl:right-2.5" />
          <input className="w-full rounded border border-line-strong bg-surface py-2 text-[13px] ltr:pl-8 ltr:pr-3 rtl:pr-8 rtl:pl-3" placeholder={tr('Search name, email, phone, company', 'بحث بالاسم أو البريد أو الهاتف أو الشركة')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select label={tr('Show', 'عرض')} value={type} onChange={setType} options={[
          { v: 'all', label: tr('All', 'الكل') }, { v: 'business', label: tr('Business prospects', 'شركات محتملة') },
          { v: 'interview', label: tr('Interview volunteers', 'متطوعو المقابلات') }, { v: 'early', label: tr('Early-access consent', 'موافقة الوصول المبكر') }]} />
        <Select label={tr('Status', 'الحالة')} value={status} onChange={setStatus} options={[{ v: 'all', label: tr('All', 'الكل') }, ...STATUSES.map((s) => ({ v: s, label: statusLabel(s) }))]} />
        <button className="btn-outline" onClick={() => exportWaitlist(list)}><Download size={14} />{tr('Consented contacts', 'المسجلون بموافقة')}</button>
        <button className="btn-outline" onClick={() => exportInterviews(list)}><Download size={14} />{tr('Interview volunteers', 'متطوعو المقابلات')}</button>
      </div>
      {err && <p className="text-[13px] text-red-700">{err}</p>}
      <p className="text-[12px] text-ink-mute">{list.length} / {waitlist.length}</p>
      {!list.length ? <Empty text={tr('No registrations.', 'لا توجد تسجيلات.')} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[900px] text-[13px]">
            <thead className="border-b border-line text-[12px] text-ink-mute">
              <tr>{[tr('Registered', 'التسجيل'), tr('Name', 'الاسم'), 'Email', tr('Phone', 'الهاتف'), tr('Company', 'الشركة'), tr('Segment', 'الشريحة'), tr('Consents', 'الموافقات'), tr('Status', 'الحالة'), ''].map((h, i) => <th key={i} className="px-3 py-2 text-start font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {list.map((w) => (
                <tr key={w.id} className="border-b border-line/60">
                  <td className="px-3 py-2 tabular-nums text-ink-mute" dir="ltr">{fmtDate(w.created_at)}</td>
                  <td className="px-3 py-2">{w.name ?? '—'}</td>
                  <td className="px-3 py-2" dir="ltr">{w.normalized_email ?? '—'}</td>
                  <td className="px-3 py-2 tabular-nums" dir="ltr">{w.normalized_phone ?? '—'}</td>
                  <td className="px-3 py-2">{w.company_name ?? '—'}</td>
                  <td className="px-3 py-2">{w.customer_segment ? label('customer_segment', w.customer_segment, lang) : '—'}</td>
                  <td className="space-x-1 px-3 py-2 rtl:space-x-reverse">
                    {w.early_access_consent && <Badge tone="green">{tr('updates', 'مستجدات')}</Badge>}
                    {w.interview_consent && <Badge tone="amber">{tr('interview', 'مقابلة')}</Badge>}
                  </td>
                  <td className="px-3 py-2">
                    <select className="rounded border border-line-strong bg-surface px-1.5 py-1 text-[12px]" value={w.registration_status} onChange={(e) => update(w, e.target.value)}>
                      {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2"><button className="btn-ghost p-1 text-red-700" onClick={() => remove(w)} aria-label={tr('Remove', 'حذف')}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ settings
type AdminRow = { user_id: string; email: string; role: string; created_at: string };

export function SettingsPanel() {
  const { tr } = useLang();
  const { role, email, settings, setSettings } = useAdmin();
  const [contact, setContact] = useState(settings.research_contact_email ?? '');
  const [org, setOrg] = useState(settings.organizer_name ?? '');
  const [msg, setMsg] = useState<string | null>(null);
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState('admin');
  const [invCode, setInvCode] = useState<string | null>(null);
  const [pw, setPw] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  const loadAdmins = () => supabase.from('admin_users').select('user_id,email,role,created_at').order('created_at').then(({ data }) => setAdmins((data ?? []) as AdminRow[]));
  useEffect(() => { void loadAdmins(); }, []);
  useEffect(() => { setContact(settings.research_contact_email ?? ''); setOrg(settings.organizer_name ?? ''); }, [settings]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (contact.trim() && !isValidEmail(contact)) return setMsg(tr('Invalid email.', 'بريد غير صالح.'));
    const next = { research_contact_email: contact.trim() || null, organizer_name: org.trim().slice(0, 80) || null };
    const { error } = await supabase.from('app_settings').update({ ...next, updated_at: new Date().toISOString() }).eq('id', 1);
    if (error) { logDetail(error); return setMsg(tr('Could not save the settings.', 'تعذّر حفظ الإعدادات.')); }
    setSettings(next);
    setMsg(tr('Saved. The public privacy notice and footer now show this.', 'تم الحفظ. يظهر الآن في إشعار الخصوصية وأسفل الموقع.'));
  };
  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvCode(null);
    const { data, error } = await supabase.rpc('create_admin_invite', { p_email: invEmail, p_role: invRole });
    if (error) { logDetail(error); return setInvCode('ERROR: ' + tr('Could not create the invite. Check the email address and try again.', 'تعذّر إنشاء الدعوة. تحقق من البريد وأعد المحاولة.')); }
    setInvCode((data as { code: string }).code);
  };
  const removeAdmin = async (a: AdminRow) => {
    if (!window.confirm(tr(`Remove admin access for ${a.email}?`, `إزالة صلاحية ${a.email}؟`))) return;
    const { error } = await supabase.rpc('remove_admin', { p_user_id: a.user_id });
    if (!error) void loadAdmins();
  };
  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 10) return setPwMsg(tr('Use at least 10 characters.', 'استخدم 10 أحرف على الأقل.'));
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) logDetail(error);
    setPwMsg(error ? tr('Could not update the password. Try a longer, different password.', 'تعذّر تحديث كلمة المرور. جرّب كلمة مرور أطول ومختلفة.') : tr('Password updated.', 'تم تحديث كلمة المرور.'));
    if (!error) setPw('');
  };

  const canManage = role !== 'viewer';
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Section title={tr('Public research contact', 'بيانات التواصل العامة')} note={tr('Shown in the footer and privacy notice for removal requests. Leave the organizer blank to stay anonymous.', 'تظهر في أسفل الموقع وإشعار الخصوصية لطلبات الحذف. اترك اسم الجهة فارغاً لتبقى مجهولاً.')}>
        <form onSubmit={saveSettings} className="space-y-3">
          <label className="block text-[12px] text-ink-mute">{tr('Contact email', 'بريد التواصل')}
            <input className="input mt-1 py-2 text-[14px]" dir="ltr" type="email" value={contact} onChange={(e) => setContact(e.target.value)} disabled={!canManage} />
          </label>
          <label className="block text-[12px] text-ink-mute">{tr('Organizer name (optional, shown publicly)', 'اسم الجهة (اختياري، يظهر للعموم)')}
            <input className="input mt-1 py-2 text-[14px]" value={org} onChange={(e) => setOrg(e.target.value)} disabled={!canManage} maxLength={80} />
          </label>
          {canManage && <button className="btn-primary py-2 text-sm">{tr('Save', 'حفظ')}</button>}
          {msg && <p className="text-[12px] text-ink-soft">{msg}</p>}
        </form>
      </Section>

      <Section title={tr('Your account', 'حسابك')} note={email}>
        <form onSubmit={changePw} className="space-y-3">
          <input className="input py-2 text-[14px]" type="password" dir="ltr" autoComplete="new-password" placeholder={tr('New password (min 10 chars)', 'كلمة مرور جديدة (10 أحرف على الأقل)')} value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="btn-outline">{tr('Change password', 'تغيير كلمة المرور')}</button>
          {pwMsg && <p className="text-[12px] text-ink-soft">{pwMsg}</p>}
        </form>
      </Section>

      <Section title={tr('Administrators', 'المسؤولون')} note={tr('viewer = analytics only (no contact details). admin = everything except managing admins. owner = full control.', 'المشاهد = التحليلات فقط دون بيانات التواصل. المسؤول = كل شيء عدا إدارة المسؤولين. المالك = تحكم كامل.')} className="lg:col-span-2">
        <ul className="divide-y divide-line text-[13px]">
          {admins.map((a) => (
            <li key={a.user_id} className="flex items-center justify-between py-2">
              <span dir="ltr">{a.email}</span>
              <span className="flex items-center gap-3"><Badge>{a.role}</Badge>
                {role === 'owner' && a.role !== 'owner' && <button className="text-[12px] text-red-700 underline" onClick={() => removeAdmin(a)}>{tr('Remove', 'إزالة')}</button>}
              </span>
            </li>
          ))}
        </ul>
        {role === 'owner' && (
          <form onSubmit={invite} className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4">
            <label className="flex flex-1 flex-col gap-1 text-[12px] text-ink-mute">{tr('Invite by email', 'دعوة بالبريد')}
              <input className="rounded border border-line-strong px-2 py-1.5 text-[13px]" dir="ltr" type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} required />
            </label>
            <Select label={tr('Role', 'الدور')} value={invRole} onChange={setInvRole} options={[{ v: 'admin', label: 'admin' }, { v: 'viewer', label: 'viewer' }]} />
            <button className="btn-primary py-2 text-sm">{tr('Create invite', 'إنشاء دعوة')}</button>
            {invCode && (
              <p className="w-full rounded bg-paper p-3 text-[13px]">
                {invCode.startsWith('ERROR') ? invCode : <>
                  {tr('Send this one-time code privately (valid 7 days). They open /admin, choose “Invited? Create your account” with that exact email, then enter the code:', 'أرسل هذا الرمز لمرة واحدة بشكل خاص (صالح 7 أيام). يفتح ‎/admin‎ ويختار "لديك دعوة؟" بنفس البريد ثم يُدخل الرمز:')}
                  <code className="ms-2 select-all font-mono font-semibold" dir="ltr">{invCode}</code>
                </>}
              </p>
            )}
          </form>
        )}
      </Section>
    </div>
  );
}
