'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { logRep, rateRep, undoRep } from '@/actions/reps';
import { reorderHabits } from '@/actions/habits';
import { SortableList } from '@/components/sortable-list';
import type { RepSize, TodayHabit } from '@/types/app';
import { anchorLabel } from '@/lib/anchor';

type ListProps = { habits: TodayHabit[]; title?: string; showStreak?: boolean; reorderable?: boolean };

export function HabitList({ habits, title = 'Habits', showStreak = true, reorderable = false }: ListProps) {
  const [done, setDone] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(habits.map((h) => [h.id, h.doneToday])),
  );
  const [toast, setToast] = useState<string | null>(null);
  const [checkIn, setCheckIn] = useState<TodayHabit | null>(null);
  const [, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Drag order, kept locally so a drop shows at once. Habits added later go last.
  const [orderIds, setOrderIds] = useState<string[]>(() => habits.map((h) => h.id));
  const ordered = [...habits].sort((a, b) => {
    const ia = orderIds.indexOf(a.id);
    const ib = orderIds.indexOf(b.id);
    return (ia < 0 ? Infinity : ia) - (ib < 0 ? Infinity : ib);
  });

  function reorder(next: TodayHabit[]) {
    const prev = orderIds;
    const ids = next.map((h) => h.id);
    setOrderIds(ids);
    startTransition(async () => {
      try {
        await reorderHabits(ids);
      } catch {
        setOrderIds(prev);
        setToast('Couldn’t save the new order. Try again.');
      }
    });
  }

  function toggle(h: TodayHabit) {
    const next = !done[h.id];
    setDone((d) => ({ ...d, [h.id]: next })); // optimistic: the tap feels instant

    if (next) {
      setToast(h.celebration || 'Stone added. That’s who you are.');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), 2600);
    }

    startTransition(async () => {
      try {
        if (next) {
          const res = await logRep(h.id);
          if (res.showCheckIn) setCheckIn(h);
        } else {
          await undoRep(h.id);
        }
      } catch {
        setDone((d) => ({ ...d, [h.id]: !next })); // roll back on failure
        setToast('Couldn’t save that. Try again.');
      }
    });
  }

  const doneCount = habits.filter((h) => done[h.id]).length;

  // Today's rep counts toward the streak; the server window is 60 days.
  const streakLabel = (h: TodayHabit) => {
    const n = h.streakBefore + 1;
    return n > 60 ? '60+' : String(n);
  };

  const renderRow = (h: TodayHabit, handle?: React.ReactNode) => (
        <div key={h.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: handle ? 4 : 12, padding: handle ? '10px 10px 10px 2px' : '10px 10px 10px 16px' }}>
          {handle}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>{anchorLabel(h.anchor)}</div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{h.tiny_action}</div>
          </div>
          <div style={{ position: 'relative', flex: 'none' }}>
            <button
              onClick={() => toggle(h)}
              aria-pressed={!!done[h.id]}
              aria-label={`${done[h.id] ? 'Undo rep' : 'Log rep'}: ${h.tiny_action}`}
              style={{
                width: 48, height: 48, borderRadius: 14, padding: 0, cursor: 'pointer',
                border: done[h.id] ? 'none' : '2px solid var(--field)',
                background: done[h.id] ? 'var(--moss)' : 'var(--card)',
                color: done[h.id] ? '#fff' : 'var(--field)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'background-color 150ms ease',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
            </button>
            {showStreak && done[h.id] && (
              <span
                aria-label={`${streakLabel(h)} day streak`}
                style={{
                  position: 'absolute', top: -7, right: -9, minWidth: 22, height: 20, padding: '0 5px', boxSizing: 'border-box',
                  borderRadius: 10, background: 'var(--ember-dark)', color: '#fff', border: '2px solid var(--card)',
                  fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
                }}
              >
                {streakLabel(h)}
              </span>
            )}
          </div>
        </div>
  );

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 style={{ margin: 0, fontSize: 15 }}>{title}</h2>
        <span className="eyebrow">{doneCount} of {habits.length} done</span>
      </div>

      {reorderable && habits.length > 1 ? (
        <SortableList id={`habits-${title}`} items={ordered} label={(h) => h.tiny_action} onReorder={reorder} renderItem={(h, handle) => renderRow(h, handle)} />
      ) : (
        ordered.map((h) => renderRow(h))
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
      {checkIn && <CheckIn habit={checkIn} onClose={() => setCheckIn(null)} />}
    </section>
  );
}

// Every 5th rep: a quick check-in on size and feeling. Feeds the monthly "Rework" rule.
function CheckIn({ habit, onClose }: { habit: TodayHabit; onClose: () => void }) {
  const [size, setSize] = useState<RepSize>('tiny');
  const [pending, startTransition] = useTransition();

  function rate(felt: number) {
    startTransition(async () => {
      await rateRep(habit.id, size, felt);
      onClose();
    });
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Quick check-in" style={{ position: 'fixed', inset: 0, background: 'rgba(28,31,29,0.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 10 }}>
      <div style={{ width: '100%', maxWidth: 480, background: 'var(--moss)', color: '#fff', borderRadius: '24px 24px 0 0', padding: '24px 20px 32px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--moss-tint)' }}>Quick check-in</span>
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 26 }}>{habit.tiny_action}</h2>

        <div role="group" aria-label="How big was it?" style={{ display: 'flex', background: 'var(--moss-dark)', borderRadius: 14, padding: 4 }}>
          {(['tiny', 'full'] as const).map((s) => (
            <button key={s} onClick={() => setSize(s)} aria-pressed={size === s} style={{ flex: 1, height: 44, borderRadius: 11, border: 'none', cursor: 'pointer', background: size === s ? '#fff' : 'transparent', color: size === s ? 'var(--ink)' : '#fff', fontWeight: 600 }}>
              {s === 'tiny' ? 'Tiny' : 'Full version'}
            </button>
          ))}
        </div>

        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--moss-tint)' }}>How did it feel?</span>
        <div style={{ display: 'flex', gap: 8 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} disabled={pending} onClick={() => rate(n)} style={{ flex: 1, height: 48, borderRadius: 12, border: '1.5px solid #8DB5A0', background: 'transparent', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>{n}</button>
          ))}
        </div>
        <button onClick={onClose} style={{ minHeight: 44, background: 'transparent', border: 'none', color: '#fff', textDecoration: 'underline', cursor: 'pointer' }}>Skip</button>
      </div>
    </div>
  );
}
