export type RepSize = 'tiny' | 'full';
export type MissReason = 'too_big' | 'wrong_anchor' | 'no_time' | 'didnt_want_to' | 'other';
export type Suggestion = 'too_early' | 'rework' | 'grow' | 'shrink' | 'keep';

export type Habit = {
  id: string;
  anchor: string;
  tiny_action: string;
  full_action: string | null;
  celebration: string | null;
  sort_order: number;
};

// streakBefore: consecutive days with a rep, ending yesterday. The badge shows
// streakBefore + 1 once today's rep is logged.
export type TodayHabit = Habit & { doneToday: boolean; streakBefore: number };

export type MonthReviewRow = {
  habit_id: string;
  tiny_action: string;
  days_possible: number;
  rep_count: number;
  pct: number | null;
  avg_felt: number | null;
  suggestion: Suggestion;
};

export type Variant = 'home' | 'travel';
export type DayMark = 'full' | 'tiny' | 'miss' | 'none'; // none: before the habit started

// One link in a stack. The anchor is the habit's own "After I…".
export type StackStep = {
  itemId: string;
  habitId: string;
  position: number;
  anchor: string;
  tiny_action: string;
  full_action: string | null;
  celebration: string | null;
  est_minutes: number | null;
  todaySize: RepSize | null;
  // Last 14 local days, oldest first; the last entry is today.
  history: DayMark[];
  hits: number; // days with a rep in the window
  eligible: number; // days in the window since the habit started
};

export type StackSummary = {
  id: string;
  name: string;
  variant: Variant;
  starts_at: string | null; // 'HH:MM' local
  steps: StackStep[];
  doneCount: number;
  nextStep: StackStep | null;
  minutes: number | null; // sum of the tiny versions' estimates, when known
  streakBefore: number; // full-stack days in a row, ending yesterday
  finishedAt: string | null; // local time today's last link was logged, once all are done
};
