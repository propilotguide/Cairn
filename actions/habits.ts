'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getSessionContext } from '@/lib/supabase/server';
import { checkSize } from '@/lib/size-check';

export type CreateHabitState = {
  error?: string;
  sizeWarning?: { message: string; ideas: string[] };
};

function text(form: FormData, key: string, max = 120): string | null {
  const v = String(form.get(key) ?? '').trim();
  return v ? v.slice(0, max) : null;
}

// The habit builder posts here. If the tiny version is over 2 minutes,
// the first submit comes back with a size warning; the user either
// shrinks it or ticks "keep it anyway" (confirm_size) and submits again.
export async function createHabit(_prev: CreateHabitState, form: FormData): Promise<CreateHabitState> {
  const anchor = text(form, 'anchor');
  const tiny = text(form, 'tiny_action');
  if (!anchor || !tiny) return { error: 'Fill in "After I…" and "I will…".' };

  const estRaw = Number(form.get('est_minutes'));
  const estMinutes = Number.isFinite(estRaw) && estRaw > 0 ? Math.round(estRaw) : null;

  const size = checkSize(estMinutes);
  if (!size.ok && form.get('confirm_size') !== 'on') {
    return { sizeWarning: { message: size.message, ideas: size.ideas } };
  }

  const { supabase, user } = await getSessionContext();
  const { error } = await supabase.from('habits').insert({
    user_id: user.id,
    anchor,
    tiny_action: tiny,
    full_action: text(form, 'full_action'),
    celebration: text(form, 'celebration'),
    setup_notes: text(form, 'setup_notes', 300),
    est_minutes: estMinutes,
  });
  if (error) return { error: error.message };

  revalidatePath('/today');
  redirect('/today');
}

export async function setHabitStatus(habitId: string, status: 'active' | 'paused' | 'retired') {
  const { supabase } = await getSessionContext();
  const { error } = await supabase
    .from('habits')
    .update({ status, retired_at: status === 'retired' ? new Date().toISOString() : null })
    .eq('id', habitId);
  if (error) throw new Error(error.message);
  revalidatePath('/today');
  revalidatePath('/habits');
}
