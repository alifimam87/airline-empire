'use client';
// src/components/dashboard/LevelProgressCard.tsx
import { useState } from 'react';
import { Trophy, CheckCircle2, Lock, Gift, ChevronRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ProgressBar } from '../ui/ProgressBar';
import { useGameStore } from '../../store/gameStore';
import { useFinancials } from '../../hooks/useFinancials';
import { LEVEL_DEFINITIONS, getLevelMetricValue } from '../../data/gameConfig';
import { formatCurrency, cn } from '../../lib/utils';
import type { LevelDifficultyTier } from '../../types';
import { useTranslation } from '../../lib/i18n';

const TIER_STYLES: Record<LevelDifficultyTier, { label: string; badge: string }> = {
  easy: { label: 'Easy (Misi 1–5)', badge: 'bg-emerald-900/40 text-emerald-300 border-emerald-700/50' },
  medium: { label: 'Medium (Misi 6–20)', badge: 'bg-amber-900/40 text-amber-300 border-amber-700/50' },
  hard: { label: 'Hard (Misi 21–30)', badge: 'bg-red-900/40 text-red-300 border-red-700/50' },
};

function formatMetricValue(metric: string, val: number): string {
  if (metric === 'monthly_revenue' || metric === 'company_valuation') {
    return formatCurrency(val, 'USD', true);
  }
  return Math.round(val).toLocaleString();
}

export function LevelProgressCard() {
  const { t, language } = useTranslation();
  const isId = language === 'id';
  const [showRoadmap, setShowRoadmap] = useState(false);
  const [tierFilter, setTierFilter] = useState<'all' | LevelDifficultyTier>('all');

  const currentLevel = useGameStore(s => s.currentLevel ?? 1);
  const completedLevels = useGameStore(s => s.completedLevels ?? []);
  const fleet = useGameStore(s => s.fleet);
  const routes = useGameStore(s => s.routes);
  const hubs = useGameStore(s => s.hubs);
  const monthlyReports = useGameStore(s => s.monthlyReports);
  const airline = useGameStore(s => s.airline);
  const totalPassengersAllTime = useGameStore(s => s.totalPassengersAllTime);
  const cash = useGameStore(s => s.cash);

  const { companyValuation } = useFinancials();

  const levelDef = LEVEL_DEFINITIONS.find(l => l.level === currentLevel)
    ?? LEVEL_DEFINITIONS[LEVEL_DEFINITIONS.length - 1];
  const allCompleted = currentLevel > LEVEL_DEFINITIONS.length;
  const tierStyle = TIER_STYLES[levelDef.tier];

  const snapshot = {
    fleet,
    routes,
    hubs,
    monthlyReports,
    airline,
    totalPassengersAllTime,
    cash,
  };

  const filteredLevels = tierFilter === 'all'
    ? LEVEL_DEFINITIONS
    : LEVEL_DEFINITIONS.filter(l => l.tier === tierFilter);

  return (
    <>
      <Card glow="blue">
        <CardHeader>
          <CardTitle icon={<Trophy className="w-4 h-4 text-amber-400" />}>
            {allCompleted
              ? (isId ? 'Semua 30 Misi Karir Selesai!' : 'All 30 Career Missions Mastered!')
              : `${isId ? 'Misi Karir' : 'Career Mission'} #${levelDef.level}: ${levelDef.title}`}
          </CardTitle>
          <div className="flex items-center gap-2">
            <span className={cn('px-2.5 py-0.5 rounded-full text-[11px] font-semibold border', tierStyle.badge)}>
              {tierStyle.label}
            </span>
            <Button size="xs" variant="outline" onClick={() => setShowRoadmap(true)}>
              {t('allLevelsBtn')} <ChevronRight className="w-3 h-3" />
            </Button>
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <p className="text-xs text-slate-400">{levelDef.description}</p>
            <div className="flex items-center gap-2 bg-amber-900/20 border border-amber-700/30 rounded-lg px-3 py-1.5 text-xs shrink-0">
              <Gift className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-200 font-semibold">
                {t('rewardLabel')}: +{formatCurrency(levelDef.rewardCash, 'USD', true)} · +{levelDef.rewardReputation} Rep
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {levelDef.objectives.map((obj, idx) => {
              const current = getLevelMetricValue(obj.metric, snapshot, companyValuation);
              const done = current >= obj.target;
              return (
                <div
                  key={idx}
                  className={cn(
                    'rounded-xl border p-3',
                    done ? 'bg-emerald-900/15 border-emerald-700/40' : 'bg-[#0a0f1e] border-[#1e293b]'
                  )}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className={cn('font-medium flex items-center gap-1.5', done ? 'text-emerald-300' : 'text-slate-300')}>
                      {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      {obj.label}
                    </span>
                    <span className="font-mono text-slate-400">
                      {formatMetricValue(obj.metric, Math.min(current, obj.target))} / {formatMetricValue(obj.metric, obj.target)}
                    </span>
                  </div>
                  <ProgressBar
                    value={Math.min(100, (current / obj.target) * 100)}
                    size="sm"
                    color={done ? 'green' : 'blue'}
                  />
                </div>
              );
            })}
          </div>
        </CardBody>
      </Card>

      <Modal
        isOpen={showRoadmap}
        onClose={() => setShowRoadmap(false)}
        title={`Career Progression Roadmap (${completedLevels.length}/30 Completed)`}
        size="xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'all', label: 'All Levels (1–30)' },
              { id: 'easy', label: 'Easy (Lv 1–5)' },
              { id: 'medium', label: 'Medium (Lv 6–20)' },
              { id: 'hard', label: 'Hard (Lv 21–30)' },
            ] as const).map(f => (
              <button
                key={f.id}
                onClick={() => setTierFilter(f.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium border transition-all',
                  tierFilter === f.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#0a0f1e] border-[#1e293b] text-slate-400 hover:text-white'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="max-h-[480px] overflow-y-auto space-y-2.5 pr-1">
            {filteredLevels.map(lvl => {
              const isDone = completedLevels.includes(lvl.level);
              const isCurrent = lvl.level === currentLevel;
              const style = TIER_STYLES[lvl.tier];
              return (
                <div
                  key={lvl.level}
                  className={cn(
                    'rounded-xl border p-4 transition-all',
                    isDone
                      ? 'bg-emerald-950/20 border-emerald-800/40'
                      : isCurrent
                        ? 'bg-blue-950/30 border-blue-600'
                        : 'bg-[#0a0f1e] border-[#1e293b] opacity-75'
                  )}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : isCurrent ? (
                        <div className="w-5 h-5 rounded-full border-2 border-blue-400 flex items-center justify-center shrink-0">
                          <div className="w-2 h-2 rounded-full bg-blue-400" />
                        </div>
                      ) : (
                        <Lock className="w-4 h-4 text-slate-600 shrink-0" />
                      )}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-100">
                            {isId ? 'Misi' : 'Mission'} #{lvl.level}: {lvl.title}
                          </span>
                          <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold border', style.badge)}>
                            {lvl.tier.toUpperCase()}
                          </span>
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{lvl.description}</p>
                      </div>
                    </div>

                    <div className="text-right text-xs shrink-0">
                      <p className="text-amber-300 font-mono font-semibold">
                        +{formatCurrency(lvl.rewardCash, 'USD', true)}
                      </p>
                      <p className="text-slate-500">+{lvl.rewardReputation} Rep</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {lvl.objectives.map((o, i) => {
                      const val = getLevelMetricValue(o.metric, snapshot, companyValuation);
                      const ok = val >= o.target;
                      return (
                        <span
                          key={i}
                          className={cn(
                            'px-2.5 py-1 rounded-lg text-[11px] border font-mono',
                            ok || isDone
                              ? 'bg-emerald-900/20 border-emerald-700/40 text-emerald-300'
                              : 'bg-[#111827] border-[#1e293b] text-slate-400'
                          )}
                        >
                          {o.label} ({formatMetricValue(o.metric, Math.min(val, o.target))}/{formatMetricValue(o.metric, o.target)})
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>
    </>
  );
}
