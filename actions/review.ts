'use server';

import { getSessionContext } from '@/lib/supabase/server';
import { monthStart } from '@/lib/dates';
import type { MonthReviewRow } from '@/types/app';

export async function getMonthReview(month?: string): Promise<MonthReviewRow[]> {
  const { supabase, today } = await getSessionContext();
  const { data, error } = await supabase.rpc('month_review', {
    p_month: month ?? monthStart(today),
    p_today: today,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as MonthReviewRow[];
}
