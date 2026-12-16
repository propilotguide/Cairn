import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSessionContext } from '@/lib/supabase/server';
import { canAddLink, loadStacks, SETTLED_HITS, weakestLink } from '@/lib/stacks';
import { anchorLabel } from '@/lib/anchor';
import { StackForm } from '@/components/stack-form';
import { addLink, archiveStack, moveLink, removeLink, updateStack } from '@/actions/stacks';

export const dynamic = 'force-dynamic';

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default async function StackDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, today, timezone } = await getSessionContext();
  const [stack] = await loadStacks(supabase, { today, timezone, stackId: id });
  if (!stack) notFound();

  const { data: habitData } = await supabase
    .from('habits')
    .select('id, tiny_action, anchor')
    .eq('status', 'active')
    .order('sort_order')
    .order('created_at');
  const inStack = new Set(stack.steps.map((st) => st.habitId));
  const candidates = ((habitData ?? []) as { id: string; tiny_action: string; anchor: string }[]).filter((h) => !inStack.has(h.id));

  const weak = weakestLink(stack.steps);
  const ready = canAddLink(stack.steps);
  const last = stack.steps.length - 1;

  return (
    <main className="content">
      <Link href="/stacks" className="eyebrow" style={{ textDecoration: 'none', minHeight: 44, display: 'flex', alignItems: 'center' }}>‹ Stacks</Link>
      <span className="eyebrow">{stack.variant === 'travel' ? 'Travel' : 'Home'} · {stack.steps.length} {stack.steps.length === 1 ? 'link' : 'links'}{stack.minutes ? ` · about ${stack.minutes} min` : ''}</span>
      <h1 className="title">{stack.name}</h1>

      {stack.steps.length > 0 && (
        <Link href={`/stacks/${stack.id}/run`} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
          {stack.doneCount === stack.steps.length ? 'See today’s summary' : stack.doneCount ? 'Resume stack' : 'Run stack'}
        </Link>
      )}

      <section className="today-section">
        <h2 className="section-label">Links, in order</h2>
        {stack.steps.length === 0 && <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)' }}>Add the first habit below. Its “After I…” cue starts the stack.</p>}
        {stack.steps.map((st, i) => (
          <div key={st.itemId} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span className="link-number">{i + 1}</span>
              <Link href={`/habits/${st.habitId}`} style={{ flex: 1, minWidth: 0, textDecoration: 'none', color: 'inherit' }}>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>{anchorLabel(st.anchor)}</div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{cap(st.tiny_action)}</div>
              </Link>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div className="history-dots" role="img" aria-label={`${st.hits} of ${st.eligible} days in the last 14`}>
                {st.history.map((m, d) => <span key={d} data-mark={m} />)}
              </div>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>{st.hits}/{st.eligible}</span>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 2 }}>
                <form action={moveLink.bind(null, stack.id, st.itemId, -1)}>
                  <button className="icon-btn" disabled={i === 0} aria-label={`Move ${st.tiny_action} up`}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
                  </button>
                </form>
                <form action={moveLink.bind(null, stack.id, st.itemId, 1)}>
                  <button className="icon-btn" disabled={i === last} aria-label={`Move ${st.tiny_action} down`}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                  </button>
                </form>
                <form action={removeLink.bind(null, stack.id, st.itemId)}>
                  <button className="icon-btn" aria-label={`Remove ${st.tiny_action} from this stack`}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </form>
              </div>
            </div>
          </div>
        ))}
        {stack.steps.length > 0 && (
          <div className="history-legend" aria-hidden="true">
            <span><i data-mark="full" />Full</span>
            <span><i data-mark="tiny" />Tiny</span>
            <span><i data-mark="miss" />Missed</span>
          </div>
        )}
      </section>

      {weak && (
        <section className="warning" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <strong style={{ color: 'var(--ink)' }}>Weakest link: {anchorLabel(weak.step.anchor)} → {weak.step.tiny_action}</strong>
          <span>{weak.misses} misses in 14 days. A firmer cue (a clear finished action) or a smaller tiny version usually fixes it.</span>
        </section>
      )}

      <section className="today-section">
        <h2 className="section-label">Add a link</h2>
        {!ready && (
          <p className="warning" style={{ margin: 0 }}>
            Every link should hit {SETTLED_HITS} of the last 14 days before you add another. Adding too soon is the usual way a stack falls apart. You can still add one.
          </p>
        )}
        {candidates.length ? (
          <form action={addLink.bind(null, stack.id)} className="card" style={{ display: 'flex', gap: 10, alignItems: 'flex-end', padding: 12 }}>
            <label className="field" style={{ flex: 1, minWidth: 0 }}>
              Habit
              <select name="habit_id" required defaultValue="">
                <option value="" disabled>Choose a habit</option>
                {candidates.map((h) => (
                  <option key={h.id} value={h.id}>{cap(h.tiny_action)}</option>
                ))}
              </select>
            </label>
            <button className="btn btn-primary" style={{ padding: '0 18px' }}>Add</button>
          </form>
        ) : (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)' }}>Every active habit is already in this stack.</p>
        )}
        <Link href="/habits/new" style={{ fontSize: 14, fontWeight: 600, minHeight: 44, display: 'flex', alignItems: 'center' }}>Create a new habit</Link>
      </section>

      <section className="today-section">
        <h2 className="section-label">Settings</h2>
        <StackForm action={updateStack.bind(null, stack.id)} initial={{ name: stack.name, variant: stack.variant, starts_at: stack.starts_at }} submitLabel="Save" />
        <form action={archiveStack.bind(null, stack.id)}>
          <button className="btn btn-outline" style={{ width: '100%' }}>Remove stack</button>
        </form>
        <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>Removing the stack keeps its habits and all their reps. They go back to the Today list.</p>
      </section>
    </main>
  );
}
