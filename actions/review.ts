'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getSessionContext } from '@/lib/supabase/server';
import { monthStart } from '@/lib/dates';
import type { MonthReviewRow, Suggestion } from '@/types/app';

export async function getMonthReview(month?: string): Promise<MonthReviewRow[]> {
  const { supabase, today } = await getSessionContext();
  const { data, error } = await supabase.rpc('month_review', {
    p_month: month ?? monthStart(today),
    p_today: today,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as MonthReviewRow[];
}

// Which habit fields each suggestion lets you change.
const EDITABLE: Record<Suggestion, string[]> = {
  shrink: ['tiny_action', 'anchor'],
  grow: ['tiny_action', 'full_action'],
  rework: ['celebration', 'anchor'],
  keep: [],
  too_early: [],
};

export type ReviewChangeState = { error?: string };

// Applies a review suggestion the user accepted, and records it in this
// month's review so later reviews can see what changed and whether it helped.
// Bound in the form: applyReviewChange.bind(null, habitId, suggestion)
export async function applyReviewChange(
  habitId: string,
  suggestion: Suggestion,
  _prev: ReviewChangeState,
  form: FormData,
): Promise<ReviewChangeState> {
  const fields = EDITABLE[suggestion] ?? [];
  if (fields.length === 0) redirect('/review');

  const { supabase, user, today } = await getSessionContext();

  const { data: before, error: readErr } = await supabase
    .from('habits')
    .select(fields.join(', '))
    .eq('id', habitId)
    .single();
  if (readErr || !before) return { error: readErr?.message ?? 'Habit not found' };

  const after: Record<string, string | null> = {};
  for (const f of fields) {
    const v = String(form.get(f) ?? '').trim().slice(0, 120);
    if (f === 'tiny_action' || f === 'anchor') {
      if (!v) return { error: 'That field can’t be empty.' };
      after[f] = v;
    } else {
      after[f] = v || null;
    }
  }

  const { error: updErr } = await supabase.from('habits').update(after).eq('id', habitId);
  if (updErr) return { error: updErr.message };

  // Record the change on this month's review.
  const periodStart = monthStart(today);
  const { data: existing } = await supabase
    .from('reviews')
    .select('habit_changes')
    .eq('kind', 'monthly')
    .eq('period_start', periodStart)
    .maybeSingle();

  const changes = Array.isArray(existing?.habit_changes) ? existing.habit_changes : [];
  changes.push({ habit_id: habitId, suggestion, accepted: true, before, after, at: new Date().toISOString() });

  const { error: revErr } = await supabase
    .from('reviews')
    .upsert(
      { user_id: user.id, kind: 'monthly', period_start: periodStart, habit_changes: changes },
      { onConflict: 'user_id,kind,period_start' },
    );
  if (revErr) return { error: revErr.message };

  revalidatePath('/review');
  revalidatePath('/today');
  revalidatePath('/habits');
  redirect('/review');
}
