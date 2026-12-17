# Syria Payments Research — دراسة واقع الدفع الإلكتروني في سوريا

Independent market-research site: Arabic RTL survey → optional waiting list → secure admin dashboard, financial opportunity calculator, CSV exports and a print-ready bank report.

**Stack:** React + TypeScript + Vite + Tailwind, Recharts, Supabase-compatible Postgres (Bolt Database).

## Deploy on bolt.new

1. Import this GitHub repo into bolt.new.
2. Paste this prompt into Bolt:

   > This repository is a finished, tested app. Do not rewrite, refactor or redesign any code.
   > 1. Connect the Bolt Database to this project.
   > 2. Apply the migration `supabase/migrations/20261217120000_init.sql` exactly as written, without changes.
   > 3. Make sure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set from the connected database.
   > 4. Run `npm install` and `npm run build`, then publish.

3. **Immediately after publishing, before sharing the link:** open `/admin`, create your account (email + password, 10+ characters). The first account becomes the **owner** and setup then locks itself. If it asks you to confirm your email, confirm it, sign in, and press "Become the owner".
4. In **Admin → Settings**, enter the research contact email (shown in the footer and privacy notice). Leave "Organizer name" empty to stay anonymous.
5. Test with `/?test=1`: those submissions are marked as test data and excluded from analytics and the report.

Optional: after inviting your admins, you can disable public sign-ups in the Bolt database auth settings. It isn't required — accounts without admin access can see nothing.

## Adding admins
Admin → Settings → "Invite by email" → share the one-time code (valid 7 days). They open `/admin`, pick "Invited? Create your account" with that exact email, then enter the code.
Roles: **viewer** (analytics only, no contact details), **admin** (everything except managing admins), **owner**.

## Share links
Any link works. Optional: add `?src=instagram`, `?src=whatsapp`, etc. to see channels in "Acquisition source". Otherwise the referrer is captured automatically when the app sends one.

## Security model
- RLS on every table, **no anon policies**, and the anon role has no table privileges at all.
- The public can only call validated `SECURITY DEFINER` functions: `submit_survey`, `join_waitlist`, `log_event`, `get_public_settings`, `admin_setup_needed`.
- Server-side validation of every answer, branching consistency and exclusive options; idempotent submissions (retries never duplicate); honeypot + minimum time; per-IP-hash rate limits (generous, because many Syrian users share IPs).
- IPs are stored only as salted SHA-256 hashes. No fingerprinting. No banking data collected.
- Waiting-list contacts are deduplicated by normalized email/phone (Syrian `09…` → `+9639…`) and visible only to owner/admin.
- Only the public anon key is in the frontend.

## Data conventions
`NULL` = shown but unanswered (optional questions) · `not_applicable` = skipped by branching · `unknown` = "I don't know" · `usd_0` = explicit zero. Money totals exclude unknown / n.a. / unanswered and show their counts; open-ended top ranges use the lower threshold unless an explicit scenario assumption is entered.

## Development
```
npm install
cp .env.example .env   # fill in the two values
npm run dev
npm test               # branching, money ranges, phone, CSV injection, funnel, scenario math
npm run build
```
Database checks: `supabase/tests/` runs the migration against plain Postgres with a minimal Supabase stub and exercises RLS, validation, idempotency, waitlist dedupe and admin bootstrap.
