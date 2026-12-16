'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getSessionContext } from '@/lib/supabase/server';
import type { Variant } from '@/types/app';

function refresh(stackId?: string) {
  revalidatePath('/today');
  revalidatePath('/stacks');
  if (stackId) revalidatePath(`/stacks/${stackId}`);
}

function parseVariant(v: FormDataEntryValue | null): Variant {
  return v === 'travel' ? 'travel' : 'home';
}

function parseTime(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? '').trim();
  return /^\d{2}:\d{2}$/.test(s) ? s : null;
}

export type StackFormState = { error?: string };

// The Home / Travel switch on Today.
export async function setVariant(variant: Variant) {
  const { supabase, user } = await getSessionContext();
  const { error } = await supabase.from('profiles').update({ stack_variant: variant }).eq('id', user.id);
  if (error) throw new Error(error.message);
  revalidatePath('/today');
}

export async function createStack(_prev: StackFormState, form: FormData): Promise<StackFormState> {
  const name = String(form.get('name') ?? '').trim().slice(0, 40);
  if (!name) return { error: 'Give the stack a name, like "Morning".' };

  const { supabase, user } = await getSessionContext();
  const { data, error } = await supabase
    .from('stacks')
    .insert({ user_id: user.id, name, variant: parseVariant(form.get('variant')), starts_at: parseTime(form.get('starts_at')) })
    .select('id')
    .single();
  if (error) return { error: error.message };

  refresh();
  redirect(`/stacks/${data.id}`);
}

export async function updateStack(stackId: string, _prev: StackFormState, form: FormData): Promise<StackFormState> {
  const name = String(form.get('name') ?? '').trim().slice(0, 40);
  if (!name) return { error: 'The stack needs a name.' };

  const { supabase } = await getSessionContext();
  const { error } = await supabase
    .from('stacks')
    .update({ name, variant: parseVariant(form.get('variant')), starts_at: parseTime(form.get('starts_at')) })
    .eq('id', stackId);
  if (error) return { error: error.message };

  refresh(stackId);
  return {};
}

export async function archiveStack(stackId: string) {
  const { supabase } = await getSessionContext();
  const { error } = await supabase.from('stacks').update({ archived_at: new Date().toISOString() }).eq('id', stackId);
  if (error) throw new Error(error.message);
  refresh(stackId);
  redirect('/stacks');
}

// Adds a habit as the last link.
export async function addLink(stackId: string, form: FormData) {
  const habitId = String(form.get('habit_id') ?? '');
  if (!habitId) return;

  const { supabase, user } = await getSessionContext();
  const { data: last } = await supabase
    .from('stack_items')
    .select('position')
    .eq('stack_id', stackId)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();
  const position = last ? (last.position as number) + 1 : 0;

  const { error } = await supabase.from('stack_items').insert({ user_id: user.id, stack_id: stackId, habit_id: habitId, position });
  if (error) throw new Error(error.message);
  refresh(stackId);
}

export async function moveLink(stackId: string, itemId: string, direction: 1 | -1) {
  const { supabase } = await getSessionContext();
  const { error } = await supabase.rpc('move_stack_item', { p_item_id: itemId, p_direction: direction });
  if (error) throw new Error(error.message);
  refresh(stackId);
}

export async function removeLink(stackId: string, itemId: string) {
  const { supabase } = await getSessionContext();
  const { error } = await supabase.rpc('remove_stack_item', { p_item_id: itemId });
  if (error) throw new Error(error.message);
  refresh(stackId);
}
