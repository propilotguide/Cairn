import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage', weight: ['500', '700'] });

export const metadata: Metadata = {
  title: 'Cairn',
  description: 'Tiny habits that stick.',
  appleWebApp: { capable: true, title: 'Cairn', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#2F6B4F',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${bricolage.variable}`}>
      <body>{children}</body>
    </html>
  );
}
