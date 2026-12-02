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
import { useAuthStore } from '../../store/authStore';
import { useFinancials } from '../../hooks/useFinancials';
import { formatCurrency } from '../../lib/utils';
import { STAGE_REQUIREMENTS } from '../../data/gameConfig';
import { getLevelProgressSnapshot } from '../../engine/LevelSystem';
import { useTranslation } from '../../lib/i18n';

interface SidebarProps {
  activeScreen: ActiveView;
  onNavigate: (s: ActiveView) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export default function Sidebar({ activeScreen, onNavigate, mobileOpen = false, onCloseMobile }: SidebarProps) {
  const { t, language } = useTranslation();
  const isId = language === 'id';
  const airline = useGameStore((s) => s.airline);
  const fleet = useGameStore((s) => s.fleet);
  const routes = useGameStore((s) => s.routes);
  const competitors = useGameStore((s) => s.competitors);
  const gameStage = useGameStore((s) => s.gameStage);
  const playerLevel = useGameStore((s) => s.playerLevel ?? 1);
  const playerXp = useGameStore((s) => s.playerXp ?? 0);
  const totalXpEarned = useGameStore((s) => s.totalXpEarned ?? 0);
  const cash = useGameStore((s) => s.cash);
  const user = useAuthStore((s) => s.user);
  const localAvatarUrl = useAuthStore((s) => s.localAvatarUrl);
  const avatarUrl = user?.avatarUrl || localAvatarUrl;
  const { netProfit } = useFinancials();

  const levelSnap = getLevelProgressSnapshot(playerLevel, playerXp, totalXpEarned);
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
    <aside className="w-[260px] flex-shrink-0 h-full flex flex-col bg-[#0A1328] border-r border-[#1E2D4F] relative overflow-hidden">
      <div
        className="absolute top-0 left-0 right-0 h-44 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(37,99,235,0.18) 0%, transparent 72%)' }}
      />

      {/* Brand + CEO Profile + Level Bar */}
      <div className="relative px-4 pt-5 pb-4 border-b border-[#1E2D4F] space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-white font-bold text-sm shadow-[0_8px_22px_rgba(30,78,216,0.45)] border border-white/15 overflow-hidden"
              style={{ background: `linear-gradient(135deg, ${airline?.logoColor ?? '#2563EB'}, #1E4ED8)` }}
            >
              {airline?.logoUrl ? (
                <img src={airline.logoUrl} alt={airline.name} className="w-full h-full object-cover" />
              ) : (
                airline?.iataCode ?? 'AE'
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-[#f1f5f9] font-extrabold text-sm tracking-tight truncate leading-tight">
                {airline?.name ?? 'AIRLINE EMPIRE'}
              </h1>
              <p className="text-[#94a3b8] text-[11px] mt-0.5 truncate flex items-center gap-1.5">
                {avatarUrl && (
                  <img src={avatarUrl} alt="CEO" className="w-3.5 h-3.5 rounded-full object-cover border border-white/20 shrink-0" />
                )}
                <span className="truncate">
                  {user ? `${user.name.split(' ')[0]} · CEO` : `CEO · Hub ${airline?.hubIata ?? '—'}`}
                </span>
              </p>
            </div>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#172546]"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Level & Stage Pill Bar */}
        <div className="rounded-xl bg-[#0F1B36]/90 border border-[#1E2D4F] p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24]" />
              Level {levelSnap.level}
            </span>
            <span className="font-mono font-bold text-[#60A5FA]">{levelSnap.percent}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#081126] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#1E4ED8] via-[#3B82F6] to-[#60A5FA] transition-all duration-300"
              style={{ width: `${Math.max(4, levelSnap.percent)}%` }}
            />
          </div>
          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider truncate">
            {stageLabel}
          </p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-3.5 space-y-1">
        <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-[#64748b]">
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
                w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold
                group relative transition-all duration-150
                ${
                  active
                    ? 'bg-gradient-to-r from-[#1E4ED8] to-[#2563EB] text-white shadow-[0_6px_18px_rgba(37,99,235,0.38)]'
                    : 'text-[#94a3b8] hover:bg-[#14203B] hover:text-[#f1f5f9]'
                }
              `}
            >
              <Icon
                className={`w-4 h-4 flex-shrink-0 ${active ? 'text-white' : 'text-[#64748b] group-hover:text-[#60A5FA]'}`}
                strokeWidth={active ? 2.4 : 2}
              />
              <span className="flex-1 text-left truncate">{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center ${
                    active ? 'bg-white/20 text-white' : 'bg-[#14203B] text-[#94a3b8]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
              {active && <ChevronRight className="w-3.5 h-3.5 text-white/80" />}
            </button>
          );
        })}
      </nav>

      {/* Cash Footer with Sparkline */}
      <div className="px-4 py-3.5 border-t border-[#1E2D4F]">
        <div className="rounded-xl p-3.5 bg-[#0F1B36]/90 border border-[#1E2D4F] relative overflow-hidden">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#64748b] mb-0.5">
                {isId ? 'Total Saldo' : t('cashBalance')}
              </p>
              <p className={`text-lg font-extrabold font-mono tracking-tight ${cash >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {formatCurrency(cash, 'USD', true)}
              </p>
            </div>
            <span className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded ${netProfit >= 0 ? 'bg-emerald-950/60 text-emerald-400' : 'bg-red-950/60 text-red-400'}`}>
              {netProfit >= 0 ? '+' : ''}{formatCurrency(netProfit, 'USD', true)}
            </span>
          </div>
          <svg viewBox="0 0 180 26" className="w-full h-6 mt-1.5 overflow-visible">
            <path
              d={netProfit >= 0 ? 'M0,22 Q35,18 65,19 T120,10 T180,3' : 'M0,6 Q40,10 80,14 T135,19 T180,23'}
              fill="none"
              stroke={netProfit >= 0 ? '#34d399' : '#f87171'}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:flex h-full flex-shrink-0">
        {sidebarContent}
      </div>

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
