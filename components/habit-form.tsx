'use client';

import { useActionState } from 'react';
import type { HabitFormState } from '@/actions/habits';

export type HabitInitial = {
  anchor?: string | null;
  tiny_action?: string | null;
  full_action?: string | null;
  celebration?: string | null;
  est_minutes?: number | null;
  setup_notes?: string | null;
};

type Props = {
  action: (prev: HabitFormState, form: FormData) => Promise<HabitFormState>;
  initial?: HabitInitial;
  submitLabel?: string;
};

// Shared by "New habit" and "Edit habit".
export function HabitForm({ action, initial = {}, submitLabel = 'Add habit' }: Props) {
  const [state, formAction, pending] = useActionState<HabitFormState, FormData>(action, {});

  return (
    <form action={formAction} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <label className="field">
        After I…
        <input name="anchor" required maxLength={120} defaultValue={initial.anchor ?? ''} placeholder="Pour my first coffee" />
      </label>

      <label className="field">
        I will…
        <input name="tiny_action" required maxLength={120} defaultValue={initial.tiny_action ?? ''} placeholder="Text one GM a win" />
      </label>

      <label className="field">
        About how long does that take? (minutes)
        <input name="est_minutes" type="number" min={1} max={240} inputMode="numeric" defaultValue={initial.est_minutes ?? ''} placeholder="1" />
      </label>

      {state.sizeWarning && (
        <div className="warning" role="alert">
          <strong>{state.sizeWarning.message}</strong>
          <ul style={{ margin: '8px 0', paddingLeft: 18 }}>
            {state.sizeWarning.ideas.map((i) => <li key={i}>{i}</li>)}
          </ul>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', minHeight: 44 }}>
            <input type="checkbox" name="confirm_size" /> Keep it this size anyway
          </label>
        </div>
      )}

      <label className="field">
        Full version (optional)
        <input name="full_action" maxLength={120} defaultValue={initial.full_action ?? ''} placeholder="Walk the whole operation" />
      </label>

      <label className="field">
        Then I’ll celebrate by…
        <input name="celebration" maxLength={120} defaultValue={initial.celebration ?? ''} placeholder="Saying “That’s who I am”" />
      </label>

      <label className="field">
        What will make it obvious and easy? (optional)
        <textarea name="setup_notes" rows={2} maxLength={300} defaultValue={initial.setup_notes ?? ''} placeholder="Phone note pinned to the home screen" />
      </label>

      {state.error && <p className="warning" role="alert">{state.error}</p>}

      <button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : submitLabel}</button>
    </form>
  );
}
