-- F6: do not reveal whether an email or phone is already on the waiting list.
-- Identical behaviour, uniform response.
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

  -- already registered from this response, or same email / phone: no duplicate row.
  -- The response is deliberately indistinguishable from a fresh registration so that
  -- membership of the waiting list cannot be probed.
  if exists (select 1 from public.waitlist_registrations w
             where w.survey_response_id = r.id
                or (v_email is not null and w.normalized_email = v_email)
                or (v_phone is not null and w.normalized_phone = v_phone)) then
    return jsonb_build_object('ok', true, 'status', 'created');
  end if;

  begin
    insert into public.waitlist_registrations (survey_response_id, name, normalized_email, normalized_phone,
      company_name, customer_segment, early_access_consent, interview_consent, consent_timestamp, consent_version)
    values (r.id, v_name, v_email, v_phone, v_company, r.customer_segment, v_early, v_interview, now(), 'waitlist-v1-2026-12');
  exception when unique_violation then
    return jsonb_build_object('ok', true, 'status', 'created');
  end;

  update public.survey_responses
     set joined_waitlist = true, joined_waitlist_at = now(), interview_volunteer = v_interview
   where id = r.id;
  insert into public.survey_events (session_id, event_type, is_test) values (v_session, 'waitlist_joined', r.is_test);
  return jsonb_build_object('ok', true, 'status', 'created');
end $$;

revoke execute on function public.join_waitlist(jsonb) from public;
grant execute on function public.join_waitlist(jsonb) to anon, authenticated;
