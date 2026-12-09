-- Cairn (working name) — v1 schema
-- Lives in its own "cairn" schema so it can share a Supabase project
-- (Bothy's) without touching that app's tables. Expose the schema in
-- Supabase: Project Settings > Data API > Exposed schemas > add "cairn".
-- Every table carries user_id so row-level security stays one simple rule:
-- "you can only see and change your own rows."
-- Child tables use composite foreign keys (parent_id, user_id) so a row can
-- never point at another user's parent row.

create schema if not exists cairn;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type cairn.habit_type   as enum ('build', 'break');
create type cairn.habit_status as enum ('active', 'paused', 'retired');
create type cairn.rep_size     as enum ('tiny', 'full');
create type cairn.miss_reason  as enum ('too_big', 'wrong_anchor', 'no_time', 'didnt_want_to', 'other');
create type cairn.review_kind  as enum ('monthly', 'quarterly');

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------------
create or replace function cairn.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user, created on sign-up)
-- ---------------------------------------------------------------------------
create table cairn.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text,
  timezone      text not null default 'America/Los_Angeles',
  onboarded_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create or replace function cairn.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into cairn.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger cairn_on_auth_user_created
  after insert on auth.users
  for each row execute function cairn.handle_new_user();

-- ---------------------------------------------------------------------------
-- Direction: roles and identity statements (UI arrives in v2; tables ready now)
-- ---------------------------------------------------------------------------
create table cairn.roles (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 40),
  good_looks_like  text check (char_length(good_looks_like) <= 200),
  sort_order       smallint not null default 0,
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  unique (id, user_id)
);

create table cairn.identities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  role_id     uuid not null,
  statement   text not null check (char_length(statement) between 1 and 120),
  created_at  timestamptz not null default now(),
  unique (id, user_id),
  foreign key (role_id, user_id) references cairn.roles (id, user_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Habits
-- ---------------------------------------------------------------------------
create table cairn.habits (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  identity_id   uuid,                         -- optional until roles ship (v2)
  type          cairn.habit_type   not null default 'build',
  anchor        text not null check (char_length(anchor) between 1 and 120),      -- "After I…"
  tiny_action   text not null check (char_length(tiny_action) between 1 and 120), -- "I will…"
  full_action   text check (char_length(full_action) <= 120),                      -- optional stretch
  celebration   text check (char_length(celebration) <= 120),
  est_minutes   smallint check (est_minutes > 0),                                  -- feeds the size check
  setup_notes   text check (char_length(setup_notes) <= 300),                      -- environment: obvious / easy
  cue           text check (char_length(cue) <= 120),                              -- break mode
  reward        text check (char_length(reward) <= 120),                           -- break mode
  status        cairn.habit_status not null default 'active',
  sort_order    smallint not null default 0,
  started_on    date not null default current_date,
  retired_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id),
  foreign key (identity_id, user_id) references cairn.identities (id, user_id)
    on delete set null (identity_id)
);

create index habits_user_status_idx on cairn.habits (user_id, status, sort_order);

create trigger habits_updated_at
  before update on cairn.habits
  for each row execute function cairn.set_updated_at();

-- ---------------------------------------------------------------------------
-- Reps: one per habit per local day. rep_date is the user's local date,
-- computed by the app from profiles.timezone.
-- ---------------------------------------------------------------------------
create table cairn.reps (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  habit_id   uuid not null,
  rep_date   date not null,
  size       cairn.rep_size not null default 'tiny',
  felt       smallint check (felt between 1 and 5),   -- asked every 5th rep
  logged_at  timestamptz not null default now(),
  unique (habit_id, rep_date),
  foreign key (habit_id, user_id) references cairn.habits (id, user_id) on delete cascade
);

create index reps_user_date_idx on cairn.reps (user_id, rep_date);

-- ---------------------------------------------------------------------------
-- Misses: one quick reason, no shame
-- ---------------------------------------------------------------------------
create table cairn.misses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  habit_id    uuid not null,
  miss_date   date not null,
  reason      cairn.miss_reason not null,
  note        text check (char_length(note) <= 200),
  created_at  timestamptz not null default now(),
  unique (habit_id, miss_date),
  foreign key (habit_id, user_id) references cairn.habits (id, user_id) on delete cascade
);

create index misses_user_date_idx on cairn.misses (user_id, miss_date);

-- ---------------------------------------------------------------------------
-- Evening journal: one entry per local day
-- ---------------------------------------------------------------------------
create table cairn.journal_entries (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  entry_date           date not null,
  went_well            text check (char_length(went_well) <= 500),
  slipped              text check (char_length(slipped) <= 500),
  tweak                text check (char_length(tweak) <= 500),
  gratitude            text check (char_length(gratitude) <= 500),
  stalled_goal_answer  text check (char_length(stalled_goal_answer) <= 500),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (user_id, entry_date)
);

create trigger journal_entries_updated_at
  before update on cairn.journal_entries
  for each row execute function cairn.set_updated_at();

-- ---------------------------------------------------------------------------
-- Reminders: start from an approximate time, learn from actual log times
-- ---------------------------------------------------------------------------
create table cairn.reminders (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  habit_id      uuid not null unique,
  approx_time   time not null,
  learned_time  time,
  enabled       boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (habit_id, user_id) references cairn.habits (id, user_id) on delete cascade
);

create trigger reminders_updated_at
  before update on cairn.reminders
  for each row execute function cairn.set_updated_at();

-- Web push subscriptions (one per device/browser)
create table cairn.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Weekly habit check-in and monthly/quarterly reviews
-- ---------------------------------------------------------------------------
create table cairn.weekly_checkins (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  week_start      date not null,
  working         text check (char_length(working) <= 300),
  anchor_to_fix   text check (char_length(anchor_to_fix) <= 300),
  recharge_habit  text check (char_length(recharge_habit) <= 300),
  created_at      timestamptz not null default now(),
  unique (user_id, week_start)
);

create table cairn.reviews (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  kind           cairn.review_kind not null,
  period_start   date not null,
  summary        text,
  habit_changes  jsonb not null default '[]'::jsonb,  -- [{habit_id, suggestion, accepted, before, after}]
  completed_at   timestamptz,
  created_at     timestamptz not null default now(),
  unique (user_id, kind, period_start)
);

-- ---------------------------------------------------------------------------
-- Row-level security: own rows only
-- ---------------------------------------------------------------------------
alter table cairn.profiles            enable row level security;
alter table cairn.roles               enable row level security;
alter table cairn.identities          enable row level security;
alter table cairn.habits              enable row level security;
alter table cairn.reps                enable row level security;
alter table cairn.misses              enable row level security;
alter table cairn.journal_entries     enable row level security;
alter table cairn.reminders           enable row level security;
alter table cairn.push_subscriptions  enable row level security;
alter table cairn.weekly_checkins     enable row level security;
alter table cairn.reviews             enable row level security;

create policy "own profile" on cairn.profiles
  for all to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "own rows" on cairn.roles              for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.identities         for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.habits             for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.reps               for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.misses             for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.journal_entries    for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.reminders          for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.push_subscriptions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.weekly_checkins    for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.reviews            for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Monthly review: completion rate, average feeling and a suggestion per habit.
-- Rules (v1, no AI):
--   too_early : fewer than 7 days tracked this month
--   rework    : done at least half the days but feels under 2.5 / 5
--   grow      : 90% or more
--   shrink    : under 50%
--   keep      : everything else
-- p_today is the user's local date (pass it from the app; the server runs in UTC).
-- ---------------------------------------------------------------------------
create or replace function cairn.month_review(p_month date, p_today date default current_date)
returns table (
  habit_id       uuid,
  tiny_action    text,
  days_possible  int,
  rep_count      int,
  pct            int,
  avg_felt       numeric,
  suggestion     text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select
      date_trunc('month', p_month)::date as m_start,
      least((date_trunc('month', p_month) + interval '1 month - 1 day')::date, p_today) as m_end
  ),
  h as (
    select hb.id, hb.tiny_action,
           greatest(hb.started_on, b.m_start) as s,
           b.m_end as e
    from cairn.habits hb
    cross join bounds b
    where hb.user_id = (select auth.uid())
      and hb.status <> 'retired'
      and hb.started_on <= b.m_end
  ),
  stats as (
    select h.id, h.tiny_action,
           (h.e - h.s + 1) as days_possible,
           count(r.id)::int as rep_count,
           avg(r.felt) as avg_felt
    from h
    left join cairn.reps r
      on r.habit_id = h.id and r.rep_date between h.s and h.e
    group by h.id, h.tiny_action, h.s, h.e
  )
  select
    id,
    tiny_action,
    days_possible,
    rep_count,
    round(100.0 * rep_count / nullif(days_possible, 0))::int,
    round(avg_felt, 1),
    case
      when days_possible < 7 then 'too_early'
      when avg_felt is not null and avg_felt < 2.5 and rep_count * 2 >= days_possible then 'rework'
      when rep_count * 100 >= days_possible * 90 then 'grow'
      when rep_count * 100 <  days_possible * 50 then 'shrink'
      else 'keep'
    end
  from stats
  order by 5 desc nulls last;
$$;

-- ---------------------------------------------------------------------------
-- API access for the cairn schema (RLS still limits rows to their owner)
-- ---------------------------------------------------------------------------
grant usage on schema cairn to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema cairn to authenticated, service_role;
grant usage on all sequences in schema cairn to authenticated, service_role;
grant execute on all functions in schema cairn to authenticated, service_role;
alter default privileges in schema cairn grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema cairn grant execute on functions to authenticated, service_role;

-- Users who signed up before Cairn existed (shared auth with Bothy) get a profile too.
insert into cairn.profiles (id, display_name)
select u.id, coalesce(u.raw_user_meta_data ->> 'name', split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;
