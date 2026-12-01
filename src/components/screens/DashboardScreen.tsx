'use client';
// src/components/screens/DashboardScreen.tsx
import { DollarSign, Plane, Map, TrendingUp, Activity, ArrowRight } from 'lucide-react';
import { KPIGrid } from '../dashboard/KPIGrid';
import { RevenueChart } from '../dashboard/RevenueChart';
import { LoadFactorChart } from '../dashboard/LoadFactorChart';
import { RecentActivity } from '../dashboard/RecentActivity';
import { StageProgress } from '../dashboard/StageProgress';
import { LevelProgressCard } from '../dashboard/LevelProgressCard';
import { PlayerLevelCard } from '../dashboard/PlayerLevelCard';
import { useFinancials } from '../../hooks/useFinancials';
import { useFleet } from '../../hooks/useFleet';
import { useRoutes } from '../../hooks/useRoutes';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { Button } from '../ui/Button';
import { useTranslation } from '../../lib/i18n';

export function DashboardScreen() {
  const { t } = useTranslation();
  const {
    cash,
    netProfit,
    revenueChange,
    profitChange,
    cashFormatted,
    revenueFormatted,
    expensesFormatted,
    profitFormatted,
  } = useFinancials();
  const { stats: fleetStats } = useFleet();
  const { stats: routeStats } = useRoutes();
  const gameStage = useGameStore((s) => s.gameStage);
  const airline = useGameStore((s) => s.airline);
  const setView = useUIStore((s) => s.setView);
  const startOpenRouteFrom = useUIStore((s) => s.startOpenRouteFrom);

  const kpis = [
    {
      label: t('kpiCash'),
      value: cashFormatted,
      icon: <DollarSign className="w-5 h-5" />,
      iconBg: cash >= 0 ? 'bg-emerald-900/50' : 'bg-red-900/50',
      valueColor: cash >= 0 ? 'text-emerald-400' : 'text-red-400',
    },
    {
      label: t('kpiRevenue'),
      value: revenueFormatted,
      change: revenueChange,
      icon: <TrendingUp className="w-5 h-5" />,
      iconBg: 'bg-blue-900/50',
    },
    {
      label: t('kpiExpenses'),
      value: expensesFormatted,
      icon: <Activity className="w-5 h-5" />,
      iconBg: 'bg-slate-800',
    },
    {
      label: t('kpiNetProfit'),
      value: profitFormatted,
      change: profitChange,
      icon: <DollarSign className="w-5 h-5" />,
      iconBg: netProfit >= 0 ? 'bg-emerald-900/50' : 'bg-red-900/50',
      valueColor: netProfit >= 0 ? 'text-emerald-400' : 'text-red-400',
    },
    {
      label: t('kpiFleet'),
      value: fleetStats.total,
      icon: <Plane className="w-5 h-5" />,
      iconBg: 'bg-cyan-900/50',
    },
    {
      label: t('kpiRoutes'),
      value: routeStats.active,
      icon: <Map className="w-5 h-5" />,
      iconBg: 'bg-purple-900/50',
    },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100">{t('dashTitle')}</h1>
          <p className="text-sm text-slate-500 mt-0.5">{t('dashSubtitle')} — {airline?.name ?? ''}</p>
        </div>
        <div className="flex gap-2">
          {fleetStats.total === 0 && (
            <Button size="sm" onClick={() => setView('fleet')}>
              {t('acquireFirstBtn')} <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          )}
          {fleetStats.total > 0 && routeStats.active === 0 && airline && (
            <Button size="sm" variant="success" onClick={() => startOpenRouteFrom(airline.hubIata)}>
              {t('openFirstRouteBtn')} ({airline.hubIata}) <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      <KPIGrid kpis={kpis} />

      <PlayerLevelCard />

      <LevelProgressCard />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <RevenueChart />
        </div>
        <div>
          <LoadFactorChart />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <RecentActivity />
        </div>
        <div>
          <StageProgress currentStage={gameStage} />
        </div>
      </div>
    </div>
  );
}

export default DashboardScreen;
