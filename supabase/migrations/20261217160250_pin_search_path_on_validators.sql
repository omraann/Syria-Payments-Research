-- F7: pin search_path on the validator helpers, matching the rest of the schema.
alter function public._clean_text(text, int) set search_path = public, pg_temp;
alter function public._req_choice(jsonb, text, text[]) set search_path = public, pg_temp;
alter function public._opt_choice(jsonb, text, text[]) set search_path = public, pg_temp;
alter function public._multi(jsonb, text, text[], boolean) set search_path = public, pg_temp;
alter function public._source(text) set search_path = public, pg_temp;
alter function public._normalize_phone(text) set search_path = public, pg_temp;
