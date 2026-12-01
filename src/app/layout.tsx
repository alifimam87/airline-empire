// src/app/layout.tsx
import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Airline Empire - Aviation Management Simulator',
  description:
    'Build your airline from a single turboprop to a global aviation empire. Manage routes, fleets, finances, and compete with rival airlines across the world.',
  keywords: ['airline', 'simulator', 'management', 'aviation', 'empire', 'game'],
};

export const viewport: Viewport = {
  themeColor: '#0a0f1e',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#0a0f1e] text-[#e2e8f0] min-h-screen font-sans">
        {children}
      </body>
    </html>
  );
}
