'use client';
// src/components/dashboard/StageProgress.tsx
import { CheckCircle2, Circle, Lock } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { STAGE_REQUIREMENTS } from '../../data/gameConfig';
import { useGameStore } from '../../store/gameStore';
import { useRoutes } from '../../hooks/useRoutes';
import { useFleet } from '../../hooks/useFleet';
import { useFinancials } from '../../hooks/useFinancials';
import { formatCurrency } from '../../lib/utils';
import { cn } from '../../lib/utils';
import type { GameStage } from '../../types';
import { useTranslation } from '../../lib/i18n';

const STAGE_ORDER: GameStage[] = ['startup', 'regional', 'national', 'international', 'global'];

export function StageProgress({ currentStage }: { currentStage: GameStage }) {
  const { t } = useTranslation();
  const { routes, stats: routeStats } = useRoutes();
  const { stats: fleetStats } = useFleet();
  const { totalRevenue } = useFinancials();

  const currentIdx = STAGE_ORDER.indexOf(currentStage);

  const nextStageReq = STAGE_REQUIREMENTS[currentIdx + 1];

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{t('stageProgress')}</CardTitle>
      </CardHeader>
      <CardBody className="space-y-3 p-4">
        {STAGE_REQUIREMENTS.map((stage, i) => {
          const idx = STAGE_ORDER.indexOf(stage.stage);
          const isCompleted = idx < currentIdx;
          const isCurrent = idx === currentIdx;
          const isLocked = idx > currentIdx;
          return (
            <div
              key={stage.stage}
              className={cn(
                'flex items-center gap-3 p-3 rounded-lg border transition-all',
                isCompleted ? 'bg-emerald-900/15 border-emerald-800/30' :
                  isCurrent ? 'bg-blue-900/20 border-blue-700/50' :
                    'bg-transparent border-transparent opacity-40'
              )}
            >
              <div className="shrink-0">
                {isCompleted ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                ) : isCurrent ? (
                  <div className="w-5 h-5 rounded-full border-2 border-blue-500 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                  </div>
                ) : (
                  <Lock className="w-5 h-5 text-slate-700" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-base">{stage.icon}</span>
                  <p className={cn('text-xs font-semibold',
                    isCompleted ? 'text-emerald-400' :
                      isCurrent ? 'text-blue-300' : 'text-slate-600'
                  )}>{stage.label}</p>
                </div>
                {isCurrent && nextStageReq && (
                  <div className="mt-1.5 space-y-0.5">
                    <ProgressLine
                      label="Routes"
                      current={routeStats.active}
                      target={nextStageReq.minRoutes}
                    />
                    <ProgressLine
                      label="Fleet"
                      current={fleetStats.total}
                      target={nextStageReq.minFleet}
                    />
                    <ProgressLine
                      label="Revenue"
                      current={totalRevenue}
                      target={nextStageReq.minMonthlyRevenue}
                      format={(v) => formatCurrency(v, 'USD', true)}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </CardBody>
    </Card>
  );
}

function ProgressLine({
  label, current, target, format,
}: {
  label: string; current: number; target: number; format?: (v: number) => string;
}) {
  if (target === 0) return null;
  const pct = Math.min(100, (current / target) * 100);
  const done = current >= target;
  const f = format ?? ((v) => String(v));
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-slate-500 w-14">{label}</span>
      <div className="flex-1 h-1 bg-[#1e293b] rounded-full overflow-hidden">
        <div
          className={cn('h-full rounded-full', done ? 'bg-emerald-500' : 'bg-blue-500')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={cn('w-20 text-right font-mono', done ? 'text-emerald-400' : 'text-slate-400')}>
        {f(current)}/{f(target)}
      </span>
    </div>
  );
}
