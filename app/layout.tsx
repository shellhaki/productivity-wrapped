import type { Metadata, Viewport } from 'next';
import { DM_Mono, Figtree, Gabarito } from 'next/font/google';
import './globals.css';
import { cn } from '@/lib/utils';

const display = Gabarito({ variable: '--font-display', subsets: ['latin'], weight: ['700', '800', '900'] });
const body = Figtree({ variable: '--font-body', subsets: ['latin'], weight: ['400', '500', '600', '700'] });
const code = DM_Mono({ variable: '--font-code', subsets: ['latin'], weight: ['400', '500'] });

export const metadata: Metadata = {
  title: 'Productivity Wrapped 2026',
  description: 'Your year of public building, as a story. Public data only.',
  metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
};

export const viewport: Viewport = { themeColor: '#0a0a0a', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={cn('h-full', 'antialiased', display.variable, body.variable, code.variable, 'font-sans')}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
