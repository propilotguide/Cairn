'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getSessionContext } from '@/lib/supabase/server';
import { checkSize } from '@/lib/size-check';

export type HabitFormValues = {
  anchor: string;
  tiny_action: string;
  est_minutes: string;
  full_action: string;
  celebration: string;
  setup_notes: string;
};

export type HabitFormState = {
  error?: string;
  sizeWarning?: { message: string; ideas: string[] };
  // Echo of what was submitted. React 19 resets the form after an action,
  // so the form uses these as defaults to put the user's input back.
  values?: HabitFormValues;
};

function echo(form: FormData): HabitFormValues {
  const g = (k: string) => String(form.get(k) ?? '');
  return {
    anchor: g('anchor'),
    tiny_action: g('tiny_action'),
    est_minutes: g('est_minutes'),
    full_action: g('full_action'),
    celebration: g('celebration'),
    setup_notes: g('setup_notes'),
  };
}

function text(form: FormData, key: string, max = 120): string | null {
  const v = String(form.get(key) ?? '').trim();
  return v ? v.slice(0, max) : null;
}

// Reads the habit builder fields and applies the 2-minute size check.
// If the tiny version is too big, the first submit comes back with a
// warning; the user either shrinks it or ticks "keep it anyway".
function parseHabitForm(form: FormData):
  | { ok: true; values: Record<string, string | number | null> }
  | { ok: false; state: HabitFormState } {
  const anchor = text(form, 'anchor');
  const tiny = text(form, 'tiny_action');
  if (!anchor || !tiny) return { ok: false, state: { error: 'Fill in "After I…" and "I will…".', values: echo(form) } };

  const estRaw = Number(form.get('est_minutes'));
  const estMinutes = Number.isFinite(estRaw) && estRaw > 0 ? Math.round(estRaw) : null;

  const size = checkSize(estMinutes);
  if (!size.ok && form.get('confirm_size') !== 'on') {
    return { ok: false, state: { sizeWarning: { message: size.message, ideas: size.ideas }, values: echo(form) } };
  }

  return {
    ok: true,
    values: {
      anchor,
      tiny_action: tiny,
      full_action: text(form, 'full_action'),
      celebration: text(form, 'celebration'),
      setup_notes: text(form, 'setup_notes', 300),
      est_minutes: estMinutes,
    },
  };
}

export async function createHabit(_prev: HabitFormState, form: FormData): Promise<HabitFormState> {
  const parsed = parseHabitForm(form);
  if (!parsed.ok) return parsed.state;

  const { supabase, user } = await getSessionContext();
  const { error } = await supabase.from('habits').insert({ user_id: user.id, ...parsed.values });
  if (error) return { error: error.message, values: echo(form) };

  revalidatePath('/today');
  revalidatePath('/habits');
  redirect('/today');
}

// Bound with the habit id in the edit form: updateHabit.bind(null, id)
export async function updateHabit(habitId: string, _prev: HabitFormState, form: FormData): Promise<HabitFormState> {
  const parsed = parseHabitForm(form);
  if (!parsed.ok) return parsed.state;

  const { supabase } = await getSessionContext();
  const { error } = await supabase.from('habits').update(parsed.values).eq('id', habitId);
  if (error) return { error: error.message, values: echo(form) };

  revalidatePath('/today');
  revalidatePath('/habits');
  revalidatePath('/review');
  redirect('/habits');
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
  revalidatePath('/review');
}

// Form-friendly wrappers for the pause / resume / retire buttons.
export async function pauseHabit(habitId: string) {
  await setHabitStatus(habitId, 'paused');
  redirect('/habits');
}

export async function resumeHabit(habitId: string) {
  await setHabitStatus(habitId, 'active');
  redirect('/habits');
}

export async function retireHabit(habitId: string) {
  await setHabitStatus(habitId, 'retired');
  redirect('/habits');
}

// Drag-and-drop reorder: `ids` is a list of habits in their new order. Only
// those habits change, so reordering Today's standalone habits leaves the
// ones inside stacks where they were.
export async function reorderHabits(ids: string[]) {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 200 || !ids.every((id) => typeof id === 'string')) {
    throw new Error('Invalid order');
  }
  const { supabase } = await getSessionContext();
  const results = await Promise.all(
    ids.map((id, i) => supabase.from('habits').update({ sort_order: i }).eq('id', id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  revalidatePath('/today');
  revalidatePath('/habits');
}
