import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSessionContext } from '@/lib/supabase/server';
import { HabitForm } from '@/components/habit-form';
import { pauseHabit, resumeHabit, retireHabit, updateHabit } from '@/actions/habits';
import { anchorLabel } from '@/lib/anchor';

export const dynamic = 'force-dynamic';

type HabitRow = {
  id: string;
  anchor: string;
  tiny_action: string;
  full_action: string | null;
  celebration: string | null;
  est_minutes: number | null;
  setup_notes: string | null;
  status: 'active' | 'paused' | 'retired';
};

export default async function EditHabitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getSessionContext();
  const { data } = await supabase
    .from('habits')
    .select('id, anchor, tiny_action, full_action, celebration, est_minutes, setup_notes, status')
    .eq('id', id)
    .maybeSingle();
  if (!data || data.status === 'retired') notFound();
  const habit = data as HabitRow;

  const { count: reps } = await supabase
    .from('reps')
    .select('id', { count: 'exact', head: true })
    .eq('habit_id', id);

  return (
    <main className="content">
      <Link href="/habits" className="eyebrow" style={{ textDecoration: 'none', minHeight: 44, display: 'flex', alignItems: 'center' }}>‹ Habits</Link>
      <span className="eyebrow">{anchorLabel(habit.anchor)} · {reps ?? 0} reps so far</span>
      <h1 className="title" style={{ fontSize: 26 }}>{habit.tiny_action}</h1>
      {habit.status === 'paused' && <p className="warning" style={{ margin: 0 }}>Paused. It won’t show on Today until you resume it.</p>}

      <HabitForm action={updateHabit.bind(null, habit.id)} initial={habit} submitLabel="Save changes" />

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 15 }}>Take a break from it</h2>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-2)' }}>
          Pausing hides it from Today and the review. Retiring is for habits that are automatic now, or no longer fit. Its reps stay in your history either way.
        </p>
        <div style={{ display: 'flex', gap: 10 }}>
          {habit.status === 'paused' ? (
            <form action={resumeHabit.bind(null, habit.id)} style={{ flex: 1 }}>
              <button className="btn btn-outline" style={{ width: '100%' }}>Resume</button>
            </form>
          ) : (
            <form action={pauseHabit.bind(null, habit.id)} style={{ flex: 1 }}>
              <button className="btn btn-outline" style={{ width: '100%' }}>Pause</button>
            </form>
          )}
          <form action={retireHabit.bind(null, habit.id)} style={{ flex: 1 }}>
            <button className="btn btn-outline" style={{ width: '100%', borderColor: 'var(--ember-dark)', color: 'var(--ember-dark)' }}>Retire</button>
          </form>
        </div>
      </section>
    </main>
  );
}
