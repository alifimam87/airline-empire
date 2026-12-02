'use client';
// src/components/screens/LoadingScreen.tsx
import { Plane } from 'lucide-react';

export default function LoadingScreen() {
  return (
    <div className="min-h-screen bg-[#081126] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(30, 78, 216, 0.25) 0%, rgba(8, 17, 38, 0.95) 65%)',
        }}
      />
      <div className="relative z-10 flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1E4ED8] border border-white/20 flex items-center justify-center shadow-[0_12px_40px_rgba(37,99,235,0.5)] mb-5">
          <Plane className="w-8 h-8 text-white -rotate-12 animate-pulse" />
        </div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">AIRLINE EMPIRE</h1>
        <p className="text-[11px] text-[#94A3B8] uppercase tracking-[0.28em] mt-1.5">
          Strategy · Management · Growth
        </p>
        <div className="w-52 h-1 bg-[#1e293b] rounded-full overflow-hidden mt-6">
          <div className="h-full bg-gradient-to-r from-[#1E4ED8] via-[#60A5FA] to-[#FBBF24] w-2/3 animate-pulse rounded-full" />
        </div>
      </div>
    </div>
  );
}
