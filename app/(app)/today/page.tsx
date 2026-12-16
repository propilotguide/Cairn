import Link from 'next/link';
import { getSessionContext } from '@/lib/supabase/server';
import { HabitList } from '@/components/habit-list';
import { StackCard } from '@/components/stack-card';
import { VariantToggle } from '@/components/variant-toggle';
import { loadStacks, localTime, shiftDate } from '@/lib/stacks';
import type { Habit, TodayHabit } from '@/types/app';

export const dynamic = 'force-dynamic';

// How far back the streak badge looks. Longer streaks show as "60+".
const STREAK_WINDOW_DAYS = 60;

function streakEndingYesterday(days: Set<string>, today: string): number {
  let n = 0;
  let d = shiftDate(today, -1);
  while (days.has(d)) {
    n++;
    d = shiftDate(d, -1);
  }
  return n;
}

function greeting(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  return 'Evening';
}

export default async function TodayPage() {
  const { supabase, today, timezone, displayName, variant } = await getSessionContext();
  const now = localTime(timezone);

  const [stacks, { data: stackedRows }, { data: habits }, { data: reps }] = await Promise.all([
    loadStacks(supabase, { today, timezone, variant }),
    // Habits in any live stack (either variant) live inside their stack card,
    // not in the standalone list.
    supabase.from('stack_items').select('habit_id, stacks!inner(archived_at)').is('stacks.archived_at', null),
    supabase
      .from('habits')
      .select('id, anchor, tiny_action, full_action, celebration, sort_order')
      .eq('status', 'active')
      .order('sort_order')
      .order('created_at'),
    supabase.from('reps').select('habit_id, rep_date').gte('rep_date', shiftDate(today, -STREAK_WINDOW_DAYS)).lte('rep_date', today),
  ]);

  const stacked = new Set(((stackedRows ?? []) as { habit_id: string }[]).map((r) => r.habit_id));
  const repDays = new Map<string, Set<string>>();
  for (const r of (reps ?? []) as { habit_id: string; rep_date: string }[]) {
    if (!repDays.has(r.habit_id)) repDays.set(r.habit_id, new Set());
    repDays.get(r.habit_id)!.add(r.rep_date);
  }
  const standalone: TodayHabit[] = ((habits ?? []) as Habit[])
    .filter((h) => !stacked.has(h.id))
    .map((h) => {
      const days = repDays.get(h.id) ?? new Set<string>();
      return { ...h, doneToday: days.has(today), streakBefore: streakEndingYesterday(days, today) };
    });

  // A stack is "Now" from its start time on; before that it waits under "Later".
  const nowStacks = stacks.filter((s) => !s.starts_at || s.starts_at <= now);
  const laterStacks = stacks.filter((s) => s.starts_at && s.starts_at > now);
  // Unfinished stacks first, so the one to do next sits on top.
  nowStacks.sort((a, b) => Number(a.doneCount === a.steps.length && a.steps.length > 0) - Number(b.doneCount === b.steps.length && b.steps.length > 0));

  const dateLabel = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'long', month: 'short', day: 'numeric' }).format(new Date());
  const nothingYet = stacks.length === 0 && standalone.length === 0;

  return (
    <main className="content">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <span className="eyebrow">{dateLabel}</span>
          <h1 className="title">{displayName ? `${greeting(now)}, ${displayName}` : 'Today'}</h1>
        </div>
        <VariantToggle value={variant} />
      </header>

      {nothingYet ? (
        <div className="card">
          <p style={{ margin: '0 0 12px' }}>No habits yet. Start with one that takes under 2 minutes.</p>
          <Link href="/habits/new" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>Add your first habit</Link>
        </div>
      ) : (
        <>
          {nowStacks.length > 0 && (
            <section className="today-section">
              <h2 className="section-label">Now</h2>
              {nowStacks.map((s) => <StackCard key={s.id} stack={s} />)}
            </section>
          )}

          {stacks.length === 0 && (
            <Link href="/stacks" className="card" style={{ textDecoration: 'none', color: 'inherit', display: 'flex', alignItems: 'center', gap: 12, minHeight: 56 }}>
              <span style={{ flex: 1, fontSize: 14 }}>
                {variant === 'travel' ? 'No travel stacks yet. Build a hotel version of your routine.' : 'Chain your habits into a stack: each one cues the next.'}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--muted)', fontSize: 20 }}>›</span>
            </Link>
          )}

          {standalone.length > 0 && (
            <section className="today-section">
              <HabitList habits={standalone} title="Today" reorderable />
            </section>
          )}

          {laterStacks.length > 0 && (
            <section className="today-section">
              <h2 className="section-label">Later</h2>
              {laterStacks.map((s) => <StackCard key={s.id} stack={s} later />)}
            </section>
          )}
        </>
      )}

      <div style={{ display: 'flex', gap: 10, marginTop: 'auto' }}>
        <Link href="/habits/new" className="btn btn-outline" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', color: 'inherit' }}>New habit</Link>
        <Link href="/journal" className="btn btn-dark" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>Evening journal</Link>
      </div>
    </main>
  );
}
