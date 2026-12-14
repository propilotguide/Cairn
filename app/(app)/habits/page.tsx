import Link from 'next/link';
import { getSessionContext } from '@/lib/supabase/server';
import { anchorLabel } from '@/lib/anchor';

export const dynamic = 'force-dynamic';

type Row = { id: string; anchor: string; tiny_action: string; status: 'active' | 'paused' };

export default async function HabitsPage() {
  const { supabase } = await getSessionContext();
  const { data } = await supabase
    .from('habits')
    .select('id, anchor, tiny_action, status')
    .neq('status', 'retired')
    .order('status')
    .order('sort_order')
    .order('created_at');
  const habits = (data ?? []) as Row[];
  const active = habits.filter((h) => h.status === 'active').length;

  return (
    <main className="content">
      <span className="eyebrow">Your habits</span>
      <h1 className="title">{active} active</h1>

      {habits.map((h) => (
        <Link
          key={h.id}
          href={`/habits/${h.id}`}
          className="card"
          style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'inherit', minHeight: 64, opacity: h.status === 'paused' ? 0.7 : 1 }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>{anchorLabel(h.anchor)}</div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{h.tiny_action}</div>
            {h.status === 'paused' && <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ember-dark)' }}>Paused</div>}
          </div>
          <span aria-hidden="true" style={{ color: 'var(--muted)', fontSize: 20 }}>›</span>
        </Link>
      ))}

      <Link href="/habits/new" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>Add habit</Link>
    </main>
  );
}
