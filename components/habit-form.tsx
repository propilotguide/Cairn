'use client';

import { useActionState, useState } from 'react';
import type { HabitFormState } from '@/actions/habits';
import { checkSize } from '@/lib/size-check';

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

  // React 19 resets the form after every action, even one that only returns a
  // warning. If the server sent the form back, use what was submitted as the
  // defaults so nothing is lost.
  const v = state.values;
  const d = (key: keyof NonNullable<HabitFormState['values']>, fallback: string | number | null | undefined) =>
    v ? v[key] : (fallback ?? '');

  // Minutes is controlled so the size check runs as you type, before submit.
  const [minutes, setMinutes] = useState<string>(String(d('est_minutes', initial.est_minutes)));
  const [keepSize, setKeepSize] = useState(false);
  const size = checkSize(Number(minutes) || null);

  return (
    <form action={formAction} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <label className="field">
        After I…
        <input name="anchor" required maxLength={120} defaultValue={d('anchor', initial.anchor)} placeholder="Pour my first coffee" />
      </label>

      <label className="field">
        I will…
        <input name="tiny_action" required maxLength={120} defaultValue={d('tiny_action', initial.tiny_action)} placeholder="Text one GM a win" />
      </label>

      <label className="field">
        About how long does that take? (minutes)
        <input
          name="est_minutes"
          type="number"
          min={1}
          max={240}
          inputMode="numeric"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          placeholder="1"
        />
      </label>

      {!size.ok && (
        <div className="warning" role="status">
          <strong>{size.message}</strong>
          <ul style={{ margin: '8px 0', paddingLeft: 18 }}>
            {size.ideas.map((i) => <li key={i}>{i}</li>)}
          </ul>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', minHeight: 44 }}>
            <input
              type="checkbox"
              name="confirm_size"
              checked={keepSize}
              onChange={(e) => setKeepSize(e.target.checked)}
            />{' '}
            Keep it this size anyway
          </label>
        </div>
      )}

      <label className="field">
        Full version (optional)
        <input name="full_action" maxLength={120} defaultValue={d('full_action', initial.full_action)} placeholder="Walk the whole operation" />
      </label>

      <label className="field">
        Then I’ll celebrate by…
        <input name="celebration" maxLength={120} defaultValue={d('celebration', initial.celebration)} placeholder="Saying “That’s who I am”" />
      </label>

      <label className="field">
        What will make it obvious and easy? (optional)
        <textarea name="setup_notes" rows={2} maxLength={300} defaultValue={d('setup_notes', initial.setup_notes)} placeholder="Phone note pinned to the home screen" />
      </label>

      {state.error && <p className="warning" role="alert">{state.error}</p>}

      <button className="btn btn-primary" disabled={pending || (!size.ok && !keepSize)}>
        {pending ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
