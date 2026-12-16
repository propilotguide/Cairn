'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { logRep, undoRep } from '@/actions/reps';
import { anchorLabel } from '@/lib/anchor';
import { canAddLink, SETTLED_HITS, weakestLink } from '@/lib/stacks';
import type { DayMark, RepSize, StackStep, StackSummary } from '@/types/app';

type Phase = 'step' | 'celebrate' | 'complete';

function cap(s: string) {
  const t = s.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// A cairn with one stone per link; finished links are solid.
export function CairnStones({ total, done, light = false, size = 120 }: { total: number; done: number; light?: boolean; size?: number }) {
  const n = Math.max(total, 1);
  const stoneH = 84 / n;
  const solid = light ? '#ffffff' : 'var(--moss)';
  const empty = light ? 'rgba(255,255,255,0.28)' : 'var(--moss-tint)';
  return (
    <svg width={size} height={(size * 104) / 120} viewBox="0 0 120 104" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const rx = 46 - (i * 32) / Math.max(n - 1, 1);
        const cy = 92 - i * stoneH - stoneH / 2 + 6;
        const ry = Math.min(13, stoneH / 2 + 1);
        return <ellipse key={i} cx="60" cy={cy} rx={rx} ry={ry} fill={i < done ? solid : empty} />;
      })}
    </svg>
  );
}

function Segments({ steps, sizes, current }: { steps: StackStep[]; sizes: Record<string, RepSize | null>; current: number }) {
  const done = steps.filter((st) => sizes[st.habitId]).length;
  return (
    <div className="stack-progress run-progress" aria-label={`${done} of ${steps.length} done`}>
      {steps.map((st, i) => (
        <span key={st.itemId} data-done={!!sizes[st.habitId]} data-current={i === current || undefined} />
      ))}
    </div>
  );
}

export function RunStack({ stack }: { stack: StackSummary }) {
  const steps = stack.steps;
  const [sizes, setSizes] = useState<Record<string, RepSize | null>>(() =>
    Object.fromEntries(steps.map((st) => [st.habitId, st.todaySize])),
  );
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const firstOpen = (sz: Record<string, RepSize | null>, sk: Set<string>) =>
    steps.findIndex((st) => !sz[st.habitId] && !sk.has(st.habitId));

  const initial = firstOpen(sizes, skipped);
  const [phase, setPhase] = useState<Phase>(initial === -1 ? 'complete' : 'step');
  const [index, setIndex] = useState(initial === -1 ? 0 : initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);

  // Move focus to each new screen's heading so screen readers announce it.
  useEffect(() => {
    heading.current?.focus();
  }, [phase, index]);

  const step = steps[index];
  const doneCount = steps.filter((st) => sizes[st.habitId]).length;

  function advance(sz = sizes, sk = skipped) {
    const next = firstOpen(sz, sk);
    if (next === -1) setPhase('complete');
    else {
      setIndex(next);
      setPhase('step');
    }
  }

  function markDone(size: RepSize) {
    const id = step.habitId;
    setError(null);
    setSizes((s) => ({ ...s, [id]: size }));
    setPhase('celebrate');
    startTransition(async () => {
      try {
        await logRep(id, size);
      } catch {
        setSizes((s) => ({ ...s, [id]: null }));
        setPhase('step');
        setError('Couldn’t save that. Try again.');
      }
    });
  }

  function undo() {
    const id = step.habitId;
    setSizes((s) => ({ ...s, [id]: null }));
    setPhase('step');
    startTransition(async () => {
      try {
        await undoRep(id);
      } catch {
        setError('Couldn’t undo that. It’s still logged.');
      }
    });
  }

  function skip() {
    const sk = new Set(skipped).add(step.habitId);
    setSkipped(sk);
    advance(sizes, sk);
  }

  if (phase === 'complete') return <Complete stack={stack} sizes={sizes} heading={heading} />;

  if (phase === 'celebrate') {
    const nextIdx = firstOpen(sizes, skipped);
    const next = nextIdx === -1 ? null : steps[nextIdx];
    const size = sizes[step.habitId];
    return (
      <main className="run run-celebrate">
        <header className="run-header">
          <span style={{ width: 44 }} />
          <div className="run-title">
            <div className="run-title-name">{stack.name}</div>
            <div className="run-title-sub">{doneCount} of {steps.length} done</div>
          </div>
          <span style={{ width: 44 }} />
        </header>
        <Segments steps={steps} sizes={sizes} current={-1} />

        <div className="run-celebrate-body">
          <CairnStones total={steps.length} done={doneCount} light />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h1 ref={heading} tabIndex={-1} className="run-h1">Stone added</h1>
            <p style={{ margin: 0, fontSize: 15, color: 'var(--moss-tint)' }}>
              {cap(step.tiny_action)} · {size === 'full' ? 'full version' : 'tiny version'}
            </p>
          </div>
          <div className="run-celebration">
            <span className="run-eyebrow" style={{ color: 'var(--moss-tint)' }}>Now celebrate</span>
            <div className="run-celebration-text">{step.celebration ? cap(step.celebration) : 'Take a breath. That one counts.'}</div>
          </div>
        </div>

        <div className="run-actions">
          <div style={{ fontSize: 14, color: 'var(--moss-tint)', padding: '0 4px 4px' }}>
            {next ? <>After this: <strong style={{ color: '#fff' }}>{cap(next.tiny_action)}</strong></> : 'That’s the last link.'}
          </div>
          <button type="button" className="btn run-btn-light" onClick={() => advance()}>
            {next ? 'Celebrated, next step' : 'Finish stack'}
          </button>
          <button type="button" className="run-text-btn" style={{ color: 'var(--moss-tint)' }} onClick={undo} disabled={pending}>
            Undo, I didn’t do it
          </button>
        </div>
      </main>
    );
  }

  const nextIdx = steps.findIndex((st, i) => i > index && !sizes[st.habitId] && !skipped.has(st.habitId));
  const upNext = nextIdx === -1 ? null : steps[nextIdx];
  const prevDone = index > 0 && !!sizes[steps[index - 1].habitId];

  return (
    <main className="run">
      <header className="run-header">
        <Link href="/today" aria-label="Close stack" className="run-icon-btn">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </Link>
        <div className="run-title">
          <div className="run-title-name">{stack.name}</div>
          <div className="run-title-sub">Step {index + 1} of {steps.length}</div>
        </div>
        <span className="run-chip">{stack.variant === 'travel' ? 'Travel' : 'Home'}</span>
      </header>
      <Segments steps={steps} sizes={sizes} current={index} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        <span className="run-eyebrow">Cue</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="run-cue-dot" data-done={prevDone || undefined} aria-hidden="true">
            {prevDone && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
            )}
          </span>
          <span style={{ fontSize: 17, fontWeight: 500 }}>{anchorLabel(step.anchor)}</span>
        </div>
      </div>

      <div className="run-connector" aria-hidden="true" />

      <section className="run-step-card">
        <span className="run-eyebrow" style={{ color: 'var(--moss)' }}>I will…</span>
        <h1 ref={heading} tabIndex={-1} className="run-h1" style={{ fontSize: 30 }}>{cap(step.tiny_action)}</h1>
        {step.est_minutes && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--muted)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            About {step.est_minutes} min
          </div>
        )}
        {step.full_action && (
          <dl className="run-versions">
            <dt>Tiny</dt>
            <dd>{cap(step.tiny_action)}</dd>
            <dt>Full</dt>
            <dd>{cap(step.full_action)}</dd>
          </dl>
        )}
      </section>

      {upNext && (
        <div className="run-upnext">
          <span className="run-eyebrow">Up next</span>
          <span style={{ fontSize: 15, fontWeight: 500, minWidth: 0 }}>{cap(upNext.tiny_action)}</span>
        </div>
      )}

      {error && <p className="warning" role="alert" style={{ margin: '12px 0 0' }}>{error}</p>}

      <div className="run-actions">
        {step.full_action ? (
          <>
            <button type="button" className="btn btn-primary" onClick={() => markDone('full')}>Did the full version</button>
            <button type="button" className="btn run-btn-outline" onClick={() => markDone('tiny')}>Did the tiny version</button>
          </>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => markDone('tiny')}>Done</button>
        )}
        <button type="button" className="run-text-btn" onClick={skip}>Skip today</button>
      </div>
    </main>
  );
}

function markFor(size: RepSize | null): DayMark {
  return size ?? 'miss';
}

function Complete({
  stack,
  sizes,
  heading,
}: {
  stack: StackSummary;
  sizes: Record<string, RepSize | null>;
  heading: React.RefObject<HTMLHeadingElement | null>;
}) {
  // Swap today's column for what happened in this run.
  const steps: StackStep[] = stack.steps.map((st) => {
    const history = [...st.history.slice(0, -1), markFor(sizes[st.habitId])];
    const past = st.history.slice(0, -1);
    const pastHits = past.filter((m) => m === 'full' || m === 'tiny').length;
    const pastEligible = past.filter((m) => m !== 'none').length;
    const doneToday = !!sizes[st.habitId];
    return { ...st, todaySize: sizes[st.habitId], history, hits: pastHits + (doneToday ? 1 : 0), eligible: pastEligible + (doneToday ? 1 : 0) };
  });
  const done = steps.filter((st) => st.todaySize).length;
  const all = done === steps.length;
  const fullCount = steps.filter((st) => st.todaySize === 'full').length;
  const streak = stack.streakBefore + (all ? 1 : 0);
  const weak = weakestLink(steps);
  const ready = canAddLink(steps);

  return (
    <main className="run">
      <header style={{ display: 'flex', alignItems: 'center', gap: 16, paddingTop: 8 }}>
        <CairnStones total={steps.length} done={done} size={64} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h1 ref={heading} tabIndex={-1} className="run-h1" style={{ fontSize: 26 }}>{all ? 'Stack complete' : 'Stack paused'}</h1>
          <span className="eyebrow">{stack.name} · {stack.variant === 'travel' ? 'Travel' : 'Home'}{all && stack.finishedAt ? ` · ${stack.finishedAt}` : ''}</span>
        </div>
      </header>

      <div className="run-stats">
        <div><strong>{done}/{steps.length}</strong><span>links done</span></div>
        <div><strong>{fullCount}</strong><span>full versions</span></div>
        <div><strong>{streak}</strong><span>{streak === 1 ? 'day streak' : 'day streak'}</span></div>
      </div>

      {!all && (
        <p className="warning" style={{ margin: 0 }}>
          Not done yet: {steps.filter((st) => !st.todaySize).map((st) => cap(st.tiny_action)).join(', ')}. Pick up from Today when you do them.
        </p>
      )}

      <section className="card history">
        <h2 className="run-eyebrow" style={{ margin: '4px 0 2px' }}>Each link · last 14 days</h2>
        {steps.map((st) => (
          <div key={st.itemId} className="history-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 15, fontWeight: 500, minWidth: 0, flex: 1 }}>{cap(st.tiny_action)}</span>
              {st.todaySize && <span className="history-tag" data-size={st.todaySize}>{st.todaySize === 'full' ? 'Full' : 'Tiny'}</span>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div className="history-dots" role="img" aria-label={`${st.hits} of ${st.eligible} days`}>
                {st.history.map((m, i) => <span key={i} data-mark={m} />)}
              </div>
              <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--muted)' }}>{st.hits}/{st.eligible}</span>
            </div>
          </div>
        ))}
        <div className="history-legend" aria-hidden="true">
          <span><i data-mark="full" />Full</span>
          <span><i data-mark="tiny" />Tiny</span>
          <span><i data-mark="miss" />Missed</span>
        </div>
      </section>

      {weak && (
        <section className="warning" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Weakest link</span>
          <strong style={{ color: 'var(--ink)' }}>{anchorLabel(weak.step.anchor)} → {weak.step.tiny_action}</strong>
          <span>
            {weak.misses} misses in 14 days at this handoff. Try a firmer cue, or shrink the tiny version.{' '}
            <Link href={`/habits/${weak.step.habitId}`} style={{ color: 'var(--ember-dark)', fontWeight: 600 }}>Edit habit</Link>
          </span>
        </section>
      )}

      <div className="run-actions">
        <Link href="/today" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>Done</Link>
        <p style={{ margin: 0, textAlign: 'center', fontSize: 13, color: 'var(--muted)' }}>
          {ready ? (
            <>Every link has settled. <Link href={`/stacks/${stack.id}`}>Add the next link</Link></>
          ) : (
            `Add a new link once every link hits ${SETTLED_HITS} of 14 days`
          )}
        </p>
      </div>
    </main>
  );
}
