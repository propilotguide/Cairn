'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// "Bold tiles" icons: each sits in a rounded tile; the active tab's tile fills moss.
const TABS = [
  {
    href: '/today',
    label: 'Today',
    icon: (
      <>
        <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
        <circle cx="12" cy="15" r="1.6" fill="currentColor" />
      </>
    ),
  },
  {
    href: '/stacks',
    label: 'Stacks',
    icon: (
      <>
        <path d="M12 3.5l8.5 4.25L12 12 3.5 7.75z" />
        <path d="M3.5 12.25L12 16.5l8.5-4.25" />
        <path d="M3.5 16.5L12 20.75l8.5-4.25" />
      </>
    ),
  },
  {
    href: '/habits',
    label: 'Habits',
    icon: (
      <>
        <rect x="4.5" y="15.5" width="15" height="5" rx="2.5" />
        <rect x="6.5" y="9.75" width="11" height="4.5" rx="2.25" />
        <rect x="8.5" y="4" width="7" height="4.25" rx="2.1" />
      </>
    ),
  },
  {
    href: '/review',
    label: 'Review',
    icon: (
      <>
        <path d="M3.5 17l5.5-5.5 4 4 7.5-7.5" />
        <path d="M15 8h5.5v5.5" />
      </>
    ),
  },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Main">
      <div className="tabbar-inner">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className="tab" aria-current={path.startsWith(t.href) ? 'page' : undefined}>
            <span className="tab-tile">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {t.icon}
              </svg>
            </span>
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
