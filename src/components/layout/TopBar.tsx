'use client';
// src/components/layout/TopBar.tsx
import { useState, useEffect } from 'react';
import {
  Bell,
  Settings,
  Pause,
  Play,
  SkipForward,
  PlusCircle,
  Save,
  Fuel,
  TrendingUp,
  Sun,
  Moon,
  Languages,
  UserCircle2,
  Menu,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';
import { useTranslation } from '../../lib/i18n';
import { useSimulation } from '../../hooks/useSimulation';
import { useFinancials } from '../../hooks/useFinancials';
import { formatCurrency } from '../../lib/utils';
import { formatClockTime, sampleDayFraction } from '../../lib/simClock';
import { STAGE_REQUIREMENTS, GAME_CONFIG } from '../../data/gameConfig';
import type { GameSpeed } from '../../types';

interface TopBarProps {
  unreadNotifications: number;
  onToggleNotifications: () => void;
  onOpenSaveLoad: () => void;
  onNewGame: () => void;
  onOpenMobileMenu?: () => void;
}

const SPEED_OPTIONS: { value: GameSpeed; label: string }[] = [
  { value: 1, label: '1×' },
  { value: 2, label: '2×' },
  { value: 4, label: '4×' },
  { value: 8, label: '8×' },
];

export default function TopBar({
  unreadNotifications,
  onToggleNotifications,
  onOpenSaveLoad,
  onNewGame,
  onOpenMobileMenu,
}: TopBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const airline = useGameStore((s) => s.airline);
  const gameStage = useGameStore((s) => s.gameStage);
  const playerLevel = useGameStore((s) => s.playerLevel ?? 1);
  const cash = useGameStore((s) => s.cash);
  const fuelPrice = useGameStore((s) => s.fuelPrice);
  const economyIndex = useGameStore((s) => s.economyIndex);
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const user = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const { t, language, toggleLanguage } = useTranslation();

  const { isPaused, gameSpeed, gameDate, togglePause, setSpeed, stepDay } = useSimulation();
  const { netProfit } = useFinancials();

  const secondsPerDay = GAME_CONFIG.realSecondsPerGameDay / gameSpeed;
  const [dayFrac, setDayFrac] = useState(0);
  const dateKey = gameDate.toISOString().slice(0, 10);
  const isRunning = useGameStore((s) => s.isRunning);

  useEffect(() => {
    setDayFrac(0);
  }, [dateKey]);

  useEffect(() => {
    const id = setInterval(() => {
      setDayFrac(sampleDayFraction(isPaused, isRunning, gameSpeed, GAME_CONFIG.realSecondsPerGameDay));
    }, 100);
    return () => clearInterval(id);
  }, [isPaused, isRunning, gameSpeed]);

  const elapsedSec = dayFrac * secondsPerDay;
  const dayPct = Math.min(100, Math.round(dayFrac * 100));
  const liveClock = formatClockTime(dayFrac);

  const stageLabel = STAGE_REQUIREMENTS.find(s => s.stage === gameStage)?.label ?? 'Startup';
  const formattedDate = gameDate.toLocaleDateString(language === 'id' ? 'id-ID' : 'en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const compactDate = gameDate.toLocaleDateString(language === 'id' ? 'id-ID' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });

  return (
    <header className="h-[56px] sm:h-[60px] flex items-center px-2.5 sm:px-5 gap-2 sm:gap-4 flex-shrink-0 bg-[#0d1529]/90 border-b border-[#1e293b] backdrop-blur-md relative z-20">
      {/* MOBILE MENU BUTTON */}
      {onOpenMobileMenu && (
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden flex items-center justify-center w-9 h-9 rounded-lg bg-[#1a2235] border border-[#1e293b] text-slate-300 hover:text-white shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-4 h-4" />
        </button>
      )}

      {/* LEFT: Fuel & Macro indicators */}
      <div className="hidden xl:flex items-center gap-3 flex-shrink-0">
        <div>
          <h2 className="text-[#e2e8f0] font-semibold text-sm leading-tight truncate max-w-[160px]">{airline?.name}</h2>
          <p className="text-[#64748b] text-xs">{stageLabel} · Lv.{playerLevel}/50</p>
        </div>
        <div className="h-5 w-px bg-[#1e293b]" />
        <div className="flex items-center gap-1.5 text-xs bg-[#111827] border border-[#1e293b] px-2.5 py-1 rounded-lg">
          <Fuel className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-slate-400">Jet-A1:</span>
          <span className="font-mono text-slate-200 font-semibold">${fuelPrice.toFixed(2)}/L</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs bg-[#111827] border border-[#1e293b] px-2.5 py-1 rounded-lg">
          <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-slate-400">Econ:</span>
          <span className="font-mono text-slate-200 font-semibold">{Math.round(economyIndex * 100)}%</span>
        </div>
      </div>

      {/* CENTER: Date + Speed Controls */}
      <div className="flex-1 min-w-0 flex items-center justify-start sm:justify-center gap-2 sm:gap-4">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              background: isPaused ? '#f59e0b' : '#10b981',
              boxShadow: isPaused ? '0 0 6px #f59e0b' : '0 0 6px #10b981',
            }}
          />
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="text-[#e2e8f0] text-xs sm:text-sm font-medium tabular-nums hidden md:inline">{formattedDate}</span>
              <span className="text-[#e2e8f0] text-xs font-medium tabular-nums md:hidden">{compactDate}</span>
              <span className="text-xs font-mono font-semibold text-sky-400 tabular-nums">{liveClock}</span>
              <span className="hidden sm:inline text-[10px] font-mono text-[#64748b] tabular-nums" title={language === 'id' ? 'Durasi 1 hari game' : 'Real seconds per game day'}>
                {Math.max(1, Math.ceil(secondsPerDay - elapsedSec))}s
              </span>
            </div>
            <div className="w-full h-0.5 bg-[#1e293b] rounded-full overflow-hidden mt-0.5">
              <div
                className="h-full bg-[#10b981] transition-[width] duration-100 ease-linear"
                style={{ width: `${dayPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="h-5 w-px bg-[#1e293b] hidden sm:block" />

        <div className="flex items-center gap-1">
          <button
            onClick={togglePause}
            className={`flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg border transition-all ${
              isPaused
                ? 'bg-[#f59e0b]/15 border-[#f59e0b]/50 text-[#f59e0b]'
                : 'bg-[#1a2235] border-[#2d3f5e] text-[#94a3b8] hover:text-[#e2e8f0]'
            }`}
            title={isPaused ? 'Resume Simulation' : 'Pause Simulation'}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={stepDay}
            title="Advance 1 Day"
            className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg border bg-[#1a2235] border-[#1e293b] text-[#94a3b8] hover:border-[#2d3f5e] hover:text-[#e2e8f0]"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          {SPEED_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setSpeed(opt.value)}
              title={`${GAME_CONFIG.realSecondsPerGameDay / opt.value}s / ${language === 'id' ? 'hari' : 'day'}`}
              className={`px-1.5 sm:px-2.5 h-7 sm:h-8 rounded-lg text-[11px] sm:text-xs font-bold border transition-all ${
                opt.value === 2 || opt.value === 4 ? 'hidden sm:inline-flex items-center justify-center' : ''
              } ${
                gameSpeed === opt.value && !isPaused
                  ? 'bg-[#3b82f6]/20 border-[#3b82f6]/60 text-[#3b82f6]'
                  : 'bg-[#1a2235] border-[#1e293b] text-[#64748b] hover:border-[#2d3f5e] hover:text-[#94a3b8]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT: Cash + Notifications + Settings */}
      <div className="flex items-center gap-1.5 sm:gap-3 justify-end flex-shrink-0">
        <div className="text-right hidden sm:block">
          <p className="text-[10px] text-[#64748b] uppercase tracking-wider leading-tight">
            {netProfit >= 0 ? t('profitable') : t('operatingLoss')}
          </p>
          <p className={`text-sm font-bold font-mono tabular-nums ${cash >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {formatCurrency(cash)}
          </p>
        </div>

        <div className="h-5 w-px bg-[#1e293b] hidden sm:block" />

        {/* Account / Google Link button */}
        <button
          onClick={() => openAuthModal(user ? 'account' : 'login')}
          title={user ? `${user.name} (${user.email})` : t('signInRegister')}
          className="flex items-center gap-1.5 px-2 sm:px-2.5 h-8 sm:h-9 rounded-lg bg-[#1a2235] border border-[#1e293b] text-[#94a3b8] hover:border-[#2d3f5e] hover:text-[#e2e8f0] text-xs font-medium max-w-[140px]"
        >
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.name} className="w-4 h-4 rounded-full object-cover shrink-0" />
          ) : (
            <UserCircle2 className={`w-4 h-4 shrink-0 ${user ? 'text-emerald-400' : 'text-blue-400'}`} />
          )}
          <span className="truncate hidden xl:inline">
            {user ? user.name.split(' ')[0] : t('signInRegister')}
          </span>
        </button>

        {/* Language toggle (ID / EN) */}
        <button
          onClick={toggleLanguage}
          title={language === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
          className="hidden sm:flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-[#1a2235] border border-[#1e293b] text-[#94a3b8] hover:border-[#2d3f5e] hover:text-[#e2e8f0] text-xs font-bold font-mono"
        >
          <Languages className="w-3.5 h-3.5 text-cyan-400" />
          <span>{language.toUpperCase()}</span>
        </button>

        {/* Theme toggle (Light / Dark) */}
        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? t('lightMode') : t('darkMode')}
          className="flex items-center gap-1.5 px-2 sm:px-2.5 h-8 sm:h-9 rounded-lg bg-[#1a2235] border border-[#1e293b] text-[#94a3b8] hover:border-[#2d3f5e] hover:text-[#e2e8f0] text-xs font-medium"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-500" />}
          <span className="hidden xl:inline">{theme === 'dark' ? t('lightMode') : t('darkMode')}</span>
        </button>

        <button
          onClick={onToggleNotifications}
          className="relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#1a2235] border border-[#1e293b] text-[#94a3b8] hover:border-[#2d3f5e] hover:text-[#e2e8f0]"
        >
          <Bell className="w-4 h-4" />
          {unreadNotifications > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center text-white bg-red-500">
              {unreadNotifications > 9 ? '9+' : unreadNotifications}
            </span>
          )}
        </button>

        <div className="relative">
          <button
            onClick={() => setSettingsOpen((p) => !p)}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#1a2235] border border-[#1e293b] text-[#94a3b8] hover:border-[#2d3f5e] hover:text-[#e2e8f0]"
          >
            <Settings className="w-4 h-4" />
          </button>

          {settingsOpen && (
            <div className="absolute top-10 sm:top-11 right-0 w-48 rounded-xl border border-[#1e293b] bg-[#0d1529] shadow-2xl z-50 overflow-hidden">
              <button
                onClick={toggleLanguage}
                className="sm:hidden w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#94a3b8] hover:bg-[#1a2235] hover:text-[#e2e8f0]"
              >
                <Languages className="w-4 h-4 text-cyan-400" /> Language: {language.toUpperCase()}
              </button>
              <button
                onClick={() => { onOpenSaveLoad(); setSettingsOpen(false); }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#94a3b8] hover:bg-[#1a2235] hover:text-[#e2e8f0]"
              >
                <Save className="w-4 h-4" /> {t('saveLoadGame')}
              </button>
              <button
                onClick={() => { onNewGame(); setSettingsOpen(false); }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-400 hover:bg-[#1a2235]"
              >
                <PlusCircle className="w-4 h-4" /> {t('startNewAirline')}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
