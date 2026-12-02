'use client';
// src/components/screens/NewGameScreen.tsx
import { useState, useEffect } from 'react';
import {
  Plane,
  Globe,
  Building2,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Upload,
  Sun,
  Moon,
  Languages,
  UserCircle2,
  Link2,
  CheckCircle2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  LogOut,
  ShieldCheck,
  Compass,
  Award,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { AIRPORTS, searchAirports } from '../../data/airports';
import { AIRCRAFT_MODELS } from '../../data/aircraft';
import { DIFFICULTIES } from '../../data/gameConfig';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';
import { useTranslation } from '../../lib/i18n';
import { listSaveSlots, loadGameFromSlot } from '../../lib/saveGame';
import { cn, formatCurrency, getCountryFlag } from '../../lib/utils';
import type { DifficultyConfig } from '../../data/gameConfig';

const BRAND_COLORS = ['#1E4ED8', '#3B82F6', '#06B6D4', '#10B981', '#FBBF24', '#8B5CF6', '#EF4444'];

const AUTH_ERRORS: Record<'id' | 'en', Record<string, string>> = {
  id: {
    NAME_TOO_SHORT: 'Nama minimal 2 karakter.',
    INVALID_EMAIL: 'Format alamat email tidak valid.',
    PASSWORD_TOO_SHORT: 'Kata sandi minimal 6 karakter.',
    EMAIL_EXISTS: 'Email ini sudah terdaftar. Silakan masuk.',
    INVALID_CREDENTIALS: 'Email atau kata sandi salah.',
    GOOGLE_ONLY_ACCOUNT: 'Akun ini terdaftar lewat Google. Gunakan tombol Google di bawah.',
    MISSING_FIELDS: 'Mohon isi email dan kata sandi.',
    TOO_MANY_REQUESTS: 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.',
    NETWORK_ERROR: 'Koneksi ke server gagal.',
  },
  en: {
    NAME_TOO_SHORT: 'Name must be at least 2 characters.',
    INVALID_EMAIL: 'Please enter a valid email address.',
    PASSWORD_TOO_SHORT: 'Password must be at least 6 characters.',
    EMAIL_EXISTS: 'This email is already registered. Please sign in.',
    INVALID_CREDENTIALS: 'Invalid email or password.',
    GOOGLE_ONLY_ACCOUNT: 'This account uses Google Sign-In. Continue with Google below.',
    MISSING_FIELDS: 'Please enter your email and password.',
    TOO_MANY_REQUESTS: 'Too many attempts. Please wait a few minutes and try again.',
    NETWORK_ERROR: 'Network request failed.',
  },
};

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
      <path
        fill="#EA4335"
        d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
      />
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.5s.2-1.7.4-2.5L1.6 7C.6 9 0 10.6 0 12.3s.6 3.3 1.6 5l3.7-2.5z"
      />
      <path
        fill="#34A853"
        d="M12 23.5c3.2 0 6-1.1 8-2.9l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.9 7.4 23.5 12 23.5z"
      />
    </svg>
  );
}

export function NewGameScreen() {
  const { createAirline, loadSaveState } = useGameStore();
  const { theme, toggleTheme } = useUIStore();
  const { user, initialized, googleConfigured, login, register, logout, openAuthModal, loadFromCloud } = useAuthStore();
  const { t, language, toggleLanguage } = useTranslation();
  const isId = language === 'id';

  // Portal mode: 'login' | 'register' | 'launch'
  const [portalMode, setPortalMode] = useState<'login' | 'register' | 'launch'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', remember: true });
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null);

  // Airline setup wizard state
  const [step, setStep] = useState(0);
  const [airlineName, setAirlineName] = useState('');
  const [iataCode, setIataCode] = useState('');
  const [slogan, setSlogan] = useState('Connecting Worlds, Elevating Journeys');
  const [logoColor, setLogoColor] = useState('#1E4ED8');
  const [hubSearch, setHubSearch] = useState('');
  const [selectedHub, setSelectedHub] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyConfig>(DIFFICULTIES[1]);
  const [startingAircraftId, setStartingAircraftId] = useState<string>('e190');

  // Auto-open launch/career mode when already authenticated
  useEffect(() => {
    if (initialized && user && portalMode !== 'launch') {
      setPortalMode('launch');
    }
  }, [initialized, user, portalMode]);

  const saveSlots = typeof window !== 'undefined' ? listSaveSlots() : [];
  const steps = [t('stepIdentity'), t('stepHub'), t('stepDifficulty'), t('stepReview')];

  const filteredAirports = searchAirports(hubSearch, 80);
  const selectedAirport = AIRPORTS.find(a => a.iata === selectedHub);
  const starterModels = AIRCRAFT_MODELS.filter(m =>
    selectedDifficulty.id === 'sandbox'
      ? m.category === 'regional' || m.category === 'narrow-body'
      : m.category === 'regional'
  );

  const canNext = () => {
    if (step === 0) return airlineName.trim().length >= 3 && iataCode.trim().length >= 2;
    if (step === 1) return !!selectedHub;
    if (step === 2) return !!selectedDifficulty;
    return true;
  };

  const handleLaunch = () => {
    createAirline({
      name: airlineName.trim(),
      iataCode: iataCode.toUpperCase().slice(0, 3),
      slogan: slogan.trim(),
      logoColor,
      hubIata: selectedHub,
      difficulty: selectedDifficulty.id,
      startingCapital: selectedDifficulty.startingCapital,
      startingAircraftModelId: startingAircraftId || null,
    });
  };

  const handleLoadSlot = (slot: number) => {
    const data = loadGameFromSlot(slot);
    if (data) loadSaveState(data);
  };

  const mapAuthError = (code?: string) => {
    const dict = AUTH_ERRORS[language];
    return (code && dict[code]) || code || 'Error';
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg(null);
    setAuthBusy(true);
    if (portalMode === 'login') {
      const res = await login(authForm.email, authForm.password);
      setAuthBusy(false);
      if (!res.ok) {
        setAuthMsg({ type: 'error', text: mapAuthError(res.error) });
        return;
      }
      setPortalMode('launch');
    } else {
      const res = await register(authForm.name, authForm.email, authForm.password);
      setAuthBusy(false);
      if (!res.ok) {
        setAuthMsg({ type: 'error', text: mapAuthError(res.error) });
        return;
      }
      setPortalMode('launch');
    }
  };

  const handleGoogleContinue = () => {
    if (!googleConfigured) {
      openAuthModal('account');
      return;
    }
    window.location.href = '/api/auth/google?mode=login';
  };

  const isAuthScreen = portalMode === 'login' || portalMode === 'register';

  return (
    <div className="hero-aviation-portal h-[100dvh] w-full bg-[#081126] relative overflow-y-auto overflow-x-hidden flex flex-col justify-between">
      {/* Full-bleed Aviation Hero Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat pointer-events-none"
        style={{ backgroundImage: "url('/images/hero-aviation-bg.jpg')" }}
      />
      {/* Deep Midnight Navy Atmospheric Overlay */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(8, 17, 38, 0.56) 0%, rgba(8, 17, 38, 0.78) 60%, rgba(5, 10, 24, 0.92) 100%)',
        }}
      />
      {/* Subtle animated global flight nodes */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[28%] right-[16%] w-2 h-2 rounded-full bg-[#FBBF24] shadow-[0_0_16px_#FBBF24] animate-pulse" />
        <div className="absolute top-[39%] right-[24%] w-1.5 h-1.5 rounded-full bg-[#60A5FA] shadow-[0_0_12px_#60A5FA] animate-pulse" />
        <div className="absolute bottom-[28%] right-[15%] w-2.5 h-2.5 rounded-full bg-[#FBBF24] shadow-[0_0_18px_#FBBF24] animate-pulse" />
      </div>

      {/* Minimal Top Utility Bar */}
      <header className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-4 sm:pt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#0b1630]/75 border border-white/10 backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-[#FBBF24] shadow-[0_0_8px_#FBBF24]" />
          <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-200 hero-force-light-ink">
            {isId ? 'Simulasi Manajemen Maskapai Global' : 'Global Aviation Management'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {user && (
            <button
              type="button"
              onClick={() => openAuthModal('account')}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0b1630]/80 border border-white/15 hover:border-[#3B82F6] text-xs font-medium text-slate-200 hero-force-light-ink backdrop-blur-md"
            >
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="w-4 h-4 rounded-full object-cover" />
              ) : (
                <UserCircle2 className="w-4 h-4 text-[#60A5FA]" />
              )}
              <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b1630]/80 border border-white/15 hover:border-[#3B82F6] text-xs font-bold font-mono text-slate-200 hero-force-light-ink backdrop-blur-md"
          >
            <Languages className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span>{language.toUpperCase()}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b1630]/80 border border-white/15 hover:border-[#3B82F6] text-xs font-medium text-slate-200 hero-force-light-ink backdrop-blur-md"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[#FBBF24]" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#60A5FA]" />
            )}
            <span className="hidden sm:inline">{theme === 'dark' ? t('lightMode') : t('darkMode')}</span>
          </button>
        </div>
      </header>

      {/* Main Centered Hero Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-6 sm:py-8">
        <div className={cn('w-full transition-all duration-300', isAuthScreen ? 'max-w-[440px]' : 'max-w-2xl')}>
          {/* Brand Header (Matches Moodboard Centerpiece) */}
          <div className="text-center mb-6 sm:mb-7">
            <div className="inline-flex flex-col items-center">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center border border-white/20 shadow-[0_14px_38px_rgba(30,78,216,0.55)] mb-4"
                style={{
                  background: `linear-gradient(135deg, ${portalMode === 'launch' ? logoColor : '#2563EB'}, #1E4ED8)`,
                }}
              >
                <Plane className="w-7 h-7 text-white -rotate-12" />
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white hero-force-light-ink">
                AIRLINE EMPIRE
              </h1>
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.28em] text-slate-300 hero-force-muted mt-1.5">
                {isId ? 'STRATEGI · MANAJEMEN · EKSPANSI' : 'STRATEGY · MANAGEMENT · GROWTH'}
              </p>
            </div>
          </div>

          {/* Frosted Glass Portal Card */}
          <div className="rounded-2xl bg-[#0c1631]/72 backdrop-blur-xl border border-white/15 shadow-[0_28px_90px_rgba(3,9,24,0.82)] overflow-hidden">
            {/* Top Mode Tabs */}
            <div className="flex border-b border-white/10 px-4 sm:px-6">
              {!user && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPortalMode('login');
                      setAuthMsg(null);
                    }}
                    className={cn(
                      'flex-1 py-3.5 text-sm font-semibold border-b-2 transition-colors',
                      portalMode === 'login'
                        ? 'border-[#3B82F6] text-white hero-force-light-ink'
                        : 'border-transparent text-slate-400 hero-force-subtle hover:text-slate-200'
                    )}
                  >
                    {isId ? 'Masuk' : 'Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPortalMode('register');
                      setAuthMsg(null);
                    }}
                    className={cn(
                      'flex-1 py-3.5 text-sm font-semibold border-b-2 transition-colors',
                      portalMode === 'register'
                        ? 'border-[#3B82F6] text-white hero-force-light-ink'
                        : 'border-transparent text-slate-400 hero-force-subtle hover:text-slate-200'
                    )}
                  >
                    {isId ? 'Daftar' : 'Register'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setPortalMode('launch')}
                className={cn(
                  'flex-1 py-3.5 text-sm font-semibold border-b-2 transition-colors inline-flex items-center justify-center gap-1.5',
                  portalMode === 'launch'
                    ? 'border-[#FBBF24] text-[#FBBF24]'
                    : 'border-transparent text-slate-400 hero-force-subtle hover:text-slate-200'
                )}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isId ? 'Mulai Maskapai' : 'Launch Airline'}</span>
              </button>
            </div>

            {/* LOGIN / REGISTER VIEW */}
            {isAuthScreen && (
              <div className="p-5 sm:p-7 space-y-5">
                {authMsg && (
                  <div
                    className={cn(
                      'rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 border',
                      authMsg.type === 'error'
                        ? 'bg-red-950/60 border-red-500/40 text-red-200'
                        : 'bg-blue-950/60 border-blue-500/40 text-blue-200'
                    )}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{authMsg.text}</span>
                  </div>
                )}

                <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                  {portalMode === 'register' && (
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 hero-force-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={authForm.name}
                        onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                        placeholder={isId ? 'Nama CEO / Maskapai' : 'Full Name / CEO'}
                        className="w-full h-11 rounded-xl bg-[#081126]/75 border border-white/15 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/40"
                      />
                    </div>
                  )}

                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 hero-force-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={authForm.email}
                      onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                      placeholder={isId ? 'Alamat Email' : 'Email Address'}
                      className="w-full h-11 rounded-xl bg-[#081126]/75 border border-white/15 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/40"
                    />
                  </div>

                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 hero-force-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={authForm.password}
                      onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                      placeholder={isId ? 'Kata Sandi' : 'Password'}
                      className="w-full h-11 rounded-xl bg-[#081126]/75 border border-white/15 pl-10 pr-11 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {portalMode === 'login' && (
                    <div className="flex items-center justify-between text-xs pt-0.5">
                      <label className="inline-flex items-center gap-2 text-slate-300 hero-force-muted cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={authForm.remember}
                          onChange={(e) => setAuthForm({ ...authForm, remember: e.target.checked })}
                          className="w-3.5 h-3.5 rounded border-white/25 bg-[#081126] accent-[#2563EB]"
                        />
                        <span>{isId ? 'Ingat Saya' : 'Remember Me'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setAuthMsg({
                            type: 'info',
                            text: isId
                              ? 'Jika akun tertaut Google, Anda bisa langsung masuk lewat tombol Google di bawah.'
                              : 'If Google is linked to your account, sign in directly via Google below.',
                          })
                        }
                        className="text-[#60A5FA] hover:text-[#93C5FD] font-medium"
                      >
                        {isId ? 'Lupa Kata Sandi?' : 'Forgot Password?'}
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full h-11 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-[#1E4ED8] to-[#2563EB] hover:from-[#2563EB] hover:to-[#3B82F6] shadow-[0_10px_28px_rgba(30,78,216,0.48)] transition-all disabled:opacity-60"
                  >
                    {authBusy
                      ? (isId ? 'Memproses...' : 'Processing...')
                      : portalMode === 'login'
                        ? (isId ? 'Masuk' : 'Sign In')
                        : (isId ? 'Buat Akun CEO' : 'Create CEO Account')}
                  </button>
                </form>

                {/* Social Sign In */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-white/10" />
                    <span className="text-[11px] text-slate-400 hero-force-subtle whitespace-nowrap">
                      {isId ? 'atau masuk dengan' : 'or continue with'}
                    </span>
                    <div className="h-px flex-1 bg-white/10" />
                  </div>

                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleGoogleContinue}
                      className="inline-flex items-center justify-center gap-2.5 px-5 h-10 rounded-full bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold shadow-md transition-all"
                      title={isId ? 'Masuk dengan Google' : 'Sign in with Google'}
                    >
                      <GoogleMark />
                      <span>{isId ? 'Masuk dengan Google' : 'Continue with Google'}</span>
                    </button>
                  </div>
                </div>

                {/* Switch Auth Mode & Guest / Quick Play */}
                <div className="pt-2 border-t border-white/10 space-y-3 text-center">
                  <p className="text-xs text-slate-400 hero-force-subtle">
                    {portalMode === 'login' ? (
                      <>
                        {isId ? 'Belum punya akun?' : "Don't have an account?"}{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setPortalMode('register');
                            setAuthMsg(null);
                          }}
                          className="text-[#60A5FA] hover:underline font-semibold"
                        >
                          {isId ? 'Daftar sekarang' : 'Register now'}
                        </button>
                      </>
                    ) : (
                      <>
                        {isId ? 'Sudah punya akun?' : 'Already have an account?'}{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setPortalMode('login');
                            setAuthMsg(null);
                          }}
                          className="text-[#60A5FA] hover:underline font-semibold"
                        >
                          {isId ? 'Masuk di sini' : 'Sign in here'}
                        </button>
                      </>
                    )}
                  </p>

                  <button
                    type="button"
                    onClick={() => setPortalMode('launch')}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#081126]/65 border border-[#FBBF24]/35 hover:border-[#FBBF24] text-xs font-semibold text-[#FBBF24] flex items-center justify-center gap-2 transition-all"
                  >
                    <span>
                      {saveSlots.length > 0
                        ? (isId ? `Lanjutkan Karir (${saveSlots.length} Save) / Main Cepat` : `Continue Career (${saveSlots.length}) / Play as Guest`)
                        : (isId ? 'Main Langsung Tanpa Akun (Buat Maskapai)' : 'Play Immediately as Guest (Launch Airline)')}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* LAUNCH AIRLINE / RESUME CAREER VIEW */}
            {portalMode === 'launch' && (
              <div className="p-5 sm:p-7 space-y-5">
                {/* Authenticated Player Bar */}
                {user && (
                  <div className="bg-[#081126]/75 border border-white/12 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {user.avatarUrl ? (
                        <img src={user.avatarUrl} alt={user.name} className="w-9 h-9 rounded-full object-cover" />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-[#1E4ED8]/30 border border-[#3B82F6]/50 flex items-center justify-center text-[#60A5FA] text-xs font-bold">
                          {user.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white hero-force-light-ink truncate">{user.name}</p>
                        <p className="text-xs text-slate-400 hero-force-subtle flex items-center gap-1.5 truncate">
                          {user.googleLinked ? (
                            <><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {t('googleLinkedBadge')} ({user.googleEmail})</>
                          ) : (
                            <span>{user.email}</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {!user.googleLinked && (
                        <Button
                          size="xs"
                          variant="primary"
                          onClick={() => {
                            if (googleConfigured) window.location.href = '/api/auth/google?mode=link';
                            else openAuthModal('account');
                          }}
                        >
                          <Link2 className="w-3.5 h-3.5" /> {t('linkGoogleBtn')}
                        </Button>
                      )}
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={async () => {
                          const cloud = await loadFromCloud();
                          if (cloud) loadSaveState(cloud);
                          else openAuthModal('account');
                        }}
                      >
                        <Upload className="w-3.5 h-3.5" /> {t('loadFromCloud')}
                      </Button>
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setPortalMode('login');
                        }}
                        className="p-1.5 rounded-lg bg-[#0c1631] border border-white/10 text-slate-400 hover:text-red-300"
                        title={isId ? 'Keluar Akun' : 'Sign Out'}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Saved Local Career Slots */}
                {saveSlots.length > 0 && step === 0 && (
                  <div className="bg-[#081126]/65 border border-white/12 rounded-xl p-4 space-y-2.5">
                    <p className="text-[11px] font-bold text-[#FBBF24] uppercase tracking-wider flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" /> {t('continueSaved')}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {saveSlots.map(s => (
                        <button
                          key={s.slot}
                          type="button"
                          onClick={() => handleLoadSlot(s.slot)}
                          className="text-left p-3 rounded-xl bg-[#0c1631]/90 border border-white/10 hover:border-[#3B82F6] transition-all text-xs flex justify-between items-center gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-white hero-force-light-ink truncate">{s.airlineName}</p>
                            <p className="text-slate-400 hero-force-subtle capitalize">
                              {s.stage} · {s.fleetSize} ac · {s.routeCount} routes
                            </p>
                          </div>
                          <span className="font-mono font-bold text-emerald-400 shrink-0">
                            {formatCurrency(s.cash, 'USD', true)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Step Progress Indicator */}
                <div className="flex items-start justify-between gap-2">
                  {steps.map((label, i) => (
                    <div key={label} className="flex-1 flex flex-col items-center gap-1.5">
                      <div className="w-full flex items-center">
                        <div className={cn('h-0.5 flex-1 rounded-full', i === 0 ? 'bg-transparent' : i <= step ? 'bg-[#3B82F6]' : 'bg-white/10')} />
                        <div
                          className={cn(
                            'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border shrink-0 transition-all',
                            i < step
                              ? 'bg-[#1E4ED8] border-[#3B82F6] text-white'
                              : i === step
                                ? 'bg-[#1E4ED8]/30 border-[#FBBF24] text-[#FBBF24] shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                                : 'bg-[#081126]/60 border-white/15 text-slate-500'
                          )}
                        >
                          {i < step ? '✓' : i + 1}
                        </div>
                        <div className={cn('h-0.5 flex-1 rounded-full', i === steps.length - 1 ? 'bg-transparent' : i < step ? 'bg-[#3B82F6]' : 'bg-white/10')} />
                      </div>
                      <span className={cn('text-[10px] font-semibold text-center', i === step ? 'text-white hero-force-light-ink' : 'text-slate-400 hero-force-subtle')}>
                        {label}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Wizard Panel */}
                <div className="bg-[#081126]/65 border border-white/10 rounded-xl p-4 sm:p-5">
                  <h2 className="text-base font-bold text-white hero-force-light-ink mb-4 flex items-center gap-2">
                    {step === 0 && <><Globe className="w-4 h-4 text-[#60A5FA]" /> {t('stepIdentity')}</>}
                    {step === 1 && <><Building2 className="w-4 h-4 text-[#60A5FA]" /> {t('stepHub')}</>}
                    {step === 2 && <><Sparkles className="w-4 h-4 text-[#FBBF24]" /> {t('stepDifficulty')}</>}
                    {step === 3 && <><Plane className="w-4 h-4 text-emerald-400" /> {t('stepReview')}</>}
                  </h2>

                  {step === 0 && (
                    <div className="space-y-4">
                      {/* Live Brand Preview */}
                      <div className="rounded-xl bg-[#0c1631]/80 border border-white/10 p-3.5 flex items-center gap-3.5">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center font-mono font-extrabold text-sm text-white shadow-lg shrink-0"
                          style={{ background: `linear-gradient(135deg, ${logoColor}, #3B82F6)` }}
                        >
                          {(iataCode || 'AE').toUpperCase().slice(0, 3)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white hero-force-light-ink truncate">
                            {airlineName.trim() || (isId ? 'Nama Maskapai Anda' : 'Your Airline Name')}
                          </p>
                          <p className="text-xs text-slate-400 hero-force-subtle truncate">{slogan}</p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 hero-force-muted mb-1.5">{t('airlineNameLabel')}</label>
                        <input
                          type="text"
                          value={airlineName}
                          onChange={e => setAirlineName(e.target.value)}
                          placeholder="e.g. Nusantara Pacific"
                          maxLength={40}
                          className="w-full bg-[#0c1631]/85 border border-white/15 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-300 hero-force-muted mb-1.5">{t('iataCodeLabel')}</label>
                          <input
                            type="text"
                            value={iataCode}
                            onChange={e => setIataCode(e.target.value.toUpperCase())}
                            placeholder="e.g. NP"
                            maxLength={3}
                            className="w-full bg-[#0c1631]/85 border border-white/15 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] text-sm font-mono uppercase tracking-widest"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-300 hero-force-muted mb-1.5">{t('brandColorLabel')}</label>
                          <div className="flex items-center gap-2 pt-2 flex-wrap">
                            {BRAND_COLORS.map(c => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setLogoColor(c)}
                                className={cn(
                                  'w-7 h-7 rounded-full border-2 transition-transform',
                                  logoColor === c ? 'border-white scale-110 shadow-md' : 'border-transparent opacity-80 hover:opacity-100'
                                )}
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 hero-force-muted mb-1.5">{t('sloganLabel')}</label>
                        <input
                          type="text"
                          value={slogan}
                          onChange={e => setSlogan(e.target.value)}
                          maxLength={60}
                          className="w-full bg-[#0c1631]/85 border border-white/15 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {step === 1 && (
                    <div className="space-y-3.5">
                      <input
                        type="text"
                        value={hubSearch}
                        onChange={e => setHubSearch(e.target.value)}
                        placeholder={isId ? `Cari ${AIRPORTS.length.toLocaleString()} bandara dunia (CGK, SIN, DPS, nama kota)...` : `Search ${AIRPORTS.length.toLocaleString()} world airports...`}
                        className="w-full bg-[#0c1631]/85 border border-white/15 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] text-sm"
                      />
                      <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                        {filteredAirports.map(airport => (
                          <button
                            key={airport.iata}
                            type="button"
                            onClick={() => setSelectedHub(airport.iata)}
                            className={cn(
                              'w-full text-left px-3.5 py-2.5 rounded-xl transition-all border text-sm',
                              selectedHub === airport.iata
                                ? 'bg-[#1E4ED8]/35 border-[#3B82F6] text-white'
                                : 'bg-[#0c1631]/70 border-white/10 text-slate-300 hover:border-white/25'
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 flex items-center gap-2">
                                <span>{getCountryFlag(airport.countryCode)}</span>
                                <span className="font-mono font-bold text-[#60A5FA]">{airport.iata}</span>
                                <span className="font-semibold truncate">{airport.name}</span>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-xs text-slate-400 block">{airport.city}, {airport.country}</span>
                                <span className="text-[10px] font-mono text-[#FBBF24]">{airport.runways} RWY · {airport.size.toUpperCase()}</span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                      {selectedAirport && (
                        <div className="p-3 bg-[#1E4ED8]/20 border border-[#3B82F6]/40 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#60A5FA]">
                            Hub: {selectedAirport.name} ({selectedAirport.iata})
                          </span>
                          <span className="text-slate-300 font-mono">
                            {selectedAirport.runways} Runway · Pop {(selectedAirport.population / 1e6).toFixed(1)}M
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        {DIFFICULTIES.map(diff => (
                          <button
                            key={diff.id}
                            type="button"
                            onClick={() => setSelectedDifficulty(diff)}
                            className={cn(
                              'w-full text-left p-3.5 rounded-xl border transition-all',
                              selectedDifficulty.id === diff.id
                                ? 'bg-[#1E4ED8]/30 border-[#3B82F6] text-white'
                                : 'bg-[#0c1631]/70 border-white/10 text-slate-300 hover:border-white/25'
                            )}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="font-bold text-sm">{diff.label}</p>
                                <p className="text-xs text-slate-400 mt-0.5">{diff.description}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-lg font-extrabold font-mono text-[#FBBF24]">
                                  ${(diff.startingCapital / 1_000_000).toFixed(0)}M
                                </p>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Capital</p>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 hero-force-muted mb-1.5">{t('starterJetLabel')}</label>
                        <select
                          value={startingAircraftId}
                          onChange={e => setStartingAircraftId(e.target.value)}
                          className="w-full bg-[#0c1631]/90 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#3B82F6]"
                        >
                          <option value="">{t('noneCashOnly')}</option>
                          {starterModels.map(m => (
                            <option key={m.id} value={m.id}>
                              {m.fullName} ({m.maxSeats} seats · {m.range.toLocaleString()} km · {formatCurrency(m.monthlyLease, 'USD', true)}/mo)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-3">
                      <div className="bg-[#0c1631]/85 border border-white/10 rounded-xl p-4 space-y-2 text-sm">
                        <div className="flex items-center justify-center mb-2">
                          <div
                            className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-extrabold font-mono text-white shadow-xl border border-white/20"
                            style={{ background: `linear-gradient(135deg, ${logoColor}, #3B82F6)` }}
                          >
                            {iataCode}
                          </div>
                        </div>
                        {[
                          { label: 'Airline Name', value: airlineName },
                          { label: 'IATA Code', value: iataCode },
                          { label: 'Slogan', value: slogan },
                          { label: 'Hub Airport', value: `${selectedAirport?.name ?? ''} (${selectedHub})` },
                          { label: 'Difficulty', value: selectedDifficulty.label },
                          { label: 'Starting Capital', value: `$${(selectedDifficulty.startingCapital / 1_000_000).toFixed(0)} Million` },
                          { label: 'Starter Aircraft', value: starterModels.find(m => m.id === startingAircraftId)?.fullName ?? 'None' },
                        ].map(({ label, value }) => (
                          <div key={label} className="flex justify-between items-center py-1.5 border-b border-white/10 last:border-0 gap-3 text-xs sm:text-sm">
                            <span className="text-slate-400 hero-force-subtle">{label}</span>
                            <span className="font-semibold text-white hero-force-light-ink text-right">{value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Wizard Navigation */}
                <div className="flex justify-between gap-3">
                  <Button
                    variant="outline"
                    onClick={() => (step === 0 && !user ? setPortalMode('login') : setStep(s => Math.max(0, s - 1)))}
                    disabled={step === 0 && !!user}
                  >
                    <ChevronLeft className="w-4 h-4" /> {t('back')}
                  </Button>
                  {step < 3 ? (
                    <Button onClick={() => setStep(s => s + 1)} disabled={!canNext()} className="flex-1 bg-gradient-to-r from-[#1E4ED8] to-[#2563EB]">
                      {t('continueBtn')} <ChevronRight className="w-4 h-4" />
                    </Button>
                  ) : (
                    <Button variant="success" className="flex-1 shadow-[0_10px_28px_rgba(16,185,129,0.35)]" onClick={handleLaunch}>
                      <Plane className="w-4 h-4" /> {t('launchAirline')}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Principles Footer (Matches Moodboard Design Language) */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pb-4 pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 hero-force-subtle">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <Plane className="w-3.5 h-3.5 text-[#60A5FA]" /> Aviation-Focused
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[#FBBF24]" /> Global Perspective
          </span>
          <span className="inline-flex items-center gap-1.5 hidden sm:inline-flex">
            <ShieldCheck className="w-3.5 h-3.5 text-[#60A5FA]" /> Modern &amp; Clean
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 text-slate-400 hero-force-subtle">
          <Award className="w-3.5 h-3.5 text-[#FBBF24]" />
          <span>Airline Empire — Build a Greater Aviation World</span>
        </div>
      </footer>
    </div>
  );
}

export default NewGameScreen;
