import Link from 'next/link';
import { getSessionContext } from '@/lib/supabase/server';
import { HabitsSortable, type HabitRow } from '@/components/habits-sortable';

export const dynamic = 'force-dynamic';

export default async function HabitsPage() {
  const { supabase } = await getSessionContext();
  const { data } = await supabase
    .from('habits')
    .select('id, anchor, tiny_action, status')
    .neq('status', 'retired')
    .order('status')
    .order('sort_order')
    .order('created_at');
  const habits = (data ?? []) as HabitRow[];
  const activeHabits = habits.filter((h) => h.status === 'active');
  const paused = habits.filter((h) => h.status === 'paused');
  const active = activeHabits.length;

  return (
    <main className="content">
      <span className="eyebrow">Your habits</span>
      <h1 className="title">{active} active</h1>

      {habits.length > 1 && <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>Drag the handle to change the order. Today uses the same order.</p>}
      <HabitsSortable key={activeHabits.map((h) => h.id).join()} id="habits-active" habits={activeHabits} />
      {paused.length > 0 && (
        <>
          <h2 className="section-label" style={{ marginTop: 8 }}>Paused</h2>
          <HabitsSortable key={paused.map((h) => h.id).join()} id="habits-paused" habits={paused} />
        </>
      )}

      <Link href="/habits/new" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>Add habit</Link>
    </main>
  );
}
