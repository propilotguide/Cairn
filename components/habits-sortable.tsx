'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { reorderHabits } from '@/actions/habits';
import { SortableList } from '@/components/sortable-list';
import { anchorLabel } from '@/lib/anchor';

export type HabitRow = { id: string; anchor: string; tiny_action: string; status: 'active' | 'paused' };

// The Habits tab list: drag a row's handle to change the order everywhere.
export function HabitsSortable({ id, habits }: { id: string; habits: HabitRow[] }) {
  const [items, setItems] = useState(habits);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function reorder(next: HabitRow[]) {
    const prev = items;
    setItems(next);
    setError(null);
    startTransition(async () => {
      try {
        await reorderHabits(next.map((h) => h.id));
      } catch {
        setItems(prev);
        setError('Couldn’t save the new order. Try again.');
      }
    });
  }

  const row = (h: HabitRow, handle?: React.ReactNode) => (
    <div key={h.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 4, padding: handle ? '6px 12px 6px 2px' : '6px 12px 6px 16px', opacity: h.status === 'paused' ? 0.7 : 1 }}>
      {handle}
      <Link href={`/habits/${h.id}`} style={{ flex: 1, minWidth: 0, minHeight: 52, display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'inherit' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>{anchorLabel(h.anchor)}</div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{h.tiny_action}</div>
          {h.status === 'paused' && <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ember-dark)' }}>Paused</div>}
        </div>
        <span aria-hidden="true" style={{ color: 'var(--muted)', fontSize: 20 }}>›</span>
      </Link>
    </div>
  );

  return (
    <>
      {items.length > 1 ? (
        <SortableList id={id} items={items} label={(h) => h.tiny_action} onReorder={reorder} renderItem={row} />
      ) : (
        items.map((h) => row(h))
      )}
      {error && <p className="warning" role="alert" style={{ margin: 0 }}>{error}</p>}
    </>
  );
}
