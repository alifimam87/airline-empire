'use client';
// src/components/dashboard/PlayerLevelCard.tsx
import { useState } from 'react';
import { Award, CheckCircle2, Lock, Sparkles, ChevronRight, Trophy, Gift } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ProgressBar } from '../ui/ProgressBar';
import { useGameStore } from '../../store/gameStore';
import { useFinancials } from '../../hooks/useFinancials';
import { useTranslation } from '../../lib/i18n';
import { MAX_PLAYER_LEVEL, PROGRESSION_MILESTONES, XP_REWARDS, getLevelBracket } from '../../data/levelConfig';
import { LEVEL_DEFINITIONS, getLevelMetricValue } from '../../data/gameConfig';
import { getLevelProgressSnapshot, getXpRequiredForNextLevel } from '../../engine/LevelSystem';
import { cn, formatCurrency } from '../../lib/utils';

const BRACKET_STYLES = {
  easy: { labelEn: 'Lv 1–5 · Entry Tier', labelId: 'Lv 1–5 · Tahap Awal', cls: 'bg-emerald-900/30 text-emerald-300 border-emerald-700/50' },
  medium: { labelEn: 'Lv 6–20 · Expansion Tier', labelId: 'Lv 6–20 · Tahap Menengah', cls: 'bg-blue-900/30 text-blue-300 border-blue-700/50' },
  hard: { labelEn: 'Lv 21–35 · Global Tier', labelId: 'Lv 21–35 · Tahap Sulit', cls: 'bg-amber-900/30 text-amber-300 border-amber-700/50' },
  endgame: { labelEn: 'Lv 36–50 · Endgame Empire', labelId: 'Lv 36–50 · Sangat Sulit', cls: 'bg-purple-900/30 text-purple-300 border-purple-700/50' },
};

export function PlayerLevelCard() {
  const [showMilestones, setShowMilestones] = useState(false);
  const { language } = useTranslation();

  const playerLevel = useGameStore((s) => s.playerLevel ?? 1);
  const playerXp = useGameStore((s) => s.playerXp ?? 0);
  const totalXpEarned = useGameStore((s) => s.totalXpEarned ?? 0);
  const isSandboxMode = useGameStore((s) => s.isSandboxMode ?? false);
  const currentLevel = useGameStore((s) => s.currentLevel ?? 1);
  const fleet = useGameStore((s) => s.fleet);
  const routes = useGameStore((s) => s.routes);
  const hubs = useGameStore((s) => s.hubs);
  const monthlyReports = useGameStore((s) => s.monthlyReports);
  const airline = useGameStore((s) => s.airline);
  const totalPassengersAllTime = useGameStore((s) => s.totalPassengersAllTime);
  const cash = useGameStore((s) => s.cash);
  const { companyValuation } = useFinancials();

  const snap = getLevelProgressSnapshot(playerLevel, playerXp, totalXpEarned);
  const bracket = BRACKET_STYLES[getLevelBracket(snap.level)];
  const isId = language === 'id';

  const nextMilestone = snap.nextMilestone;
  const missionDef = LEVEL_DEFINITIONS.find(l => l.level === currentLevel) ?? LEVEL_DEFINITIONS[LEVEL_DEFINITIONS.length - 1];
  const allMissionsDone = currentLevel > LEVEL_DEFINITIONS.length;
  const missionLockedByLevel = !isSandboxMode && !allMissionsDone && missionDef.level > snap.level;
  const metricSnap = { fleet, routes, hubs, monthlyReports, airline, totalPassengersAllTime, cash };

  return (
    <>
      <Card glow="blue">
        <CardHeader>
          <CardTitle icon={<Award className="w-4 h-4 text-sky-400" />}>
            <span className="font-mono tracking-wide">
              LEVEL {snap.level}{snap.isMaxLevel ? ' · MAX' : ''}
            </span>
          </CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            {isSandboxMode && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-900/30 border border-purple-700/50 text-purple-300">
                SANDBOX
              </span>
            )}
            <span className={cn('px-2.5 py-0.5 rounded-full text-[11px] font-semibold border', bracket.cls)}>
              {isId ? bracket.labelId : bracket.labelEn}
            </span>
            <Button size="xs" variant="outline" onClick={() => setShowMilestones(true)}>
              {isId ? 'Roadmap Level 1–50' : 'Level 1–50 Roadmap'} <ChevronRight className="w-3 h-3" />
            </Button>
          </div>
        </CardHeader>

        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            {/* XP Bar & Numbers */}
            <div className="lg:col-span-7 space-y-2">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-mono text-sm font-bold text-slate-100">
                  {snap.isMaxLevel
                    ? `${snap.totalXpEarned.toLocaleString()} XP Total (${isId ? 'Level Maksimal' : 'Max Level'})`
                    : `${snap.currentXp.toLocaleString()} / ${snap.requiredXp.toLocaleString()} XP`}
                </span>
                <span className="font-mono font-semibold text-sky-400">
                  {snap.percent}%
                </span>
              </div>

              <ProgressBar
                value={snap.percent}
                size="md"
                color={snap.isMaxLevel ? 'amber' : 'blue'}
              />

              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {snap.isMaxLevel
                    ? (isId ? 'Level 50 tercapai — XP tetap terakumulasi' : 'Max Level 50 reached — bonus XP continues accumulating')
                    : `${isId ? 'Level Berikutnya' : 'Next Level'}: ${snap.level + 1}`}
                </span>
                <span className="font-mono text-slate-500">
                  {isId ? 'Total XP' : 'Lifetime XP'}: {snap.totalXpEarned.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Next Milestone Unlock Preview */}
            <div className="lg:col-span-5 bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-3.5">
              {nextMilestone ? (
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-900/30 border border-blue-700/40 flex items-center justify-center shrink-0">
                    {isSandboxMode ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Lock className="w-4 h-4 text-amber-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {isId ? `Buka Fitur di Level ${nextMilestone.level}` : `Next Unlock · Level ${nextMilestone.level}`}
                    </p>
                    <p className="text-xs font-bold text-slate-100 mt-0.5">
                      {isId ? nextMilestone.titleId : nextMilestone.title}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {isId ? nextMilestone.descriptionId : nextMilestone.description}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-amber-300">
                      {isId ? 'Semua Milestone Terbuka!' : 'All Milestones Unlocked!'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {isId ? 'Anda telah mencapai puncak Aviation Empire (Level 50).' : 'You have reached Aviation Empire apex status (Level 50).'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Unified Active Career Mission / Objective */}
          <div className="pt-3 border-t border-[#1e293b] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold text-slate-100">
                  {allMissionsDone
                    ? (isId ? 'Semua 30 Misi Karir Selesai!' : 'All 30 Career Missions Completed!')
                    : `${isId ? 'Misi Karir' : 'Career Mission'} #${missionDef.level}: ${missionDef.title}`}
                </span>
                {missionLockedByLevel && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-900/30 border border-amber-700/40 text-amber-300">
                    {isId ? `Buka di Lv ${missionDef.level}` : `Unlocks at Lv ${missionDef.level}`}
                  </span>
                )}
              </div>
              {!allMissionsDone && (
                <div className="flex items-center gap-1.5 bg-amber-900/20 border border-amber-700/30 rounded-lg px-2.5 py-1 text-[11px]">
                  <Gift className="w-3 h-3 text-amber-400" />
                  <span className="text-amber-200 font-semibold">
                    +{formatCurrency(missionDef.rewardCash, 'USD', true)} · +{XP_REWARDS.careerObjectiveBonus} XP
                  </span>
                </div>
              )}
            </div>
            {!allMissionsDone && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {missionDef.objectives.map((obj, idx) => {
                  const curVal = getLevelMetricValue(obj.metric, metricSnap, companyValuation);
                  const done = curVal >= obj.target;
                  const fmtVal = (v: number) =>
                    obj.metric === 'monthly_revenue' || obj.metric === 'company_valuation'
                      ? formatCurrency(v, 'USD', true)
                      : Math.round(v).toLocaleString();
                  return (
                    <div
                      key={idx}
                      className={cn(
                        'rounded-xl border p-2.5',
                        done ? 'bg-emerald-900/15 border-emerald-700/40' : 'bg-[#0a0f1e] border-[#1e293b]'
                      )}
                    >
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className={cn('font-medium flex items-center gap-1', done ? 'text-emerald-300' : 'text-slate-300')}>
                          {done && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                          {obj.label}
                        </span>
                        <span className="font-mono text-slate-400">
                          {fmtVal(Math.min(curVal, obj.target))} / {fmtVal(obj.target)}
                        </span>
                      </div>
                      <ProgressBar value={Math.min(100, (curVal / obj.target) * 100)} size="sm" color={done ? 'green' : 'blue'} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      <Modal
        isOpen={showMilestones}
        onClose={() => setShowMilestones(false)}
        title={isId ? `Progres Level Pemain (Lv ${snap.level}/${MAX_PLAYER_LEVEL})` : `Player Progression & Feature Unlocks (Lv ${snap.level}/${MAX_PLAYER_LEVEL})`}
        size="xl"
      >
        <div className="space-y-4">
          <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-3.5 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-slate-200">{isId ? 'Sumber XP:' : 'XP Sources:'}</strong>{' '}
              {isId
                ? `Terbang (+${XP_REWARDS.flightCompleted}/penerbangan), Rute Baru (+${XP_REWARDS.newUniqueRoute}), Tujuan Baru (+${XP_REWARDS.newDestinationAirport}), Armada Baru (+${XP_REWARDS.fleetUnitExpansion}), Profit Harian/Bulanan, Kepuasan Penumpang.`
                : `Flights (+${XP_REWARDS.flightCompleted}/flight), New Routes (+${XP_REWARDS.newUniqueRoute}), Destinations (+${XP_REWARDS.newDestinationAirport}), Fleet Expansion (+${XP_REWARDS.fleetUnitExpansion}), Profitable Ops & Objectives.`}
            </span>
            <span className="font-mono text-sky-400">
              {snap.isMaxLevel ? 'MAX' : `${snap.currentXp}/${getXpRequiredForNextLevel(snap.level)} XP`}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
            {PROGRESSION_MILESTONES.map((m) => {
              const unlocked = isSandboxMode || snap.level >= m.level;
              return (
                <div
                  key={m.feature}
                  className={cn(
                    'rounded-xl border p-3.5 flex items-start gap-3',
                    unlocked
                      ? 'bg-emerald-950/20 border-emerald-700/40'
                      : 'bg-[#0a0f1e] border-[#1e293b] opacity-80'
                  )}
                >
                  <div
                    className={cn(
                      'w-9 h-9 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 border',
                      unlocked
                        ? 'bg-emerald-900/30 border-emerald-600/50 text-emerald-300'
                        : 'bg-[#111827] border-[#1e293b] text-slate-400'
                    )}
                  >
                    Lv.{m.level}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-100">
                        {isId ? m.titleId : m.title}
                      </p>
                      {unlocked ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {isId ? m.descriptionId : m.description}
                    </p>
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
