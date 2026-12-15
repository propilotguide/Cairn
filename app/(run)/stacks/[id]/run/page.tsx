import { notFound } from 'next/navigation';
import { getSessionContext } from '@/lib/supabase/server';
import { loadStacks } from '@/lib/stacks';
import { RunStack } from '@/components/run-stack';

export const dynamic = 'force-dynamic';

export default async function RunStackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, today, timezone } = await getSessionContext();
  const [stack] = await loadStacks(supabase, { today, timezone, stackId: id });
  if (!stack || stack.steps.length === 0) notFound();

  return <RunStack stack={stack} />;
}
