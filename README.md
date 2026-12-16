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
  (app)/layout.tsx           bottom tab bar (Today, Stacks, Habits, Review)
  (app)/today/               Home/Travel switch, Now stack cards, standalone habits, Later stacks
  (app)/stacks/              stack list and new-stack form
  (app)/stacks/[id]/         links in order, 14-day history, weakest link, add/reorder/remove
  (run)/stacks/[id]/run/     full-screen run mode: step → celebrate → stack complete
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
  stack-card.tsx             a stack on Today, with Start/Resume and quick log
  run-stack.tsx              the run-stack flow
  stack-form.tsx, variant-toggle.tsx
lib/
  supabase/                  server, browser and middleware clients
  dates.ts                   local-date helpers (reps keyed by the user's day)
  size-check.ts              the 2-minute rule
  anchor.ts                  "After I…" display helper
  review-copy.ts             suggestion labels and hints
  stacks.ts                  stack loader, 14-day history, weakest link, add-link gate
types/                       app types + generated database types
middleware.ts                refreshes session, protects app routes
supabase/migrations/0001_init.sql
supabase/migrations/0002_stacks.sql
```

## Database at a glance

| Table | Purpose |
| --- | --- |
| `profiles` | Display name, time zone and which stack variant Today shows (created on sign-up) |
| `roles`, `identities` | Who you're becoming (UI in v2) |
| `habits` | Anchor, tiny action, full version, celebration, size estimate, setup notes, break-mode cue/reward |
| `stacks`, `stack_items` | Habit stacks (home or travel, optional start time) and their links in order. `move_stack_item` / `remove_stack_item` keep positions 0..n-1 |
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

- Habit stacks: stack cards on Today with a Home/Travel switch, full-screen run mode with tiny/full logging and a celebration after each link, stack summary with per-link 14-day history and weakest link, and a soft gate on adding links until every link hits 12 of 14 days

Still to build:
- Reminders: web push (service worker + VAPID keys) and a scheduled sender using `reminders.approx_time`
