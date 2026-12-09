import { getSessionContext } from '@/lib/supabase/server';
import { JournalForm } from './journal-form';

export const dynamic = 'force-dynamic';

export default async function JournalPage() {
  const { supabase, today } = await getSessionContext();
  const { data } = await supabase
    .from('journal_entries')
    .select('went_well, slipped, tweak, gratitude')
    .eq('entry_date', today)
    .maybeSingle();

  return (
    <main className="content">
      <span className="eyebrow">Evening</span>
      <h1 className="title">Three lines, then rest</h1>
      {/* TODO v1: show today's done/missed counts and a one-tap miss reason per unlogged habit (actions/reps.ts → logMiss). */}
      <JournalForm initial={data ?? {}} />
    </main>
  );
}
