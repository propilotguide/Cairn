'use client';

import { useActionState } from 'react';
import { saveJournal, type JournalState } from '@/actions/journal';

type Initial = { went_well?: string | null; slipped?: string | null; tweak?: string | null; gratitude?: string | null };

export function JournalForm({ initial }: { initial: Initial }) {
  const [state, formAction, pending] = useActionState<JournalState, FormData>(saveJournal, {});

  return (
    <form action={formAction} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <label className="field">
        What went well?
        <textarea name="went_well" rows={2} maxLength={500} defaultValue={initial.went_well ?? ''} />
      </label>
      <label className="field">
        What slipped?
        <textarea name="slipped" rows={2} maxLength={500} defaultValue={initial.slipped ?? ''} />
      </label>
      <label className="field">
        One tweak for tomorrow
        <textarea name="tweak" rows={2} maxLength={500} defaultValue={initial.tweak ?? ''} />
      </label>
      <label className="field">
        Grateful for (optional)
        <textarea name="gratitude" rows={1} maxLength={500} defaultValue={initial.gratitude ?? ''} />
      </label>

      {state.error && <p className="warning" role="alert">{state.error}</p>}
      {state.saved && <p className="eyebrow" role="status">Saved. Good night.</p>}

      <button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save and close the day'}</button>
    </form>
  );
}
