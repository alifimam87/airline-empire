'use client';
// src/components/screens/DashboardScreen.tsx
import {
  DollarSign,
  Plane,
  TrendingUp,
  Users,
  Fuel,
  ArrowRight,
  Plus,
  Compass,
  Globe2,
} from 'lucide-react';
import { StatCard } from '../ui/StatCard';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { RevenueChart } from '../dashboard/RevenueChart';
import { LoadFactorChart } from '../dashboard/LoadFactorChart';
import { RecentActivity } from '../dashboard/RecentActivity';
import { StageProgress } from '../dashboard/StageProgress';
import { PlayerLevelCard } from '../dashboard/PlayerLevelCard';
import { LevelProgressCard } from '../dashboard/LevelProgressCard';
import { RouteNetworkPreview } from '../dashboard/RouteNetworkPreview';
import { useFinancials } from '../../hooks/useFinancials';
import { useFleet } from '../../hooks/useFleet';
import { useRoutes } from '../../hooks/useRoutes';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../ui/Button';
import { useTranslation } from '../../lib/i18n';

export function DashboardScreen() {
  const { t, language } = useTranslation();
  const isId = language === 'id';
  const {
    netProfit,
    revenueChange,
    profitChange,
    revenueFormatted,
    expensesFormatted,
    profitFormatted,
    totalRevenue,
    totalExpenses,
    chartData,
  } = useFinancials();
  const { stats: fleetStats } = useFleet();
  const { routes, stats: routeStats } = useRoutes();
  const gameStage = useGameStore((s) => s.gameStage);
  const airline = useGameStore((s) => s.airline);
  const activeScenario = useGameStore((s) => s.activeScenario);
  const monthlyReports = useGameStore((s) => s.monthlyReports);
  const acc = useGameStore((s) => s.currentMonthAccumulator);
  const setView = useUIStore((s) => s.setView);
  const openModal = useUIStore((s) => s.openModal);
  const startOpenRouteFrom = useUIStore((s) => s.startOpenRouteFrom);
  const theme = useUIStore((s) => s.theme);
  const isLight = theme === 'light';
  const user = useAuthStore((s) => s.user);

  const estMonthlyPax = useGameStore((s) => {
    const activeSum = s.routes
      .filter(r => r.status === 'active')
      .reduce((sum, r) => sum + (r.monthlyPassengers || Math.round(r.dailyDemand * 30 * r.loadFactor)), 0);
    return Math.max(activeSum, s.currentMonthAccumulator.passengersCarried);
  });

  const revSeries = chartData.length >= 2
    ? chartData.map(d => d.revenue)
    : [Math.round(totalRevenue * 0.65), Math.round(totalRevenue * 0.78), Math.round(totalRevenue * 0.9), Math.round(totalRevenue)];

  const paxSeries = monthlyReports.length >= 2
    ? monthlyReports.slice(-8).map(m => m.passengersCarried)
    : [Math.round(estMonthlyPax * 0.6), Math.round(estMonthlyPax * 0.75), Math.round(estMonthlyPax * 0.88), estMonthlyPax];

  const expSeries = chartData.length >= 2
    ? chartData.map(d => d.expenses)
    : [Math.round(totalExpenses * 0.85), Math.round(totalExpenses * 0.92), Math.round(totalExpenses * 0.96), Math.round(totalExpenses)];

  const profitSeries = chartData.length >= 2
    ? chartData.map(d => d.profit)
    : [Math.round(netProfit * 0.55), Math.round(netProfit * 0.72), Math.round(netProfit * 0.86), Math.round(netProfit)];

  const fuelCostCurrent = acc.fuelExpense > 0 ? acc.fuelExpense : routes.reduce((s, r) => s + r.monthlyFuelCost, 0);
  const managerDisplayName = user?.name?.split(' ')[0] || airline?.name || 'Manager';

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-[1600px] mx-auto">
      {/* Hero Welcome Banner (Theme-aware Light / Dark frosted overlay) */}
      <div
        className={`${isLight ? '' : 'photo-card-dark'} relative rounded-2xl border border-[#1E2D4F] overflow-hidden min-h-[168px] flex flex-col justify-center p-5 sm:p-7 ${isLight ? 'shadow-[0_12px_32px_rgba(15,23,42,0.08)]' : 'shadow-[0_18px_50px_rgba(3,9,24,0.6)]'}`}
        style={{
          backgroundImage: "url('/images/dashboard-banner.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center right',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: isLight
              ? 'linear-gradient(90deg, rgba(255,255,255,0.97) 0%, rgba(239,246,255,0.90) 46%, rgba(219,234,254,0.45) 78%, rgba(219,234,254,0.16) 100%)'
              : 'linear-gradient(90deg, rgba(8,17,38,0.96) 0%, rgba(8,17,38,0.88) 42%, rgba(8,17,38,0.35) 75%, rgba(8,17,38,0.18) 100%)',
          }}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <p className={`text-[11px] font-bold uppercase tracking-[0.22em] ${isLight ? 'text-amber-600' : 'text-[#FBBF24] photo-card-gold'}`}>
              {airline?.name ?? 'AIRLINE EMPIRE'} · {airline?.hubIata ?? 'HUB'}
            </p>
            <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isLight ? 'text-slate-900' : 'text-white photo-card-ink'}`}>
              {isId ? 'Selamat Datang, ' : 'Welcome Back, '}
              <span className={isLight ? 'text-blue-600' : 'text-[#60A5FA] photo-card-sky'}>{managerDisplayName}!</span>
            </h1>
            <p className={`text-xs sm:text-sm ${isLight ? 'text-slate-600' : 'text-slate-300 photo-card-muted'}`}>
              {isId
                ? `Maskapai Anda mengoperasikan ${fleetStats.total} pesawat di ${routeStats.active} rute aktif dengan rata-rata Load Factor ${Math.round(routeStats.avgLoadFactor * 100)}%.`
                : `Your fleet of ${fleetStats.total} aircraft is flying ${routeStats.active} active routes at ${Math.round(routeStats.avgLoadFactor * 100)}% avg load factor.`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {fleetStats.total === 0 ? (
              <Button size="sm" onClick={() => setView('fleet')} className="bg-gradient-to-r from-[#1E4ED8] to-[#2563EB]">
                <Plus className="w-4 h-4" /> {t('acquireFirstBtn')}
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => (airline ? startOpenRouteFrom(airline.hubIata) : openModal('openRoute'))}
                className="bg-gradient-to-r from-[#1E4ED8] to-[#2563EB] shadow-[0_8px_24px_rgba(37,99,235,0.4)]"
              >
                <Compass className="w-4 h-4" />
                {routeStats.active === 0 ? `${t('openFirstRouteBtn')} (${airline?.hubIata ?? ''})` : (isId ? 'Buka Rute Baru' : 'Open New Route')}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Active World Scenario Banner */}
      {activeScenario && (
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            activeScenario.severity === 'positive'
              ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
              : activeScenario.severity === 'negative'
                ? 'bg-rose-950/35 border-rose-500/40 text-rose-200'
                : 'bg-amber-950/35 border-amber-500/40 text-amber-200'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
              <Globe2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider opacity-80">
                  {isId ? 'Skenario Dunia Aktif' : 'Active World Scenario'}
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-black/25 border border-white/10">
                  {activeScenario.daysRemaining}/{activeScenario.totalDays} {isId ? 'hari tersisa' : 'days left'}
                </span>
              </div>
              <p className="text-sm font-bold text-white mt-0.5">
                {isId ? activeScenario.titleId : activeScenario.titleEn}
              </p>
              <p className="text-xs opacity-90 mt-0.5">
                {isId ? activeScenario.descriptionId : activeScenario.descriptionEn}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap shrink-0 text-[11px] font-mono">
            <span className="px-2.5 py-1 rounded-lg bg-black/25 border border-white/10">
              Demand {activeScenario.demandMultiplier >= 1 ? '+' : ''}{Math.round((activeScenario.demandMultiplier - 1) * 100)}%
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-black/25 border border-white/10">
              Avtur {activeScenario.fuelMultiplier >= 1 ? '+' : ''}{Math.round((activeScenario.fuelMultiplier - 1) * 100)}%
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-black/25 border border-white/10">
              Biaya {activeScenario.costMultiplier >= 1 ? '+' : ''}{Math.round((activeScenario.costMultiplier - 1) * 100)}%
            </span>
          </div>
        </div>
      )}

      {/* 4 Primary Moodboard KPI Cards with Mini Sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label={isId ? 'Total Pendapatan / Bln' : t('kpiRevenue')}
          value={revenueFormatted}
          change={revenueChange}
          icon={<TrendingUp className="w-5 h-5 text-[#60A5FA]" />}
          iconBg="bg-[#1E4ED8]/25 border border-[#3B82F6]/35"
          sparkline={revSeries}
          sparklineColor="#3B82F6"
        />
        <StatCard
          label={isId ? 'Total Penumpang / Bln' : 'Total Passengers / mo'}
          value={estMonthlyPax.toLocaleString()}
          icon={<Users className="w-5 h-5 text-emerald-400" />}
          iconBg="bg-emerald-950/60 border border-emerald-500/35"
          sparkline={paxSeries}
          sparklineColor="#10B981"
        />
        <StatCard
          label={isId ? 'Biaya Operasional (Avtur)' : 'Expenses (Fuel)'}
          value={expensesFormatted}
          icon={<Fuel className="w-5 h-5 text-purple-400" />}
          iconBg="bg-purple-950/60 border border-purple-500/35"
          sparkline={expSeries}
          sparklineColor="#A855F7"
        />
        <StatCard
          label={isId ? 'Laba Bersih / Bln' : t('kpiNetProfit')}
          value={profitFormatted}
          change={profitChange}
          valueColor={netProfit >= 0 ? 'text-[#FBBF24]' : 'text-red-400'}
          icon={<DollarSign className="w-5 h-5 text-[#FBBF24]" />}
          iconBg="bg-amber-950/60 border border-[#FBBF24]/35"
          sparkline={profitSeries}
          sparklineColor={netProfit >= 0 ? '#FBBF24' : '#EF4444'}
        />
      </div>

      {/* Performance Overview + Route Network Map */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7">
          <RevenueChart />
        </div>
        <div className="xl:col-span-5">
          <RouteNetworkPreview />
        </div>
      </div>

      {/* Bottom Bento Trio: Fleet Overview + Latest Activity + Expand Your Network */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Fleet Overview Visual Card */}
        <Card className="lg:col-span-5 overflow-hidden flex flex-col">
          <CardHeader>
            <CardTitle icon={<Plane className="w-4 h-4 text-[#60A5FA]" />}>
              {isId ? 'Ringkasan Armada' : 'Fleet Overview'}
            </CardTitle>
            <button
              type="button"
              onClick={() => setView('fleet')}
              className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#14203B] border border-[#1E2D4F] text-slate-200 hover:border-[#3B82F6] hover:text-[#60A5FA] inline-flex items-center gap-1 transition-colors"
            >
              <span>{isId ? 'Lihat Armada' : 'View Fleet'}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </CardHeader>
          <CardBody className="p-4 flex-1 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div
              className={`${isLight ? '' : 'photo-card-dark'} sm:col-span-7 h-36 sm:h-40 rounded-xl border border-[#1E2D4F] relative overflow-hidden`}
              style={{
                backgroundImage: "url('/images/fleet-airliner.jpg')",
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <div className={`absolute inset-0 bg-gradient-to-t ${isLight ? 'from-white/95 via-white/25 to-transparent' : 'from-[#081126]/85 via-transparent to-transparent'}`} />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs">
                <span className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white photo-card-ink'}`}>
                  {fleetStats.totalSeats.toLocaleString()} {isId ? 'Total Kursi' : 'Total Seats'}
                </span>
                <span className={`font-mono font-bold ${isLight ? 'text-amber-600' : 'text-[#FBBF24] photo-card-gold'}`}>
                  {Math.round(fleetStats.avgCondition * 100)}% Cond
                </span>
              </div>
            </div>

            <div className="sm:col-span-5 space-y-2.5 text-xs">
              <div className="bg-[#081126]/80 border border-[#1E2D4F] rounded-xl px-3 py-2 flex justify-between items-center">
                <span className="text-slate-400">{isId ? 'Total Pesawat' : 'Total Aircraft'}</span>
                <span className="font-mono font-extrabold text-base text-slate-100">{fleetStats.total}</span>
              </div>
              <div className="bg-[#081126]/80 border border-[#1E2D4F] rounded-xl px-3 py-2 flex justify-between items-center">
                <span className="text-slate-400">{isId ? 'Armada Aktif' : 'Active Fleet'}</span>
                <span className="font-mono font-bold text-sm text-emerald-400">{fleetStats.active}</span>
              </div>
              <div className="bg-[#081126]/80 border border-[#1E2D4F] rounded-xl px-3 py-2 flex justify-between items-center">
                <span className="text-slate-400">{isId ? 'Idle / Perawatan' : 'Idle / Maint.'}</span>
                <span className="font-mono font-bold text-sm text-[#FBBF24]">{fleetStats.idle + fleetStats.maintenance}</span>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Latest Activity */}
        <div className="lg:col-span-4">
          <RecentActivity />
        </div>

        {/* Expand Your Network Terminal Card */}
        <div
          className={`${isLight ? '' : 'photo-card-dark'} lg:col-span-3 rounded-2xl border border-[#1E2D4F] overflow-hidden relative min-h-[220px] flex flex-col justify-end p-5 ${isLight ? 'shadow-[0_8px_24px_rgba(15,23,42,0.08)]' : 'shadow-[0_14px_40px_rgba(3,9,24,0.45)]'}`}
          style={{
            backgroundImage: "url('/images/airport-terminal.jpg')",
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: isLight
                ? 'linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(248,250,252,0.88) 58%, rgba(255,255,255,0.98) 100%)'
                : 'linear-gradient(180deg, rgba(8,17,38,0.2) 0%, rgba(8,17,38,0.85) 62%, rgba(8,17,38,0.96) 100%)',
            }}
          />
          <div className="relative z-10 space-y-2.5">
            <h3 className={`text-base font-extrabold leading-tight ${isLight ? 'text-slate-900' : 'text-white photo-card-ink'}`}>
              {isId ? 'Perluas Jaringan Anda' : 'Expand Your Network'}
            </h3>
            <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-300 photo-card-muted'}`}>
              {isId
                ? 'Hubungkan lebih banyak kota dunia dan perkuat rute penghubung dari Hub Anda.'
                : 'Connect more cities and grow your global airline empire.'}
            </p>
            <button
              type="button"
              onClick={() => (airline ? startOpenRouteFrom(airline.hubIata) : setView('routes'))}
              className="w-full py-2.5 px-4 rounded-xl bg-[#FBBF24] hover:bg-[#F59E0B] text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-[0_8px_22px_rgba(251,191,36,0.35)] transition-all"
            >
              <span>{isId ? 'Mulai Ekspansi' : 'Start Expansion'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Progression, Load Factor & Stage Details */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2">
          <PlayerLevelCard />
        </div>
        <div>
          <LoadFactorChart />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2">
          <LevelProgressCard />
        </div>
        <div>
          <StageProgress currentStage={gameStage} />
        </div>
      </div>
    </div>
  );
}

export default DashboardScreen;
