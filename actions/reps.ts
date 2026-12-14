'use server';

import { revalidatePath } from 'next/cache';
import { getSessionContext } from '@/lib/supabase/server';
import type { MissReason, RepSize } from '@/types/app';

const CHECK_IN_EVERY = 5;

// One tap = one rep. Returns whether this rep should open the
// occasional check-in (size + feeling), which happens every 5th rep.
export async function logRep(habitId: string, size: RepSize = 'tiny') {
  const { supabase, user, today } = await getSessionContext();

  const { error } = await supabase
    .from('reps')
    .upsert(
      { user_id: user.id, habit_id: habitId, rep_date: today, size },
      { onConflict: 'habit_id,rep_date' },
    );
  if (error) throw new Error(error.message);

  // A rep replaces any miss logged for the same day.
  await supabase.from('misses').delete().eq('habit_id', habitId).eq('miss_date', today);

  const { count } = await supabase
    .from('reps')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id);

  revalidatePath('/today');
  return { totalReps: count ?? 0, showCheckIn: !!count && count % CHECK_IN_EVERY === 0 };
}

export async function undoRep(habitId: string) {
  const { supabase, today } = await getSessionContext();
  const { error } = await supabase.from('reps').delete().eq('habit_id', habitId).eq('rep_date', today);
  if (error) throw new Error(error.message);
  revalidatePath('/today');
}

// Answer from the every-5th-rep check-in.
export async function rateRep(habitId: string, size: RepSize, felt: number) {
  if (felt < 1 || felt > 5) throw new Error('felt must be 1–5');
  const { supabase, today } = await getSessionContext();
  const { error } = await supabase
    .from('reps')
    .update({ size, felt })
    .eq('habit_id', habitId)
    .eq('rep_date', today);
  if (error) throw new Error(error.message);
}

export async function logMiss(habitId: string, reason: MissReason, note?: string) {
  const { supabase, user, today } = await getSessionContext();
  const { error } = await supabase
    .from('misses')
    .upsert(
      { user_id: user.id, habit_id: habitId, miss_date: today, reason, note: note ?? null },
      { onConflict: 'habit_id,miss_date' },
    );
  if (error) throw new Error(error.message);
  revalidatePath('/journal');
}

export async function clearMiss(habitId: string) {
  const { supabase, today } = await getSessionContext();
  const { error } = await supabase.from('misses').delete().eq('habit_id', habitId).eq('miss_date', today);
  if (error) throw new Error(error.message);
  revalidatePath('/journal');
}
