'use client';

import Link from 'next/link';
import { useState } from 'react';
import { HabitList } from '@/components/habit-list';
import { formatClock } from '@/lib/stacks';
import type { StackSummary, TodayHabit } from '@/types/app';

function Progress({ total, done, light }: { total: number; done: number; light?: boolean }) {
  return (
    <div className="stack-progress" aria-label={`${done} of ${total} done`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} data-done={i < done} data-light={light ? '' : undefined} />
      ))}
    </div>
  );
}

function Chevron() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function meta(s: StackSummary) {
  const parts = [`${s.steps.length} ${s.steps.length === 1 ? 'link' : 'links'}`];
  if (s.minutes) parts.push(`about ${s.minutes} min`);
  const streak = s.streakBefore + (s.doneCount === s.steps.length && s.steps.length ? 1 : 0);
  if (streak > 1) parts.push(`${streak}-day streak`);
  return parts.join(' · ');
}

// A stack on Today: one card for the whole routine, with Start/Resume into the
// run-stack flow and a quick-log list for days you did it without the app.
export function StackCard({ stack, later = false }: { stack: StackSummary; later?: boolean }) {
  const [open, setOpen] = useState(false);
  const total = stack.steps.length;

  if (later) {
    return (
      <Link href={`/stacks/${stack.id}`} className="stack-later">
        <div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{stack.name}</div>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>
            {total} {total === 1 ? 'link' : 'links'}
            {stack.starts_at ? ` · opens at ${formatClock(stack.starts_at)}` : ''}
          </div>
        </div>
        <span style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--muted)' }}>Not yet</span>
      </Link>
    );
  }

  if (total === 0) {
    return (
      <div className="stack-card">
        <div className="stack-card-head">
          <div className="stack-card-name">{stack.name}</div>
        </div>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--moss-tint)' }}>No links yet. Add the habits in the order you do them.</p>
        <Link href={`/stacks/${stack.id}`} className="stack-card-primary">Add habits</Link>
      </div>
    );
  }

  const complete = stack.doneCount === total;
  const quickHabits: TodayHabit[] = stack.steps.map((st) => ({
    id: st.habitId,
    anchor: st.anchor,
    tiny_action: st.tiny_action,
    full_action: st.full_action,
    celebration: st.celebration,
    sort_order: st.position,
    doneToday: !!st.todaySize,
    streakBefore: 0,
  }));

  return (
    <div className="stack-card" data-complete={complete || undefined}>
      <div className="stack-card-head">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <div className="stack-card-name">{stack.name}</div>
          <div style={{ fontSize: 13, color: 'var(--moss-tint)' }}>{meta(stack)}</div>
        </div>
        <Link href={`/stacks/${stack.id}`} aria-label={`${stack.name} details`} className="stack-card-icon">
          <Chevron />
        </Link>
      </div>

      <Progress total={total} done={stack.doneCount} light />

      {complete ? (
        <div style={{ fontSize: 14, color: 'var(--moss-tint)' }}>
          Done{stack.finishedAt ? ` · ${stack.finishedAt}` : ''} · {total}/{total}
        </div>
      ) : (
        stack.nextStep && (
          <div style={{ fontSize: 14, color: 'var(--moss-tint)' }}>
            Next: <strong style={{ color: '#fff' }}>{stack.nextStep.tiny_action}</strong>
            {stack.nextStep.est_minutes ? ` · ${stack.nextStep.est_minutes} min` : ''}
          </div>
        )
      )}

      <div style={{ display: 'flex', gap: 10 }}>
        <Link href={`/stacks/${stack.id}/run`} className="stack-card-primary" style={{ flex: 1 }}>
          {complete ? 'See summary' : stack.doneCount ? `Resume · step ${stack.doneCount + 1} of ${total}` : 'Start'}
        </Link>
        <button
          type="button"
          className="stack-card-icon-btn"
          aria-label={open ? 'Hide quick log' : 'Quick log steps'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18h2" />
          </svg>
        </button>
      </div>

      {open && (
        <div className="stack-quicklog">
          <HabitList habits={quickHabits} title="Quick log" showStreak={false} />
        </div>
      )}
    </div>
  );
}
