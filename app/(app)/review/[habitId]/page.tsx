import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSessionContext } from '@/lib/supabase/server';
import { getMonthReview } from '@/actions/review';
import { monthStart } from '@/lib/dates';
import { SUGGESTION_UI } from '@/lib/review-copy';
import { anchorLabel } from '@/lib/anchor';
import { AdjustForm } from './adjust-form';
import type { MissReason } from '@/types/app';

export const dynamic = 'force-dynamic';

const REASON_LABEL: Record<MissReason, string> = {
  too_big: 'Too big',
  wrong_anchor: 'Wrong anchor',
  no_time: 'No time',
  didnt_want_to: 'Didn’t want to',
  other: 'Other',
};

type HabitRow = { id: string; anchor: string; tiny_action: string; full_action: string | null; celebration: string | null };

export default async function AdjustHabitPage({ params }: { params: Promise<{ habitId: string }> }) {
  const { habitId } = await params;
  const { supabase, today } = await getSessionContext();

  const [rows, { data: habitData }, { data: missData }] = await Promise.all([
    getMonthReview(),
    supabase.from('habits').select('id, anchor, tiny_action, full_action, celebration').eq('id', habitId).maybeSingle(),
    supabase.from('misses').select('reason').eq('habit_id', habitId).gte('miss_date', monthStart(today)),
  ]);

  const row = rows.find((r) => r.habit_id === habitId);
  if (!row || !habitData) notFound();
  const habit = habitData as HabitRow;
  const ui = SUGGESTION_UI[row.suggestion];

  // Most common miss reason this month: the best clue for how to shrink or move it.
  const tally = new Map<MissReason, number>();
  for (const m of (missData ?? []) as { reason: MissReason }[]) tally.set(m.reason, (tally.get(m.reason) ?? 0) + 1);
  const topReasons = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);

  return (
    <main className="content">
      <Link href="/review" className="eyebrow" style={{ textDecoration: 'none', minHeight: 44, display: 'flex', alignItems: 'center' }}>‹ Review</Link>
      <span className="eyebrow">{anchorLabel(habit.anchor)}</span>
      <h1 className="title" style={{ fontSize: 26 }}>{habit.tiny_action}</h1>

      <div className="card" style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--muted)' }}>
        <span><strong style={{ color: 'var(--ink)', fontSize: 18 }}>{row.pct ?? 0}%</strong> of days</span>
        {row.avg_felt !== null && <span><strong style={{ color: 'var(--ink)', fontSize: 18 }}>{row.avg_felt}</strong> / 5 feel</span>}
        <span><strong style={{ color: 'var(--ink)', fontSize: 18 }}>{row.rep_count}</strong> reps</span>
      </div>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>{ui.label}</h2>
        <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 14 }}>{ui.hint}</p>
        {topReasons.length > 0 && (
          <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 14 }}>
            Most common reason it slipped: {topReasons.map(([r, n]) => `${REASON_LABEL[r]} (${n})`).join(', ')}.
          </p>
        )}
      </section>

      <AdjustForm habit={habit} suggestion={row.suggestion} />
    </main>
  );
}
