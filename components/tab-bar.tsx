'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/today', label: 'Today', icon: 'M4 11l8-7 8 7v9H4z' },
  { href: '/habits', label: 'Habits', icon: 'M5 7h14M5 12h14M5 17h9' },
  { href: '/review', label: 'Review', icon: 'M5 20V10M12 20V4M19 20v-7' },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Main">
      <div className="tabbar-inner">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className="tab" aria-current={path.startsWith(t.href) ? 'page' : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={t.icon} />
            </svg>
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
