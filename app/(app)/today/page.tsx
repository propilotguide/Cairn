import Link from 'next/link';
import { getSessionContext } from '@/lib/supabase/server';
import { HabitList } from '@/components/habit-list';
import type { Habit, TodayHabit } from '@/types/app';

export const dynamic = 'force-dynamic';

export default async function TodayPage() {
  const { supabase, user, today, timezone, displayName } = await getSessionContext();

  const [{ data: habits }, { data: reps }] = await Promise.all([
    supabase
      .from('habits')
      .select('id, anchor, tiny_action, full_action, celebration, sort_order')
      .eq('status', 'active')
      .order('sort_order')
      .order('created_at'),
    supabase.from('reps').select('habit_id').eq('rep_date', today),
  ]);

  const doneIds = new Set((reps ?? []).map((r: { habit_id: string }) => r.habit_id));
  const todayHabits: TodayHabit[] = ((habits ?? []) as Habit[]).map((h) => ({ ...h, doneToday: doneIds.has(h.id) }));

  const { count: monthReps } = await supabase
    .from('reps')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('rep_date', `${today.slice(0, 7)}-01`);

  const dateLabel = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

  return (
    <main className="content">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <span className="eyebrow">{dateLabel}</span>
          <h1 className="title">{displayName ? `Morning, ${displayName}` : 'Today'}</h1>
        </div>
        <Link href="/habits/new" aria-label="New habit" style={{ width: 44, height: 44, borderRadius: 22, background: 'var(--ink)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </Link>
      </header>

      {/* Identity card: v1 shows the month's votes. In v2 it shows the identity statement too. */}
      <section style={{ background: 'var(--moss)', color: '#fff', borderRadius: 20, padding: '16px 18px' }}>
        <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--moss-tint)' }}>This month</span>
        <p style={{ margin: '6px 0 0', fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700 }}>{monthReps ?? 0} stones added</p>
      </section>

      {todayHabits.length === 0 ? (
        <div className="card">
          <p style={{ margin: '0 0 12px' }}>No habits yet. Start with one that takes under 2 minutes.</p>
          <Link href="/habits/new" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>Add your first habit</Link>
        </div>
      ) : (
        <HabitList habits={todayHabits} />
      )}

      <Link href="/journal" className="btn btn-dark" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', marginTop: 'auto' }}>Evening journal</Link>
    </main>
  );
}
