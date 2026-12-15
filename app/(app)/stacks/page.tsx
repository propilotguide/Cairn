import Link from 'next/link';
import { getSessionContext } from '@/lib/supabase/server';
import { formatClock, loadStacks } from '@/lib/stacks';
import { StackForm } from '@/components/stack-form';
import { createStack } from '@/actions/stacks';
import type { StackSummary } from '@/types/app';

export const dynamic = 'force-dynamic';

function StackRow({ s }: { s: StackSummary }) {
  return (
    <Link href={`/stacks/${s.id}`} className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'inherit', minHeight: 64 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 600 }}>{s.name}</div>
        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
          {s.steps.length} {s.steps.length === 1 ? 'link' : 'links'}
          {s.starts_at ? ` · from ${formatClock(s.starts_at)}` : ''}
          {s.steps.length ? ` · ${s.steps.map((st) => st.tiny_action).join(' → ')}` : ''}
        </div>
      </div>
      <span aria-hidden="true" style={{ color: 'var(--muted)', fontSize: 20 }}>›</span>
    </Link>
  );
}

export default async function StacksPage() {
  const { supabase, today, timezone } = await getSessionContext();
  const stacks = await loadStacks(supabase, { today, timezone });
  const home = stacks.filter((s) => s.variant === 'home');
  const travel = stacks.filter((s) => s.variant === 'travel');

  return (
    <main className="content">
      <span className="eyebrow">Each habit cues the next</span>
      <h1 className="title">Stacks</h1>

      {stacks.length === 0 && (
        <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)' }}>
          A stack is a routine: habits in the order you do them, where finishing one is the cue for the next. Start with two or three you already do.
        </p>
      )}

      {home.length > 0 && (
        <section className="today-section">
          <h2 className="section-label">Home</h2>
          {home.map((s) => <StackRow key={s.id} s={s} />)}
        </section>
      )}
      {travel.length > 0 && (
        <section className="today-section">
          <h2 className="section-label">Travel</h2>
          {travel.map((s) => <StackRow key={s.id} s={s} />)}
        </section>
      )}

      <section className="today-section">
        <h2 className="section-label">New stack</h2>
        <StackForm action={createStack} submitLabel="Create stack" />
      </section>
    </main>
  );
}
