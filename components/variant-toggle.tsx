'use client';

import { useOptimistic, useTransition } from 'react';
import { setVariant } from '@/actions/stacks';
import type { Variant } from '@/types/app';

const OPTIONS: { value: Variant; label: string }[] = [
  { value: 'home', label: 'Home' },
  { value: 'travel', label: 'Travel' },
];

// Home / Travel switch. Swaps which stacks Today shows.
export function VariantToggle({ value }: { value: Variant }) {
  const [current, setCurrent] = useOptimistic(value);
  const [, startTransition] = useTransition();

  function pick(v: Variant) {
    if (v === current) return;
    startTransition(async () => {
      setCurrent(v);
      await setVariant(v);
    });
  }

  return (
    <div role="group" aria-label="Stack variant" className="segmented">
      {OPTIONS.map((o) => (
        <button key={o.value} type="button" aria-pressed={current === o.value} onClick={() => pick(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
