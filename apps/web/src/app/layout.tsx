import type { Metadata, Viewport } from 'next';
import { Saira, Source_Serif_4 } from 'next/font/google';
import { DEFAULT_THEME, themeToCssVars } from '@central/ui/theme';
import type { CSSProperties, ReactNode } from 'react';
import { RegisterServiceWorker } from '@/components/register-sw';
import './globals.css';

const saira = Saira({ subsets: ['latin'], variable: '--font-saira', display: 'swap' });
const serif = Source_Serif_4({
  subsets: ['latin'],
  variable: '--font-source-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Central', template: '%s · Central' },
  description: 'Central de inteligência esportiva',
  applicationName: 'Central',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Central' },
};

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${saira.variable} ${serif.variable}`}
      style={themeToCssVars(DEFAULT_THEME) as CSSProperties}
    >
      <body className="bg-bg text-text antialiased">
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
