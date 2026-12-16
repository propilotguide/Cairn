import type { createClient } from '@/lib/supabase/server';
import type { DayMark, RepSize, StackStep, StackSummary, Variant } from '@/types/app';

type Client = Awaited<ReturnType<typeof createClient>>;

export const HISTORY_DAYS = 14;
const STREAK_WINDOW_DAYS = 60;
// A link counts as settled once it hits this many of the last 14 days.
export const SETTLED_HITS = 12;

// Dates are plain YYYY-MM-DD strings in the user's timezone, so step them in UTC.
export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Local wall-clock time as 'HH:MM' (24h), for comparing with stacks.starts_at.
export function localTime(timezone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);
}

// '20:00' → '8 PM', '06:30' → '6:30 AM'
export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, '0')} ${suffix}` : `${h12} ${suffix}`;
}

type HabitRow = {
  id: string;
  anchor: string;
  tiny_action: string;
  full_action: string | null;
  celebration: string | null;
  est_minutes: number | null;
  started_on: string;
  status: 'active' | 'paused' | 'retired';
};

type ItemRow = { id: string; stack_id: string; habit_id: string; position: number; habits: HabitRow | null };
type StackRow = { id: string; name: string; variant: Variant; starts_at: string | null };
type RepRow = { habit_id: string; rep_date: string; size: RepSize; logged_at: string };

// Loads stacks with their active links, today's progress, a 14-day history per
// link and the full-stack streak. Pass `stackId` for one stack (any variant),
// or `variant` for the stacks Today shows.
export async function loadStacks(
  supabase: Client,
  opts: { today: string; timezone: string; variant?: Variant; stackId?: string },
): Promise<StackSummary[]> {
  let q = supabase
    .from('stacks')
    .select('id, name, variant, starts_at')
    .is('archived_at', null)
    .order('starts_at', { ascending: true, nullsFirst: true })
    .order('sort_order')
    .order('created_at');
  if (opts.stackId) q = q.eq('id', opts.stackId);
  if (opts.variant) q = q.eq('variant', opts.variant);
  const { data: stackData, error } = await q;
  if (error) throw new Error(error.message);
  const stacks = (stackData ?? []) as StackRow[];
  if (stacks.length === 0) return [];

  const { data: itemData, error: itemErr } = await supabase
    .from('stack_items')
    .select('id, stack_id, habit_id, position, habits(id, anchor, tiny_action, full_action, celebration, est_minutes, started_on, status)')
    .in('stack_id', stacks.map((s) => s.id))
    .order('position');
  if (itemErr) throw new Error(itemErr.message);
  const items = ((itemData ?? []) as unknown as ItemRow[]).filter((i) => i.habits && i.habits.status === 'active');

  const habitIds = [...new Set(items.map((i) => i.habit_id))];
  const reps: RepRow[] = [];
  if (habitIds.length) {
    const { data: repData, error: repErr } = await supabase
      .from('reps')
      .select('habit_id, rep_date, size, logged_at')
      .in('habit_id', habitIds)
      .gte('rep_date', shiftDate(opts.today, -STREAK_WINDOW_DAYS))
      .lte('rep_date', opts.today);
    if (repErr) throw new Error(repErr.message);
    reps.push(...((repData ?? []) as RepRow[]));
  }

  // habit → date → rep
  const byHabit = new Map<string, Map<string, RepRow>>();
  for (const r of reps) {
    if (!byHabit.has(r.habit_id)) byHabit.set(r.habit_id, new Map());
    byHabit.get(r.habit_id)!.set(r.rep_date, r);
  }

  const windowDates = Array.from({ length: HISTORY_DAYS }, (_, i) => shiftDate(opts.today, i - (HISTORY_DAYS - 1)));

  return stacks.map((s) => {
    const steps: StackStep[] = items
      .filter((i) => i.stack_id === s.id)
      .map((i) => {
        const h = i.habits!;
        const days = byHabit.get(h.id) ?? new Map<string, RepRow>();
        const history: DayMark[] = windowDates.map((d) => {
          const r = days.get(d);
          if (r) return r.size;
          if (d < h.started_on) return 'none';
          return 'miss';
        });
        // Today isn't over, so an unlogged today doesn't count against the link.
        const counted = history.slice(0, -1).concat(history[history.length - 1] === 'miss' ? [] : [history[history.length - 1]]);
        return {
          itemId: i.id,
          habitId: h.id,
          position: i.position,
          anchor: h.anchor,
          tiny_action: h.tiny_action,
          full_action: h.full_action,
          celebration: h.celebration,
          est_minutes: h.est_minutes,
          todaySize: days.get(opts.today)?.size ?? null,
          history,
          hits: counted.filter((m) => m === 'full' || m === 'tiny').length,
          eligible: counted.filter((m) => m !== 'none').length,
        };
      });

    const doneCount = steps.filter((st) => st.todaySize).length;
    const allMinutes = steps.map((st) => st.est_minutes);
    const minutes = steps.length && allMinutes.every((m) => m != null) ? allMinutes.reduce((a, b) => a! + b!, 0) : null;

    // Full-stack streak: consecutive days, ending yesterday, where every link has a rep.
    let streakBefore = 0;
    if (steps.length) {
      let d = shiftDate(opts.today, -1);
      while (streakBefore < STREAK_WINDOW_DAYS && steps.every((st) => byHabit.get(st.habitId)?.has(d))) {
        streakBefore++;
        d = shiftDate(d, -1);
      }
    }

    let finishedAt: string | null = null;
    if (steps.length && doneCount === steps.length) {
      const last = steps
        .map((st) => byHabit.get(st.habitId)!.get(opts.today)!.logged_at)
        .sort()
        .at(-1)!;
      finishedAt = formatClock(localTime(opts.timezone, new Date(last)));
    }

    return {
      id: s.id,
      name: s.name,
      variant: s.variant,
      starts_at: s.starts_at ? s.starts_at.slice(0, 5) : null,
      steps,
      doneCount,
      nextStep: steps.find((st) => !st.todaySize) ?? null,
      minutes,
      streakBefore,
      finishedAt,
    };
  });
}

// The link that breaks most often in the window, if any breaks at least twice.
// The handoff that fails is the link's own anchor.
export function weakestLink(steps: StackStep[]): { step: StackStep; misses: number } | null {
  let worst: { step: StackStep; misses: number } | null = null;
  for (const st of steps) {
    const misses = st.eligible - st.hits;
    if (misses >= 2 && (!worst || misses > worst.misses)) worst = { step: st, misses };
  }
  return worst;
}

// New links only once every link has settled (or the stack is still short).
export function canAddLink(steps: StackStep[]): boolean {
  if (steps.length < 2) return true;
  return steps.every((st) => st.eligible >= HISTORY_DAYS - 1 && st.hits >= SETTLED_HITS);
}
