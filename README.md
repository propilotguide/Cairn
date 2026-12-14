# habit-app (Cairn, working name)

v1 core loop: habit builder with size check → one-tap logging with celebration → evening journal → rules-based monthly review.
Stack: Next.js (App Router) + Supabase (Postgres, auth, RLS) + Vercel.

Internal names stay neutral (`habit-app`) so renaming Cairn before launch is a text change, not a migration.

## Setup

1. **Supabase**: Cairn shares Bothy's project (`hdllonrjanhpcropdwqk`) but keeps every table in its own `cairn` schema, so Bothy's `public` tables are never touched. Sign-ins are shared between the two apps.
   - The schema is already applied (`supabase/migrations/0001_init.sql`).
   - Project Settings > Data API > **Exposed schemas**: add `cairn`. Without this the app gets "schema must be one of the following" errors.
   - Auth > URL Configuration > **Redirect URLs**: add `http://localhost:3000/auth/callback` and `https://<your-vercel-domain>/auth/callback`.
2. **Types** (optional, needs the Supabase CLI): `supabase link --project-ref hdllonrjanhpcropdwqk && npm run db:types`
3. **Env**: copy `.env.example` to `.env.local` and fill in the URL and anon/publishable key.
4. **Run**: `npm install && npm run dev`, open http://localhost:3000, sign in with a magic link.
5. **Icons**: add `public/icons/icon-192.png` and `icon-512.png` for the installable app.
6. **Deploy**: push to GitHub, import into Vercel, add the same env vars.

## Folder map

```
app/
  layout.tsx                 fonts, metadata, PWA settings
  page.tsx                   redirects to /today
  manifest.ts                installable web app
  globals.css                design tokens from the mockup
  (auth)/login/              magic-link sign-in
  auth/callback/route.ts     exchanges the link code for a session
  (app)/layout.tsx           bottom tab bar (Today, Habits, Review)
  (app)/today/               habits for today, one-tap logging
  (app)/habits/              habit list
  (app)/habits/new/          habit builder with the size check
  (app)/journal/             evening three lines
  (app)/review/              monthly grow / keep / rework / shrink
  (app)/review/[habitId]/    apply a suggestion to one habit
actions/                     server actions: reps, habits, journal, review
components/
  habit-list.tsx             optimistic logging, toast, every-5th-rep check-in
  habit-form.tsx             shared by new and edit habit
  miss-reasons.tsx           one-tap reasons on the journal
  tab-bar.tsx
lib/
  supabase/                  server, browser and middleware clients
  dates.ts                   local-date helpers (reps keyed by the user's day)
  size-check.ts              the 2-minute rule
  anchor.ts                  "After I…" display helper
  review-copy.ts             suggestion labels and hints
types/                       app types + generated database types
middleware.ts                refreshes session, protects app routes
supabase/migrations/0001_init.sql
```

## Database at a glance

| Table | Purpose |
| --- | --- |
| `profiles` | Display name and time zone (created on sign-up) |
| `roles`, `identities` | Who you're becoming (UI in v2) |
| `habits` | Anchor, tiny action, full version, celebration, size estimate, setup notes, break-mode cue/reward |
| `reps` | One per habit per local day, with size and an occasional 1–5 feeling score |
| `misses` | One reason per missed day |
| `journal_entries` | Evening three lines, one per day |
| `reminders`, `push_subscriptions` | Approximate reminder time, learned time, web push devices |
| `weekly_checkins`, `reviews` | Sunday habit check-in, monthly/quarterly review results |

`month_review(p_month, p_today)` returns each habit's completion rate, average feeling and suggestion:
`too_early` (<7 days), `rework` (done ≥50% but feels <2.5), `grow` (≥90%), `shrink` (<50%), else `keep`.

Every table has row-level security: users only see their own rows. Child rows use composite foreign keys so they can't point at another user's habit.

## v1 status

Done:
- Habit builder with the 2-minute size check; edit, pause, resume and retire habits (`/habits/[id]`)
- One-tap logging with the toast and the every-5th-rep check-in
- Evening journal with a one-tap miss reason for each unlogged habit
- Monthly review with grow / shrink / rework adjust screens (`/review/[habitId]`); accepted changes are recorded in `reviews.habit_changes`

Still to build:
- Reminders: web push (service worker + VAPID keys) and a scheduled sender using `reminders.approx_time`
