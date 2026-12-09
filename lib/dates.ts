// The user's local calendar date as YYYY-MM-DD.
// Reps and journal entries are keyed by local date, never by UTC,
// so a 10pm rep in Seattle lands on the right day.
export function localDate(timezone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

export function monthStart(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

export function previousMonthStart(isoDate: string): string {
  const [y, m] = isoDate.split('-').map(Number);
  const prev = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 };
  return `${prev.y}-${String(prev.m).padStart(2, '0')}-01`;
}
