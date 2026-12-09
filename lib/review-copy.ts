import type { Suggestion } from '@/types/app';

// The rules themselves live in SQL (month_review). This file only maps
// each suggestion to the words and colours the review screen shows.
export const SUGGESTION_UI: Record<Suggestion, { label: string; hint: string; tone: 'grow' | 'keep' | 'rework' | 'shrink' | 'muted' }> = {
  grow: { label: 'Grow', hint: 'Easy now. Raise the bar a little.', tone: 'grow' },
  keep: { label: 'Keep', hint: 'Steady. Leave it as is.', tone: 'keep' },
  rework: { label: 'Rework', hint: 'Getting done, but it feels like a chore. Change the reward or the anchor.', tone: 'rework' },
  shrink: { label: 'Shrink', hint: 'Too big or on the wrong anchor. Make it smaller.', tone: 'shrink' },
  too_early: { label: 'Too early', hint: 'Less than a week of data. Check back next month.', tone: 'muted' },
};
