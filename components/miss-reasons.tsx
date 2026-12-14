'use client';

import { useState, useTransition } from 'react';
import { clearMiss, logMiss } from '@/actions/reps';
import type { MissReason } from '@/types/app';

const REASONS: { value: MissReason; label: string }[] = [
  { value: 'too_big', label: 'Too big' },
  { value: 'wrong_anchor', label: 'Wrong anchor' },
  { value: 'no_time', label: 'No time' },
  { value: 'didnt_want_to', label: 'Didn’t want to' },
];

type Item = { id: string; tiny_action: string; reason: MissReason | null };

// One tap per unlogged habit. A miss is data for the monthly review, not a verdict.
export function MissReasons({ items }: { items: Item[] }) {
  const [picked, setPicked] = useState<Record<string, MissReason | null>>(() =>
    Object.fromEntries(items.map((i) => [i.id, i.reason])),
  );
  const [, startTransition] = useTransition();

  function pick(habitId: string, reason: MissReason) {
    const next = picked[habitId] === reason ? null : reason; // tap again to clear
    const before = picked[habitId];
    setPicked((p) => ({ ...p, [habitId]: next }));
    startTransition(async () => {
      try {
        if (next) await logMiss(habitId, next);
        else await clearMiss(habitId);
      } catch {
        setPicked((p) => ({ ...p, [habitId]: before }));
      }
    });
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ margin: 0, fontSize: 15 }}>Not logged today</h2>
      {items.map((i) => (
        <div key={i.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontWeight: 600 }}>{i.tiny_action}</span>
          <div role="group" aria-label={`Why did ${i.tiny_action} slip?`} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {REASONS.map((r) => {
              const on = picked[i.id] === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(i.id, r.value)}
                  style={{
                    minHeight: 40, padding: '0 12px', borderRadius: 20, cursor: 'pointer', fontSize: 13,
                    border: on ? 'none' : '1.5px solid var(--field)',
                    background: on ? 'var(--ink)' : 'var(--card)',
                    color: on ? '#fff' : 'var(--ink)',
                  }}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
