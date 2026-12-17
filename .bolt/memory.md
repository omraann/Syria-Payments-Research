# Project memory

## Product intent & audience

- Finished, tested Vite + React app (survey/waitlist/events product) — maintenance mode only: no rewrites, refactors, or redesigns.
- Backend is Supabase; app is read/write over its public schema.

## Brand personality & voice

- Not yet inferred; defer to existing UI copy.

## Visual design & UX direction

- Existing design is final; do not alter styles or layout.

## Decisions, constraints & rationale

- Database schema defined by `supabase/migrations/20261217120000_init.sql`, applied exactly as written (verified already applied). 8 tables: settings, admins, invites, survey responses, waitlist, events, rate limits; RLS enabled on all; submit/waitlist/analytics functions present.
- Env config: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set via environment/secret storage (not in code). Keep secrets out of the repo and memory.
- Build via `npm run build` passes with current code.
- Publish is a manual user action (Bolt UI Publish button) — assistant cannot trigger it.

## Open questions & assumptions

- Assume migration state stays in sync; re-check tables before any future schema work.
- RLS policies and function behavior were not audited — assumed correct as shipped.