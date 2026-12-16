'use client';

import { useActionState } from 'react';
import type { StackFormState } from '@/actions/stacks';
import type { Variant } from '@/types/app';

type Props = {
  action: (prev: StackFormState, form: FormData) => Promise<StackFormState>;
  initial?: { name?: string; variant?: Variant; starts_at?: string | null };
  submitLabel: string;
};

// Shared by "New stack" and the stack detail page.
export function StackForm({ action, initial = {}, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState<StackFormState, FormData>(action, {});

  return (
    <form action={formAction} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 16 }}>
      <label className="field">
        Name
        <input name="name" required maxLength={40} defaultValue={initial.name ?? ''} placeholder="Morning" />
      </label>
      <div style={{ display: 'flex', gap: 12 }}>
        <label className="field" style={{ flex: 1 }}>
          Version
          <select name="variant" defaultValue={initial.variant ?? 'home'}>
            <option value="home">Home</option>
            <option value="travel">Travel</option>
          </select>
        </label>
        <label className="field" style={{ flex: 1 }}>
          Shows from
          <input type="time" name="starts_at" defaultValue={initial.starts_at ?? ''} />
        </label>
      </div>
      <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>
        Leave the time empty to show the stack all day. With a time, it waits under “Later” until then.
      </p>
      {state.error && <p className="warning" role="alert" style={{ margin: 0 }}>{state.error}</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : submitLabel}</button>
    </form>
  );
}
