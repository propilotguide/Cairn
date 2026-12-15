-- Habit stacks: ordered chains of habits where finishing one is the cue for
-- the next. A stack belongs to a variant (home or travel) so the same morning
-- can have a hotel version. Each link is a habit; its own "After I…" anchor
-- stays on the habit, so a habit can sit in a home and a travel stack at once.

-- ---------------------------------------------------------------------------
-- Which variant Today shows (the Home / Travel switch)
-- ---------------------------------------------------------------------------
alter table cairn.profiles
  add column stack_variant text not null default 'home'
    check (stack_variant in ('home', 'travel'));

-- ---------------------------------------------------------------------------
-- Stacks
-- ---------------------------------------------------------------------------
create table cairn.stacks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 40),
  variant      text not null default 'home' check (variant in ('home', 'travel')),
  starts_at    time,                          -- null: always "Now"; else "Later" until this local time
  sort_order   smallint not null default 0,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, user_id)
);

create index stacks_user_variant_idx on cairn.stacks (user_id, variant, sort_order);

create trigger stacks_updated_at
  before update on cairn.stacks
  for each row execute function cairn.set_updated_at();

-- ---------------------------------------------------------------------------
-- Stack items: one row per link, in order
-- ---------------------------------------------------------------------------
create table cairn.stack_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  stack_id    uuid not null,
  habit_id    uuid not null,
  position    smallint not null check (position >= 0),
  created_at  timestamptz not null default now(),
  unique (stack_id, habit_id),
  -- Deferrable so a reorder can swap two positions inside one transaction.
  unique (stack_id, position) deferrable initially deferred,
  foreign key (stack_id, user_id) references cairn.stacks (id, user_id) on delete cascade,
  foreign key (habit_id, user_id) references cairn.habits (id, user_id) on delete cascade
);

create index stack_items_habit_idx on cairn.stack_items (habit_id);

-- ---------------------------------------------------------------------------
-- Row-level security: same "own rows" rule as every other table
-- ---------------------------------------------------------------------------
alter table cairn.stacks      enable row level security;
alter table cairn.stack_items enable row level security;

create policy "own rows" on cairn.stacks      for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on cairn.stack_items for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on cairn.stacks, cairn.stack_items to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Move a link up or down one place, swapping with its neighbour atomically.
-- ---------------------------------------------------------------------------
create or replace function cairn.move_stack_item(p_item_id uuid, p_direction smallint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_stack uuid;
  v_pos   smallint;
  v_other uuid;
begin
  select stack_id, position into v_stack, v_pos
  from cairn.stack_items where id = p_item_id;
  if v_stack is null then
    return;
  end if;

  select id into v_other
  from cairn.stack_items
  where stack_id = v_stack and position = v_pos + p_direction;
  if v_other is null then
    return;
  end if;

  update cairn.stack_items set position = v_pos + p_direction where id = p_item_id;
  update cairn.stack_items set position = v_pos where id = v_other;
end;
$$;

-- Remove a link and close the gap so positions stay 0..n-1.
create or replace function cairn.remove_stack_item(p_item_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_stack uuid;
  v_pos   smallint;
begin
  delete from cairn.stack_items where id = p_item_id
  returning stack_id, position into v_stack, v_pos;
  if v_stack is null then
    return;
  end if;
  update cairn.stack_items set position = position - 1
  where stack_id = v_stack and position > v_pos;
end;
$$;

grant execute on function cairn.move_stack_item(uuid, smallint) to authenticated, service_role;
grant execute on function cairn.remove_stack_item(uuid) to authenticated, service_role;
