import Link from 'next/link';
import { getMonthReview } from '@/actions/review';
import { SUGGESTION_UI } from '@/lib/review-copy';

export const dynamic = 'force-dynamic';

const chip = { flex: 'none', minHeight: 36, padding: '0 12px', borderRadius: 18, fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center' } as const;

const TONE: Record<string, { bar: string; bg: string; fg: string }> = {
  grow: { bar: 'var(--moss)', bg: 'var(--moss)', fg: '#fff' },
  keep: { bar: '#8A8F8B', bg: '#ECE9E3', fg: 'var(--ink)' },
  rework: { bar: '#8A8F8B', bg: 'var(--ember-tint)', fg: 'var(--ember-dark)' },
  shrink: { bar: 'var(--ember)', bg: 'var(--ember-dark)', fg: '#fff' },
  muted: { bar: '#C9C5BD', bg: '#ECE9E3', fg: 'var(--muted)' },
};

export default async function ReviewPage() {
  const rows = await getMonthReview();
  const totalReps = rows.reduce((n, r) => n + r.rep_count, 0);

  return (
    <main className="content">
      <span className="eyebrow">This month so far</span>
      <h1 className="title">{totalReps} stones</h1>

      {rows.length === 0 && <p className="card">Add a habit and come back once you’ve logged a week of reps.</p>}

      {rows.map((r) => {
        const ui = SUGGESTION_UI[r.suggestion];
        const tone = TONE[ui.tone];
        const actionable = r.suggestion === 'grow' || r.suggestion === 'shrink' || r.suggestion === 'rework';
        return (
          <div key={r.habit_id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ fontWeight: 600 }}>{r.tiny_action}</span>
              <span style={{ fontWeight: 700 }}>{r.pct ?? 0}%</span>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: '#ECE9E3', overflow: 'hidden' }}>
              <div style={{ height: 6, width: `${r.pct ?? 0}%`, background: tone.bar }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                {r.avg_felt !== null && <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Feels {r.avg_felt} / 5</div>}
                <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{ui.hint}</div>
              </div>
              {/* Grow / shrink / rework open the adjust screen. Nothing changes without the user's OK. */}
              {actionable ? (
                <Link href={`/review/${r.habit_id}`} aria-label={`${ui.label}: ${r.tiny_action}`} style={{ ...chip, background: tone.bg, color: tone.fg, minHeight: 44, textDecoration: 'none' }}>{ui.label} ›</Link>
              ) : (
                <span style={{ ...chip, background: tone.bg, color: tone.fg }}>{ui.label}</span>
              )}
            </div>
          </div>
        );
      })}
    </main>
  );
}
