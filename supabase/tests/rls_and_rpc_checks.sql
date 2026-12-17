\set ON_ERROR_STOP 0
set role anon;
-- anon cannot read
select count(*) from survey_responses;
select count(*) from waitlist_registrations;
-- student, no needs
select submit_survey('{"session_id":"11111111-1111-1111-1111-111111111111","customer_segment":"student","geographic_region":"damascus","financial_needs":["none"],"purchase_intent":"maybe_later","completion_duration":40}');
-- idempotent retry
select submit_survey('{"session_id":"11111111-1111-1111-1111-111111111111","customer_segment":"student","geographic_region":"damascus","financial_needs":["none"],"purchase_intent":"maybe_later","completion_duration":40}');
-- freelancer full
select submit_survey('{"session_id":"22222222-2222-2222-2222-222222222222","customer_segment":"freelancer","geographic_region":"other_syria","governorate_other":"  درعا ","financial_needs":["ai_software","receive_payments"],"current_payment_methods":["intermediary"],"failed_payment_frequency":"two_five","current_monthly_spending_range":"usd_25_49","additional_monthly_spending_range":"usd_50_99","incoming_monthly_payment_range":"usd_500_999","incoming_payment_status":"confirmed_unmet","fee_willingness":"pct_2","purchase_intent":"week","completion_duration":70}');
-- business owner, skip optional
select submit_survey('{"session_id":"33333333-3333-3333-3333-333333333333","customer_segment":"business_owner","geographic_region":"outside","financial_needs":["receive_payments"],"current_payment_methods":["no_need"],"failed_payment_frequency":"not_attempted","incoming_monthly_payment_range":"usd_0","fee_willingness":"unknown","purchase_intent":"month","business_needs":["payment_links"],"completion_duration":3}');
-- invalid: none + other
select submit_survey('{"session_id":"44444444-4444-4444-4444-444444444444","customer_segment":"student","geographic_region":"damascus","financial_needs":["none","ai_software"],"purchase_intent":"week"}');
-- invalid: missing required spending for outgoing
select submit_survey('{"session_id":"55555555-5555-5555-5555-555555555555","customer_segment":"employee","geographic_region":"homs","financial_needs":["online_shopping"],"current_payment_methods":["foreign_card"],"failed_payment_frequency":"once","fee_willingness":"pct_1","purchase_intent":"week"}');
-- honeypot
select submit_survey('{"session_id":"66666666-6666-6666-6666-666666666666","hp":"x","customer_segment":"student","geographic_region":"damascus","financial_needs":["none"],"purchase_intent":"week"}');
-- waitlist
select id as fid from survey_responses limit 1; -- should fail (anon)
reset role;
select id as fid from survey_responses where anonymous_session_id='22222222-2222-2222-2222-222222222222' \gset
set role anon;
select join_waitlist(jsonb_build_object('response_id', :'fid', 'session_id','22222222-2222-2222-2222-222222222222','name','Ali','phone','0944 123 456','early_access_consent',true));
select join_waitlist(jsonb_build_object('response_id', :'fid', 'session_id','22222222-2222-2222-2222-222222222222','phone','+963944123456','early_access_consent',true));
select join_waitlist(jsonb_build_object('response_id', :'fid', 'session_id','99999999-2222-2222-2222-222222222222','phone','+963944123457','early_access_consent',true));
select join_waitlist(jsonb_build_object('response_id', :'fid', 'session_id','22222222-2222-2222-2222-222222222222','email','bad@x','early_access_consent',true));
select join_waitlist(jsonb_build_object('response_id', :'fid', 'session_id','22222222-2222-2222-2222-222222222222','phone','0811','early_access_consent',true));
select join_waitlist(jsonb_build_object('response_id', :'fid', 'session_id','22222222-2222-2222-2222-222222222222','email','a@b.com'));
select _normalize_phone('٠٩٤٤١٢٣٤٥٦'), _normalize_phone('00905321234567'), _normalize_phone('+1 (415) 555-1234'), _normalize_phone('011234567');
select log_event('22222222-2222-2222-2222-222222222222','question_viewed','customer_segment');
select log_event('22222222-2222-2222-2222-222222222222','survey_completed',null);
select get_public_settings(), admin_setup_needed();
select claim_first_owner();
-- authenticated non-admin
reset role;
insert into auth.users values ('aaaaaaaa-0000-0000-0000-000000000001','owner@x.com'),('aaaaaaaa-0000-0000-0000-000000000002','rando@x.com'),('aaaaaaaa-0000-0000-0000-000000000003','viewer@x.com');
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000002'; set request.jwt.claim.email='rando@x.com';
set role authenticated;
select count(*) as rando_sees from survey_responses;
reset role;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001'; set request.jwt.claim.email='owner@x.com';
set role authenticated;
select claim_first_owner();
select count(*) as owner_sees_responses from survey_responses;
select normalized_phone, customer_segment from waitlist_registrations;
update survey_responses set is_test = true where anonymous_session_id='11111111-1111-1111-1111-111111111111';
update survey_responses set customer_segment='other';  -- must fail (column grant)
select create_admin_invite('viewer@x.com','viewer') as inv \gset
reset role;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000002'; set request.jwt.claim.email='rando@x.com';
set role authenticated;
select claim_first_owner();
select claim_admin_invite(:'inv'::jsonb->>'code');  -- wrong email, must fail
reset role;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000003'; set request.jwt.claim.email='viewer@x.com';
set role authenticated;
select claim_admin_invite(:'inv'::jsonb->>'code');
select count(*) as viewer_sees_responses from survey_responses;
select count(*) as viewer_sees_waitlist from waitlist_registrations;
reset role;
select anonymous_session_id, customer_segment, governorate_other, current_monthly_spending_range, incoming_payment_status, business_size, quality_flag, exclude_from_analytics, joined_waitlist, is_test from survey_responses order by created_at;
select event_type, count(*) from survey_events group by 1;
