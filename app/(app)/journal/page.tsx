import { getSessionContext } from '@/lib/supabase/server';
import { JournalForm } from './journal-form';
import { MissReasons } from '@/components/miss-reasons';
import type { MissReason } from '@/types/app';

export const dynamic = 'force-dynamic';

export default async function JournalPage() {
  const { supabase, today } = await getSessionContext();

  const [{ data: entry }, { data: habits }, { data: reps }, { data: misses }] = await Promise.all([
    supabase.from('journal_entries').select('went_well, slipped, tweak, gratitude').eq('entry_date', today).maybeSingle(),
    supabase.from('habits').select('id, tiny_action').eq('status', 'active').order('sort_order').order('created_at'),
    supabase.from('reps').select('habit_id').eq('rep_date', today),
    supabase.from('misses').select('habit_id, reason').eq('miss_date', today),
  ]);

  const active = (habits ?? []) as { id: string; tiny_action: string }[];
  const done = new Set(((reps ?? []) as { habit_id: string }[]).map((r) => r.habit_id));
  const reasonFor = new Map(((misses ?? []) as { habit_id: string; reason: MissReason }[]).map((m) => [m.habit_id, m.reason]));
  const notLogged = active.filter((h) => !done.has(h.id)).map((h) => ({ ...h, reason: reasonFor.get(h.id) ?? null }));

  return (
    <main className="content">
      <span className="eyebrow">Evening</span>
      <h1 className="title">Three lines, then rest</h1>

      <div className="card" style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--muted)' }}>
        <span><strong style={{ color: 'var(--ink)', fontSize: 18 }}>{done.size}</strong> of {active.length} habits</span>
        <span><strong style={{ color: 'var(--ink)', fontSize: 18 }}>{notLogged.length}</strong> not logged</span>
      </div>

      {notLogged.length > 0 && <MissReasons items={notLogged} />}

      <JournalForm initial={entry ?? {}} />
    </main>
  );
}
