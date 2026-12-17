/*
  Syria Payments Research — initial schema

  1. Tables
     - app_settings          (single row) public research contact + organizer name
     - app_private           (single row) secret salt for hashing IPs — never readable by clients
     - admin_users           Supabase Auth users who may access /admin (roles: owner, admin, viewer)
     - admin_invites         one-time invite codes for new admins
     - survey_responses      anonymous research answers
     - waitlist_registrations optional contact details with explicit consents
     - survey_events         anonymous funnel events
     - rate_limits           per-IP-hash counters for public RPCs

  2. Security
     - RLS enabled on every table. No anon policies at all: the public can never read or write tables directly.
     - The public submits only through SECURITY DEFINER functions that validate every field:
       submit_survey, join_waitlist, log_event, get_public_settings, admin_setup_needed.
     - Admin access is checked through admin_users (auth.uid()).
     - viewer role: analytics only. admin/owner: also contact details and data management.

  3. Value conventions
     - NULL                = question was shown but left unanswered (optional questions only)
     - 'not_applicable'    = question was skipped by branching
     - 'unknown'           = respondent chose "I don't know"
     - 'usd_0'             = respondent explicitly chose zero
*/

-- ---------------------------------------------------------------- settings
create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  research_contact_email text,
  organizer_name text,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;

create table if not exists public.app_private (
  id int primary key default 1 check (id = 1),
  ip_salt text not null default encode(sha256(convert_to(gen_random_uuid()::text || clock_timestamp()::text, 'UTF8')), 'hex')
);
insert into public.app_private (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------- admins
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null check (role in ('owner', 'admin', 'viewer')),
  created_at timestamptz not null default now()
);

create table if not exists public.admin_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null check (role in ('admin', 'viewer')),
  code_hash text not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);

-- ---------------------------------------------------------------- research data
create table if not exists public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  anonymous_session_id uuid not null unique,
  survey_version text not null default 'v1',
  created_at timestamptz not null default now(),
  customer_segment text not null,
  geographic_region text not null,
  governorate_other text,
  financial_needs text[] not null default '{}',
  current_payment_methods text[],
  failed_payment_frequency text,
  current_monthly_spending_range text,
  additional_monthly_spending_range text,
  incoming_monthly_payment_range text,
  incoming_payment_status text,
  fee_willingness text,
  purchase_intent text not null,
  business_size text,
  business_needs text[],
  referral_source text,
  campaign_source text,
  campaign_medium text,
  campaign_name text,
  completion_duration int,
  completion_status text not null default 'completed',
  is_test boolean not null default false,
  is_flagged_duplicate boolean not null default false,
  exclude_from_analytics boolean not null default false,
  quality_flag text,
  admin_note text,
  joined_waitlist boolean not null default false,
  joined_waitlist_at timestamptz,
  interview_volunteer boolean not null default false,
  ip_hash text
);
create index if not exists survey_responses_created_idx on public.survey_responses (created_at);

create table if not exists public.waitlist_registrations (
  id uuid primary key default gen_random_uuid(),
  survey_response_id uuid references public.survey_responses (id) on delete set null,
  created_at timestamptz not null default now(),
  name text,
  normalized_email text,
  normalized_phone text,
  company_name text,
  customer_segment text,
  early_access_consent boolean not null default false,
  interview_consent boolean not null default false,
  consent_timestamp timestamptz not null default now(),
  consent_version text not null,
  registration_status text not null default 'new'
    check (registration_status in ('new', 'contacted', 'interviewed', 'not_interested')),
  admin_note text,
  check (normalized_email is not null or normalized_phone is not null)
);
create unique index if not exists waitlist_email_uq on public.waitlist_registrations (normalized_email) where normalized_email is not null;
create unique index if not exists waitlist_phone_uq on public.waitlist_registrations (normalized_phone) where normalized_phone is not null;
create unique index if not exists waitlist_response_uq on public.waitlist_registrations (survey_response_id) where survey_response_id is not null;

create table if not exists public.survey_events (
  id bigint generated always as identity primary key,
  session_id uuid not null,
  event_type text not null check (event_type in
    ('survey_started','question_viewed','question_answered','survey_completed','waitlist_viewed','waitlist_joined','share_clicked')),
  question_id text,
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists survey_events_session_idx on public.survey_events (session_id);
create index if not exists survey_events_created_idx on public.survey_events (created_at);

create table if not exists public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);

-- ---------------------------------------------------------------- privileges
-- Defense in depth: besides RLS, the anon role has no table privileges at all.
revoke all on public.app_settings, public.app_private, public.admin_users, public.admin_invites,
  public.survey_responses, public.waitlist_registrations, public.survey_events, public.rate_limits
  from anon, public;
revoke all on public.app_private, public.rate_limits, public.admin_invites from authenticated;
revoke all on public.survey_responses, public.waitlist_registrations, public.survey_events,
  public.app_settings, public.admin_users from authenticated;

grant select, delete on public.survey_responses to authenticated;
grant update (is_test, is_flagged_duplicate, exclude_from_analytics, admin_note) on public.survey_responses to authenticated;
grant select, delete on public.waitlist_registrations to authenticated;
grant update (registration_status, admin_note) on public.waitlist_registrations to authenticated;
grant select, delete on public.survey_events to authenticated;
grant select on public.app_settings to authenticated;
grant update (research_contact_email, organizer_name, updated_at) on public.app_settings to authenticated;
grant select on public.admin_users to authenticated;

alter table public.app_settings enable row level security;
alter table public.app_private enable row level security;
alter table public.admin_users enable row level security;
alter table public.admin_invites enable row level security;
alter table public.survey_responses enable row level security;
alter table public.waitlist_registrations enable row level security;
alter table public.survey_events enable row level security;
alter table public.rate_limits enable row level security;

-- ---------------------------------------------------------------- role helpers
create or replace function public.admin_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.admin_users where user_id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid())
$$;

create or replace function public.can_manage() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid() and role in ('owner','admin'))
$$;

-- ---------------------------------------------------------------- policies
drop policy if exists "admins read responses" on public.survey_responses;
create policy "admins read responses" on public.survey_responses for select to authenticated using (public.is_admin());
drop policy if exists "managers update responses" on public.survey_responses;
create policy "managers update responses" on public.survey_responses for update to authenticated using (public.can_manage()) with check (public.can_manage());
drop policy if exists "managers delete responses" on public.survey_responses;
create policy "managers delete responses" on public.survey_responses for delete to authenticated using (public.can_manage());

drop policy if exists "managers read waitlist" on public.waitlist_registrations;
create policy "managers read waitlist" on public.waitlist_registrations for select to authenticated using (public.can_manage());
drop policy if exists "managers update waitlist" on public.waitlist_registrations;
create policy "managers update waitlist" on public.waitlist_registrations for update to authenticated using (public.can_manage()) with check (public.can_manage());
drop policy if exists "managers delete waitlist" on public.waitlist_registrations;
create policy "managers delete waitlist" on public.waitlist_registrations for delete to authenticated using (public.can_manage());

drop policy if exists "admins read events" on public.survey_events;
create policy "admins read events" on public.survey_events for select to authenticated using (public.is_admin());
drop policy if exists "managers delete events" on public.survey_events;
create policy "managers delete events" on public.survey_events for delete to authenticated using (public.can_manage());

drop policy if exists "admins read settings" on public.app_settings;
create policy "admins read settings" on public.app_settings for select to authenticated using (public.is_admin());
drop policy if exists "managers update settings" on public.app_settings;
create policy "managers update settings" on public.app_settings for update to authenticated using (public.can_manage()) with check (public.can_manage());

drop policy if exists "admins read admins" on public.admin_users;
create policy "admins read admins" on public.admin_users for select to authenticated using (public.is_admin());
-- app_private, rate_limits, admin_invites: no policies (functions only).

-- ---------------------------------------------------------------- internal helpers
create or replace function public._client_ip_hash() returns text
language plpgsql stable security definer set search_path = public as $$
declare
  h json;
  ip text;
  salt text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    h := null;
  end;
  ip := coalesce(
    nullif(h ->> 'cf-connecting-ip', ''),
    nullif(h ->> 'x-real-ip', ''),
    nullif(trim(split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1)), ''),
    'unknown');
  select ip_salt into salt from public.app_private where id = 1;
  return encode(sha256(convert_to(salt || '|' || ip, 'UTF8')), 'hex');
end $$;

create or replace function public._rate_ok(p_key text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  w timestamptz := date_bin(p_window, now(), timestamptz '2000-01-01 00:00:00+00');
  c int;
begin
  insert into public.rate_limits as r (key, window_start, count) values (p_key, w, 1)
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into c;
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return c <= p_max;
end $$;

-- clean free text: strip control chars, trim, cap length, empty -> null
create or replace function public._clean_text(p text, p_max int) returns text
language sql immutable as $$
  select nullif(left(btrim(regexp_replace(coalesce(p, ''), '[[:cntrl:]]', ' ', 'g')), p_max), '')
$$;

create or replace function public._req_choice(p jsonb, p_key text, p_allowed text[]) returns text
language plpgsql immutable as $$
declare v text := p ->> p_key;
begin
  if v is null or not (v = any (p_allowed)) then
    raise exception 'invalid:%', p_key using errcode = '22023';
  end if;
  return v;
end $$;

create or replace function public._opt_choice(p jsonb, p_key text, p_allowed text[]) returns text
language plpgsql immutable as $$
declare v text := p ->> p_key;
begin
  if v is null then return null; end if;
  if not (v = any (p_allowed)) then
    raise exception 'invalid:%', p_key using errcode = '22023';
  end if;
  return v;
end $$;

create or replace function public._multi(p jsonb, p_key text, p_allowed text[], p_required boolean) returns text[]
language plpgsql immutable as $$
declare
  arr text[];
  x text;
begin
  if p -> p_key is null or jsonb_typeof(p -> p_key) = 'null' then
    if p_required then raise exception 'invalid:%', p_key using errcode = '22023'; end if;
    return null;
  end if;
  if jsonb_typeof(p -> p_key) <> 'array' then
    raise exception 'invalid:%', p_key using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct e), '{}') into arr from jsonb_array_elements_text(p -> p_key) e;
  if p_required and cardinality(arr) = 0 then
    raise exception 'invalid:%', p_key using errcode = '22023';
  end if;
  foreach x in array arr loop
    if not (x = any (p_allowed)) then raise exception 'invalid:%', p_key using errcode = '22023'; end if;
  end loop;
  if cardinality(arr) = 0 then return null; end if;
  return arr;
end $$;

create or replace function public._source(p text) returns text
language sql immutable as $$
  select case
    when p is null or p = '' then null
    else left(lower(regexp_replace(p, '[^a-zA-Z0-9_.\-]', '', 'g')), 40)
  end
$$;

-- ---------------------------------------------------------------- public: submit survey
create or replace function public.submit_survey(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_session uuid;
  v_existing uuid;
  v_id uuid;
  v_ip text;
  v_test boolean := coalesce((p ->> 'is_test')::boolean, false);
  seg text; reg text; gov text;
  needs text[]; methods text[];
  fail text; cur text; addl text; inc text; inc_status text; fee text; intent text;
  bsize text; bneeds text[];
  has_out boolean; no_need boolean; show_inc boolean;
  dur int;
  qflag text;
  amounts text[] := array['usd_0','usd_1_24','usd_25_49','usd_50_99','usd_100_249','usd_250_499','usd_500_999','usd_1000_plus','unknown'];
  inc_amounts text[] := array['usd_0','usd_1_99','usd_100_249','usd_250_499','usd_500_999','usd_1000_2499','usd_2500_4999','usd_5000_plus','unknown'];
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 8000 then
    raise exception 'invalid:payload' using errcode = '22023';
  end if;

  begin
    v_session := (p ->> 'session_id')::uuid;
  exception when others then
    raise exception 'invalid:session_id' using errcode = '22023';
  end;
  if v_session is null then raise exception 'invalid:session_id' using errcode = '22023'; end if;

  -- idempotency: a retried request returns the original response
  select id into v_existing from public.survey_responses where anonymous_session_id = v_session;
  if v_existing is not null then
    return jsonb_build_object('ok', true, 'response_id', v_existing, 'status', 'existing');
  end if;

  -- honeypot: pretend success, store nothing
  if coalesce(p ->> 'hp', '') <> '' then
    return jsonb_build_object('ok', true, 'response_id', null, 'status', 'ok');
  end if;

  v_ip := public._client_ip_hash();
  if not public._rate_ok('submit:' || v_ip, 40, interval '1 hour') then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  seg := public._req_choice(p, 'customer_segment', array['student','employee','freelancer','business_owner','other']);
  reg := public._req_choice(p, 'geographic_region', array['damascus','aleppo','homs','hama','coast','other_syria','outside']);
  gov := case when reg = 'other_syria' then public._clean_text(p ->> 'governorate_other', 60) else null end;

  needs := public._multi(p, 'financial_needs',
    array['ai_software','online_shopping','receive_payments','ads_digital','intl_transfer','none'], true);
  if 'none' = any (needs) and cardinality(needs) > 1 then
    raise exception 'invalid:financial_needs' using errcode = '22023';
  end if;

  no_need := needs = array['none'];
  has_out := needs && array['ai_software','online_shopping','ads_digital','intl_transfer'];
  show_inc := seg in ('freelancer','business_owner') or 'receive_payments' = any (needs);

  if no_need then
    methods := null; fail := 'not_applicable'; fee := 'not_applicable';
  else
    methods := public._multi(p, 'current_payment_methods',
      array['syrian_card','foreign_card','virtual_prepaid','intermediary','person_abroad','cannot_pay','no_need'], true);
    if (('cannot_pay' = any (methods)) or ('no_need' = any (methods))) and cardinality(methods) > 1 then
      raise exception 'invalid:current_payment_methods' using errcode = '22023';
    end if;
    fail := public._req_choice(p, 'failed_payment_frequency', array['not_attempted','no_problem','once','two_five','more_five']);
    fee := public._req_choice(p, 'fee_willingness', array['none','pct_1','pct_2','pct_3','pct_5','depends','unknown']);
  end if;

  if has_out then
    cur := public._req_choice(p, 'current_monthly_spending_range', amounts);
    addl := public._req_choice(p, 'additional_monthly_spending_range', amounts);
  else
    cur := 'not_applicable'; addl := 'not_applicable';
  end if;

  if show_inc then
    inc := public._req_choice(p, 'incoming_monthly_payment_range', inc_amounts);
    if inc in ('usd_0', 'unknown') then
      inc_status := 'not_applicable';
    else
      inc_status := public._req_choice(p, 'incoming_payment_status', array['actual','confirmed_unmet','speculative']);
    end if;
  else
    inc := 'not_applicable'; inc_status := 'not_applicable';
  end if;

  intent := public._req_choice(p, 'purchase_intent', array['week','month','three_months','maybe_later','never']);

  if seg = 'business_owner' then
    bsize := public._opt_choice(p, 'business_size', array['s1','s2_5','s6_20','s21_50','s50_plus']);
    bneeds := public._multi(p, 'business_needs',
      array['employee_subscriptions','intl_customer_payments','payment_links','employee_cards','expense_mgmt','other'], false);
  else
    bsize := 'not_applicable'; bneeds := null;
  end if;

  dur := least(greatest(coalesce((p ->> 'completion_duration')::int, 0), 0), 86400);
  if dur < 6 then qflag := 'too_fast'; end if;

  insert into public.survey_responses (
    anonymous_session_id, survey_version, customer_segment, geographic_region, governorate_other,
    financial_needs, current_payment_methods, failed_payment_frequency,
    current_monthly_spending_range, additional_monthly_spending_range,
    incoming_monthly_payment_range, incoming_payment_status, fee_willingness, purchase_intent,
    business_size, business_needs, referral_source, campaign_source, campaign_medium, campaign_name,
    completion_duration, completion_status, is_test, quality_flag, exclude_from_analytics, ip_hash)
  values (
    v_session, 'v1', seg, reg, gov,
    needs, methods, fail,
    cur, addl, inc, inc_status, fee, intent,
    bsize, bneeds,
    public._source(p ->> 'referral_source'), public._source(p ->> 'campaign_source'),
    public._source(p ->> 'campaign_medium'), public._source(p ->> 'campaign_name'),
    dur, 'completed', v_test, qflag, qflag is not null, v_ip)
  on conflict (anonymous_session_id) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.survey_responses where anonymous_session_id = v_session;
    return jsonb_build_object('ok', true, 'response_id', v_id, 'status', 'existing');
  end if;

  insert into public.survey_events (session_id, event_type, is_test) values (v_session, 'survey_completed', v_test);
  return jsonb_build_object('ok', true, 'response_id', v_id, 'status', 'created');
end $$;

-- ---------------------------------------------------------------- public: waitlist
create or replace function public._normalize_phone(p text) returns text
language plpgsql immutable as $$
declare ph text;
begin
  if p is null or btrim(p) = '' then return null; end if;
  ph := translate(p, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  ph := regexp_replace(ph, '[\s\-\(\)\.]', '', 'g');
  if ph like '00%' then ph := '+' || substr(ph, 3); end if;
  if ph ~ '^09[0-9]{8}$' then ph := '+963' || substr(ph, 2);
  elsif ph ~ '^9[0-9]{8}$' then ph := '+963' || ph;
  elsif ph ~ '^9630?9[0-9]{8}$' then ph := '+' || ph;
  end if;
  ph := regexp_replace(ph, '^\+9630', '+963');
  if ph !~ '^\+[1-9][0-9]{7,14}$' then return 'invalid'; end if;
  if ph like '+963%' and ph !~ '^\+9639[0-9]{8}$' then return 'invalid'; end if;
  return ph;
end $$;

create or replace function public.join_waitlist(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_resp uuid;
  v_session uuid;
  r public.survey_responses%rowtype;
  v_email text;
  v_phone text;
  v_name text;
  v_company text;
  v_early boolean := coalesce((p ->> 'early_access_consent')::boolean, false);
  v_interview boolean := coalesce((p ->> 'interview_consent')::boolean, false);
  v_ip text;
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 4000 then
    raise exception 'invalid:payload' using errcode = '22023';
  end if;
  if coalesce(p ->> 'hp', '') <> '' then
    return jsonb_build_object('ok', true, 'status', 'created');
  end if;

  v_ip := public._client_ip_hash();
  if not public._rate_ok('waitlist:' || v_ip, 30, interval '1 hour') then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  begin
    v_resp := (p ->> 'response_id')::uuid;
    v_session := (p ->> 'session_id')::uuid;
  exception when others then
    raise exception 'invalid:response' using errcode = '22023';
  end;
  -- only the respondent who submitted the survey (knows both ids) can attach a registration
  select * into r from public.survey_responses where id = v_resp and anonymous_session_id = v_session;
  if r.id is null then raise exception 'invalid:response' using errcode = '22023'; end if;

  if not (v_early or v_interview) then
    raise exception 'invalid:consent' using errcode = '22023';
  end if;

  v_email := lower(public._clean_text(p ->> 'email', 254));
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then
    raise exception 'invalid:email' using errcode = '22023';
  end if;
  v_phone := public._normalize_phone(public._clean_text(p ->> 'phone', 40));
  if v_phone = 'invalid' then raise exception 'invalid:phone' using errcode = '22023'; end if;
  if v_email is null and v_phone is null then
    raise exception 'invalid:contact' using errcode = '22023';
  end if;

  v_name := public._clean_text(p ->> 'name', 100);
  v_company := case when r.customer_segment = 'business_owner' then public._clean_text(p ->> 'company_name', 120) else null end;

  -- already registered from this response, or same email / phone: no duplicate row
  if exists (select 1 from public.waitlist_registrations w
             where w.survey_response_id = r.id
                or (v_email is not null and w.normalized_email = v_email)
                or (v_phone is not null and w.normalized_phone = v_phone)) then
    return jsonb_build_object('ok', true, 'status', 'already_registered');
  end if;

  begin
    insert into public.waitlist_registrations (survey_response_id, name, normalized_email, normalized_phone,
      company_name, customer_segment, early_access_consent, interview_consent, consent_timestamp, consent_version)
    values (r.id, v_name, v_email, v_phone, v_company, r.customer_segment, v_early, v_interview, now(), 'waitlist-v1-2026-12');
  exception when unique_violation then
    return jsonb_build_object('ok', true, 'status', 'already_registered');
  end;

  update public.survey_responses
     set joined_waitlist = true, joined_waitlist_at = now(), interview_volunteer = v_interview
   where id = r.id;
  insert into public.survey_events (session_id, event_type, is_test) values (v_session, 'waitlist_joined', r.is_test);
  return jsonb_build_object('ok', true, 'status', 'created');
end $$;

-- ---------------------------------------------------------------- public: funnel events
create or replace function public.log_event(p_session uuid, p_type text, p_question text default null, p_test boolean default false)
returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if p_session is null or p_type not in
    ('survey_started','question_viewed','question_answered','waitlist_viewed','share_clicked') then
    return;
  end if;
  if p_question is not null and p_question !~ '^[a-z0-9_]{1,40}$' then return; end if;
  if not public._rate_ok('event:' || public._client_ip_hash(), 1500, interval '1 hour') then return; end if;
  insert into public.survey_events (session_id, event_type, question_id, is_test)
  values (p_session, p_type, p_question, coalesce(p_test, false));
end $$;

create or replace function public.get_public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('contact_email', research_contact_email, 'organizer_name', organizer_name)
  from public.app_settings where id = 1
$$;

-- ---------------------------------------------------------------- admin bootstrap & invites
create or replace function public.admin_setup_needed() returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.admin_users)
$$;

create or replace function public.claim_first_owner() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  lock table public.admin_users in exclusive mode;
  if exists (select 1 from public.admin_users) then
    raise exception 'already_initialized' using errcode = '42501';
  end if;
  insert into public.admin_users (user_id, email, role)
  values (auth.uid(), lower(coalesce(auth.jwt() ->> 'email', '')), 'owner');
  return jsonb_build_object('ok', true, 'role', 'owner');
end $$;

create or replace function public.create_admin_invite(p_email text, p_role text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_code text;
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if public.admin_role() is distinct from 'owner' then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'invalid:email' using errcode = '22023'; end if;
  if p_role not in ('admin','viewer') then raise exception 'invalid:role' using errcode = '22023'; end if;
  v_code := upper(substr(encode(sha256(convert_to(gen_random_uuid()::text || clock_timestamp()::text, 'UTF8')), 'hex'), 1, 12));
  update public.admin_invites set used_at = now() where email = v_email and used_at is null;
  insert into public.admin_invites (email, role, code_hash, created_by)
  values (v_email, p_role, encode(sha256(convert_to(v_code, 'UTF8')), 'hex'), auth.uid());
  return jsonb_build_object('ok', true, 'code', v_code, 'expires_in_days', 7);
end $$;

create or replace function public.claim_admin_invite(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  inv public.admin_invites%rowtype;
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into inv from public.admin_invites
   where code_hash = encode(sha256(convert_to(upper(btrim(coalesce(p_code, ''))), 'UTF8')), 'hex')
     and used_at is null and expires_at > now() and email = v_email
   for update;
  if inv.id is null then raise exception 'invalid:invite' using errcode = '22023'; end if;
  insert into public.admin_users (user_id, email, role) values (auth.uid(), v_email, inv.role)
  on conflict (user_id) do update set role = excluded.role;
  update public.admin_invites set used_at = now() where id = inv.id;
  return jsonb_build_object('ok', true, 'role', inv.role);
end $$;

create or replace function public.remove_admin(p_user_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.admin_role() is distinct from 'owner' then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user_id = auth.uid() then raise exception 'cannot_remove_self' using errcode = '22023'; end if;
  delete from public.admin_users where user_id = p_user_id;
end $$;

-- ---------------------------------------------------------------- function privileges
revoke execute on all functions in schema public from public, anon;
grant execute on function public.submit_survey(jsonb) to anon, authenticated;
grant execute on function public.join_waitlist(jsonb) to anon, authenticated;
grant execute on function public.log_event(uuid, text, text, boolean) to anon, authenticated;
grant execute on function public.get_public_settings() to anon, authenticated;
grant execute on function public.admin_setup_needed() to anon, authenticated;
grant execute on function public.claim_first_owner() to authenticated;
grant execute on function public.create_admin_invite(text, text) to authenticated;
grant execute on function public.claim_admin_invite(text) to authenticated;
grant execute on function public.remove_admin(uuid) to authenticated;
grant execute on function public.admin_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_manage() to authenticated;
