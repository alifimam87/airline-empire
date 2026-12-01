'use client';
// src/components/screens/LoadingScreen.tsx
import { Plane } from 'lucide-react';

export default function LoadingScreen() {
  return (
    <div className="min-h-screen bg-[#0a0f1e] flex flex-col items-center justify-center p-6 aviation-grid">
      <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center shadow-2xl shadow-blue-900/50 mb-6">
        <Plane className="w-10 h-10 text-white animate-pulse" />
      </div>
      <h1 className="text-2xl font-bold text-white tracking-wider">AIRLINE EMPIRE</h1>
      <p className="text-xs text-slate-500 uppercase tracking-widest mt-1">Initializing Flight Dispatch & Economic Engine...</p>
      <div className="w-48 h-1 bg-slate-800 rounded-full overflow-hidden mt-6">
        <div className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 w-2/3 animate-pulse rounded-full" />
      </div>
    </div>
  );
}
