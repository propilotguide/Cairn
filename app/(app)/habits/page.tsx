import Link from 'next/link';
import { getSessionContext } from '@/lib/supabase/server';
import { anchorLabel } from '@/lib/anchor';

export const dynamic = 'force-dynamic';

type Row = { id: string; anchor: string; tiny_action: string; status: string };

export default async function HabitsPage() {
  const { supabase } = await getSessionContext();
  const { data } = await supabase
    .from('habits')
    .select('id, anchor, tiny_action, status')
    .neq('status', 'retired')
    .order('sort_order');
  const habits = (data ?? []) as Row[];

  return (
    <main className="content">
      <span className="eyebrow">Your habits</span>
      <h1 className="title">{habits.length} {habits.length === 1 ? 'habit' : 'habits'}</h1>

      {habits.map((h) => (
        <div key={h.id} className="card">
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>{anchorLabel(h.anchor)}</div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{h.tiny_action}</div>
          {h.status === 'paused' && <div className="eyebrow">Paused</div>}
        </div>
      ))}

      {/* TODO v1: edit a habit, pause/retire (actions/habits.ts → setHabitStatus), reorder. */}
      <Link href="/habits/new" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>Add habit</Link>
    </main>
  );
}
