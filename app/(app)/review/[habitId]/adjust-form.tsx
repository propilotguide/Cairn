'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { applyReviewChange, type ReviewChangeState } from '@/actions/review';
import type { Suggestion } from '@/types/app';

type Habit = { id: string; anchor: string; tiny_action: string; full_action: string | null; celebration: string | null };

const PROMPTS: Record<Suggestion, { fields: { name: keyof Habit; label: string; hint?: string }[]; submit: string } | null> = {
  shrink: {
    fields: [
      { name: 'tiny_action', label: 'Smaller version', hint: 'Cut it to the first step, or one rep.' },
      { name: 'anchor', label: 'After I… (try a steadier anchor)' },
    ],
    submit: 'Shrink it',
  },
  grow: {
    fields: [
      { name: 'tiny_action', label: 'New daily minimum', hint: 'Raise it a little, not a lot.' },
      { name: 'full_action', label: 'Full version (stretch)' },
    ],
    submit: 'Raise the bar',
  },
  rework: {
    fields: [
      { name: 'celebration', label: 'A better reward', hint: 'Something that feels good right after.' },
      { name: 'anchor', label: 'After I… (or a better moment)' },
    ],
    submit: 'Save changes',
  },
  keep: null,
  too_early: null,
};

export function AdjustForm({ habit, suggestion }: { habit: Habit; suggestion: Suggestion }) {
  const prompt = PROMPTS[suggestion];
  const [state, formAction, pending] = useActionState<ReviewChangeState, FormData>(
    applyReviewChange.bind(null, habit.id, suggestion),
    {},
  );

  if (!prompt) {
    return (
      <Link href="/review" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
        Leave it as is
      </Link>
    );
  }

  return (
    <form action={formAction} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {prompt.fields.map((f) => (
        <label key={f.name} className="field">
          {f.label}
          <input
            name={f.name}
            maxLength={120}
            required={f.name === 'tiny_action' || f.name === 'anchor'}
            defaultValue={(habit[f.name] as string | null) ?? ''}
          />
          {f.hint && <span style={{ fontWeight: 400, color: 'var(--muted)' }}>{f.hint}</span>}
        </label>
      ))}

      {state.error && <p className="warning" role="alert">{state.error}</p>}

      <button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : prompt.submit}</button>
      <Link href="/review" className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', color: 'var(--ink)' }}>
        Not now
      </Link>
    </form>
  );
}
