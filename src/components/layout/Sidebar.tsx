'use client';
// src/components/layout/Sidebar.tsx
import {
  LayoutDashboard,
  Plane,
  Map,
  CalendarClock,
  Building2,
  BarChart3,
  Globe,
  Users,
  Briefcase,
  ChevronRight,
  X,
} from 'lucide-react';
import type { ActiveView } from '../../store/uiStore';
import { useGameStore } from '../../store/gameStore';
import { useFinancials } from '../../hooks/useFinancials';
import { formatCurrency } from '../../lib/utils';
import { STAGE_REQUIREMENTS } from '../../data/gameConfig';
import { useTranslation } from '../../lib/i18n';

interface SidebarProps {
  activeScreen: ActiveView;
  onNavigate: (s: ActiveView) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export default function Sidebar({ activeScreen, onNavigate, mobileOpen = false, onCloseMobile }: SidebarProps) {
  const { t } = useTranslation();
  const airline = useGameStore((s) => s.airline);
  const fleet = useGameStore((s) => s.fleet);
  const routes = useGameStore((s) => s.routes);
  const competitors = useGameStore((s) => s.competitors);
  const gameStage = useGameStore((s) => s.gameStage);
  const playerLevel = useGameStore((s) => s.playerLevel ?? 1);
  const cash = useGameStore((s) => s.cash);
  const { netProfit } = useFinancials();

  const stageLabel = STAGE_REQUIREMENTS.find(s => s.stage === gameStage)?.label ?? 'Startup Airline';

  const NAV_ITEMS: { id: ActiveView; label: string; icon: React.ElementType; badge?: string }[] = [
    { id: 'dashboard', label: t('navDashboard'), icon: LayoutDashboard },
    { id: 'fleet', label: t('navFleet'), icon: Plane, badge: String(fleet.length) },
    { id: 'routes', label: t('navRoutes'), icon: Map, badge: String(routes.filter(r => r.status === 'active').length) },
    { id: 'flight-schedule', label: t('navSchedule'), icon: CalendarClock },
    { id: 'airports', label: t('navAirports'), icon: Building2 },
    { id: 'finance', label: t('navFinance'), icon: BarChart3 },
    { id: 'world-map', label: t('navWorldMap'), icon: Globe },
    { id: 'competitors', label: t('navCompetitors'), icon: Users, badge: String(competitors.filter(c => c.isActive).length) },
    { id: 'company', label: t('navCompany'), icon: Briefcase },
  ];

  const sidebarContent = (
    <aside className="w-[260px] flex-shrink-0 h-full flex flex-col bg-[#0d1529] border-r border-[#1e293b] relative overflow-hidden">
      <div
        className="absolute top-0 left-0 right-0 h-32 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(59,130,246,0.12) 0%, transparent 70%)' }}
      />

      {/* Airline Header */}
      <div className="relative px-5 pt-5 pb-4 border-b border-[#1e293b]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-white font-bold text-sm shadow-lg"
              style={{ background: `linear-gradient(135deg, ${airline?.logoColor ?? '#3b82f6'}, #06b6d4)` }}
            >
              {airline?.iataCode ?? 'AE'}
            </div>
            <div className="min-w-0">
              <h1 className="text-[#e2e8f0] font-bold text-sm truncate leading-tight">
                {airline?.name ?? 'Airline Empire'}
              </h1>
              <p className="text-[#64748b] text-xs mt-0.5">Hub: {airline?.hubIata ?? '—'}</p>
            </div>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2235]"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#1a2235] border border-[#2d3f5e] text-[#3b82f6]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3b82f6] animate-pulse" />
            {stageLabel}
          </span>
          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-blue-900/30 border border-blue-700/50 text-sky-300 font-mono">
            Lv.{playerLevel}/50
          </span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#475569]">
          {t('navOperations')}
        </p>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeScreen === item.id;

          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile?.();
              }}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                group relative transition-all duration-150
                ${
                  active
                    ? 'bg-[#1a2235] text-[#e2e8f0] border border-[#2d3f5e]'
                    : 'text-[#94a3b8] hover:bg-[#1a2235] hover:text-[#e2e8f0] border border-transparent'
                }
              `}
            >
              {active && (
                <span
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full"
                  style={{ background: 'linear-gradient(to bottom, #3b82f6, #06b6d4)' }}
                />
              )}
              <Icon
                className={`w-4 h-4 flex-shrink-0 ${active ? 'text-[#3b82f6]' : 'text-[#475569] group-hover:text-[#94a3b8]'}`}
                strokeWidth={active ? 2.5 : 2}
              />
              <span className="flex-1 text-left truncate">{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center ${
                    active ? 'bg-[#3b82f6]/20 text-[#3b82f6]' : 'bg-[#1e293b] text-[#64748b]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
              {active && <ChevronRight className="w-3 h-3 text-[#3b82f6]" />}
            </button>
          );
        })}
      </nav>

      {/* Cash Footer */}
      <div className="px-4 py-4 border-t border-[#1e293b]">
        <div className="rounded-xl p-3.5 bg-[#111827] border border-[#1e293b]">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#475569] mb-1">
            {t('cashBalance')}
          </p>
          <p className={`text-xl font-bold font-mono ${cash >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {formatCurrency(cash, 'USD', true)}
          </p>
          <div className={`mt-1.5 flex items-center gap-1 text-xs font-mono ${netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            <span>{netProfit >= 0 ? '▲' : '▼'}</span>
            <span>{netProfit >= 0 ? '+' : ''}{formatCurrency(netProfit, 'USD', true)}/mo</span>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:flex h-full flex-shrink-0">
        {sidebarContent}
      </div>

      {/* Mobile / Tablet slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
