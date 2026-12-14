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
