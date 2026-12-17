-- F2: internal helpers are only ever called from inside SECURITY DEFINER functions,
-- which execute as their owner. No client role needs EXECUTE on them.
revoke execute on function public._rate_ok(text, int, interval) from authenticated, anon, public;
revoke execute on function public._client_ip_hash() from authenticated, anon, public;
revoke execute on function public._clean_text(text, int) from authenticated, anon, public;
revoke execute on function public._req_choice(jsonb, text, text[]) from authenticated, anon, public;
revoke execute on function public._opt_choice(jsonb, text, text[]) from authenticated, anon, public;
revoke execute on function public._multi(jsonb, text, text[], boolean) from authenticated, anon, public;
revoke execute on function public._source(text) from authenticated, anon, public;
revoke execute on function public._normalize_phone(text) from authenticated, anon, public;
