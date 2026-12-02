// src/app/layout.tsx
import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Airline Empire - Aviation Management Simulator',
  description:
    'Build your airline from a single turboprop to a global aviation empire. Manage routes, fleets, finances, and compete with rival airlines across the world.',
  keywords: ['airline', 'simulator', 'management', 'aviation', 'empire', 'game'],
};

export const viewport: Viewport = {
  themeColor: '#091224',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="antialiased bg-[#091224] text-[#e2e8f0] min-h-screen font-sans">
        {children}
      </body>
    </html>
  );
}
