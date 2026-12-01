'use client';
// src/components/layout/LevelUpToast.tsx
import { useEffect } from 'react';
import { Award, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useTranslation } from '../../lib/i18n';

export default function LevelUpToast() {
  const pendingLevelUps = useGameStore((s) => s.pendingLevelUps ?? []);
  const dismissLevelUp = useGameStore((s) => s.dismissLevelUp);
  const { language } = useTranslation();

  const current = pendingLevelUps[0];

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => {
      dismissLevelUp(current.id);
    }, 6500);
    return () => clearTimeout(timer);
  }, [current, dismissLevelUp]);

  if (!current) return null;

  const isId = language === 'id';

  return (
    <div className="fixed top-20 right-5 z-50 w-80 max-w-[calc(100vw-2rem)] pointer-events-auto animate-level-up">
      <div className="rounded-xl border border-blue-500/60 bg-[#0d1529]/95 backdrop-blur-md shadow-2xl p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-sky-400">
                {isId ? 'Naik Level!' : 'Level Up'}
              </p>
              <h4 className="text-sm font-bold text-white font-mono">
                Level {current.previousLevel} → Level {current.newLevel}
              </h4>
            </div>
          </div>
          <button
            onClick={() => dismissLevelUp(current.id)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2235]"
            aria-label="Close level up notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="text-xs text-slate-300 flex items-center justify-between bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-1.5">
          <span className="truncate">{current.reason}</span>
          <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">
            +{current.xpGained.toLocaleString()} XP
          </span>
        </div>

        {current.unlockedMilestones.length > 0 && (
          <div className="rounded-lg bg-emerald-950/40 border border-emerald-700/50 p-2.5 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {isId ? 'Fitur Baru Terbuka' : 'Milestone Unlocked'}
            </p>
            {current.unlockedMilestones.map((m) => (
              <p key={m.feature} className="text-xs font-semibold text-emerald-200">
                • {isId ? m.titleId : m.title}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
