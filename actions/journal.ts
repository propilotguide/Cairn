'use server';

import { revalidatePath } from 'next/cache';
import { getSessionContext } from '@/lib/supabase/server';

export type JournalState = { saved?: boolean; error?: string };

export async function saveJournal(_prev: JournalState, form: FormData): Promise<JournalState> {
  const { supabase, user, today } = await getSessionContext();
  const field = (k: string) => {
    const v = String(form.get(k) ?? '').trim();
    return v ? v.slice(0, 500) : null;
  };

  const { error } = await supabase.from('journal_entries').upsert(
    {
      user_id: user.id,
      entry_date: today,
      went_well: field('went_well'),
      slipped: field('slipped'),
      tweak: field('tweak'),
      gratitude: field('gratitude'),
    },
    { onConflict: 'user_id,entry_date' },
  );
  if (error) return { error: error.message };

  revalidatePath('/journal');
  return { saved: true };
}
