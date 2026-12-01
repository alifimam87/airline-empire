'use client';
// src/components/screens/NewGameScreen.tsx
import { useState } from 'react';
import { Plane, Globe, Building2, ChevronRight, ChevronLeft, Sparkles, Upload, Sun, Moon, Languages, UserCircle2, Link2, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { AIRPORTS, searchAirports } from '../../data/airports';
import { AIRCRAFT_MODELS } from '../../data/aircraft';
import { DIFFICULTIES } from '../../data/gameConfig';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';
import { useTranslation } from '../../lib/i18n';
import { listSaveSlots, loadGameFromSlot } from '../../lib/saveGame';
import { cn, formatCurrency } from '../../lib/utils';
import type { DifficultyConfig } from '../../data/gameConfig';

const BRAND_COLORS = ['#3b82f6', '#06b6d4', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];

export function NewGameScreen() {
  const { createAirline, loadSaveState } = useGameStore();
  const { theme, toggleTheme } = useUIStore();
  const { user, googleConfigured, openAuthModal, loadFromCloud } = useAuthStore();
  const { t, language, toggleLanguage } = useTranslation();

  const [step, setStep] = useState(0);
  const [airlineName, setAirlineName] = useState('');
  const [iataCode, setIataCode] = useState('');
  const [slogan, setSlogan] = useState('Connecting Worlds, Elevating Journeys');
  const [logoColor, setLogoColor] = useState('#3b82f6');
  const [hubSearch, setHubSearch] = useState('');
  const [selectedHub, setSelectedHub] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyConfig>(DIFFICULTIES[1]);
  const [startingAircraftId, setStartingAircraftId] = useState<string>('e190');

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

  return (
    <div className="min-h-screen bg-[#0a0f1e] flex flex-col items-center justify-center p-6 relative overflow-y-auto">
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <button
          onClick={() => openAuthModal(user ? 'account' : 'login')}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111827] border border-[#1e293b] text-xs font-medium text-slate-300 hover:border-blue-500"
        >
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.name} className="w-4 h-4 rounded-full object-cover" />
          ) : (
            <UserCircle2 className={`w-4 h-4 ${user ? 'text-emerald-400' : 'text-blue-400'}`} />
          )}
          <span>{user ? user.name.split(' ')[0] : t('signInRegister')}</span>
        </button>
        <button
          onClick={toggleLanguage}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111827] border border-[#1e293b] text-xs font-bold font-mono text-slate-300 hover:border-blue-500"
        >
          <Languages className="w-4 h-4 text-cyan-400" />
          {language.toUpperCase()}
        </button>
        <button
          onClick={toggleTheme}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111827] border border-[#1e293b] text-xs font-medium text-slate-300 hover:border-blue-500"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-500" />}
          {theme === 'dark' ? t('lightMode') : t('darkMode')}
        </button>
      </div>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-80 h-80 bg-blue-900/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-cyan-900/20 rounded-full blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle, #60a5fa 1px, transparent 1px)', backgroundSize: '40px 40px' }}
        />
      </div>

      <div className="w-full max-w-2xl relative z-10 my-6">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: logoColor }}>
              <Plane className="w-7 h-7 text-white" />
            </div>
            <div className="text-left">
              <h1 className="text-2xl font-bold text-white tracking-tight">AIRLINE EMPIRE</h1>
              <p className="text-xs text-slate-500 uppercase tracking-widest">{t('appSubtitle')}</p>
            </div>
          </div>
          <p className="text-slate-400 text-sm">{t('newGameTagline')}</p>
        </div>

        {/* Player Account / Google Link Card */}
        {step === 0 && (
          <div className="mb-5 bg-[#111827] border border-[#1e293b] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            {user ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.name} className="w-9 h-9 rounded-full object-cover" />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-300 text-xs font-bold">
                      {user.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-100 truncate">{user.name}</p>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 truncate">
                      {user.googleLinked ? (
                        <><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {t('googleLinkedBadge')} ({user.googleEmail})</>
                      ) : (
                        <span>{user.email}</span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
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
                </div>
              </>
            ) : (
              <>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-100">
                    {language === 'id' ? 'Daftar Akun & Tautkan Google' : 'Player Account & Google Link'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {language === 'id'
                      ? 'Simpan progres maskapai Anda secara online dan login dari mana saja.'
                      : 'Register your airline profile, link Google, and sync saves across sessions.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="xs" variant="outline" onClick={() => openAuthModal('register')}>
                    {t('registerTab')}
                  </Button>
                  <Button size="xs" variant="primary" onClick={() => openAuthModal('login')}>
                    {t('signInBtn')} / Google
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Saved slots quick load */}
        {saveSlots.length > 0 && step === 0 && (
          <div className="mb-6 bg-[#111827] border border-[#1e293b] rounded-xl p-4">
            <p className="text-xs font-semibold text-slate-400 uppercase mb-2 flex items-center gap-1.5">
              <Upload size={12} /> {t('continueSaved')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {saveSlots.map(s => (
                <button
                  key={s.slot}
                  onClick={() => handleLoadSlot(s.slot)}
                  className="text-left p-2.5 rounded-lg bg-[#0a0f1e] border border-[#1e293b] hover:border-blue-500 transition-all text-xs flex justify-between items-center"
                >
                  <div>
                    <p className="font-semibold text-slate-200">{s.airlineName}</p>
                    <p className="text-slate-500 capitalize">{s.stage} · {s.fleetSize} ac · {s.routeCount} routes</p>
                  </div>
                  <span className="font-mono text-emerald-400">{formatCurrency(s.cash, 'USD', true)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {steps.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className={cn(
                'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border transition-all',
                i < step ? 'bg-blue-600 border-blue-600 text-white' :
                i === step ? 'bg-blue-900/50 border-blue-500 text-blue-400' :
                'bg-transparent border-slate-700 text-slate-600'
              )}>
                {i < step ? '✓' : i + 1}
              </div>
              {i < steps.length - 1 && (
                <div className={cn('w-12 h-px', i < step ? 'bg-blue-600' : 'bg-slate-700')} />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <div className="bg-[#111827] border border-[#1e293b] rounded-2xl p-7 mb-6">
          <h2 className="text-lg font-semibold text-slate-100 mb-5 flex items-center gap-2">
            {step === 0 && <><Globe className="w-5 h-5 text-blue-400" /> {t('stepIdentity')}</>}
            {step === 1 && <><Building2 className="w-5 h-5 text-cyan-400" /> {t('stepHub')}</>}
            {step === 2 && <><Sparkles className="w-5 h-5 text-amber-400" /> {t('stepDifficulty')}</>}
            {step === 3 && <><Plane className="w-5 h-5 text-emerald-400" /> {t('stepReview')}</>}
          </h2>

          {step === 0 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">{t('airlineNameLabel')}</label>
                <input
                  type="text"
                  value={airlineName}
                  onChange={e => setAirlineName(e.target.value)}
                  placeholder="e.g. Nusantara Pacific"
                  maxLength={40}
                  className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-4 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">{t('iataCodeLabel')}</label>
                  <input
                    type="text"
                    value={iataCode}
                    onChange={e => setIataCode(e.target.value.toUpperCase())}
                    placeholder="e.g. NP"
                    maxLength={3}
                    className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-4 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm font-mono uppercase tracking-widest"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">{t('brandColorLabel')}</label>
                  <div className="flex items-center gap-2 pt-1.5">
                    {BRAND_COLORS.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setLogoColor(c)}
                        className={cn(
                          'w-7 h-7 rounded-full border-2 transition-transform',
                          logoColor === c ? 'border-white scale-110' : 'border-transparent'
                        )}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">{t('sloganLabel')}</label>
                <input
                  type="text"
                  value={slogan}
                  onChange={e => setSlogan(e.target.value)}
                  maxLength={60}
                  className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-4 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <input
                type="text"
                value={hubSearch}
                onChange={e => setHubSearch(e.target.value)}
                placeholder={`Search ${AIRPORTS.length.toLocaleString()} world airports by name, city, country, or IATA...`}
                className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-4 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm"
              />
              <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
                {filteredAirports.map(airport => (
                  <button
                    key={airport.iata}
                    onClick={() => setSelectedHub(airport.iata)}
                    className={cn(
                      'w-full text-left px-4 py-2.5 rounded-lg transition-all border text-sm',
                      selectedHub === airport.iata
                        ? 'bg-blue-900/50 border-blue-600 text-blue-200'
                        : 'bg-[#0a0f1e] border-[#1e293b] text-slate-300 hover:border-slate-600'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-blue-400 mr-2">{airport.iata}</span>
                        <span className="font-medium">{airport.name}</span>
                      </div>
                      <span className="text-slate-500 text-xs">{airport.city}, {airport.country}</span>
                    </div>
                  </button>
                ))}
              </div>
              {selectedAirport && (
                <div className="p-3 bg-blue-900/20 border border-blue-700/40 rounded-lg text-xs">
                  <span className="font-semibold text-blue-300">Selected Hub: {selectedAirport.name} ({selectedAirport.iata})</span>
                  <span className="text-slate-400 ml-2">· {selectedAirport.city}, {selectedAirport.country} · Metro Pop: {(selectedAirport.population / 1e6).toFixed(1)}M</span>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                {DIFFICULTIES.map(diff => (
                  <button
                    key={diff.id}
                    onClick={() => setSelectedDifficulty(diff)}
                    className={cn(
                      'w-full text-left p-4 rounded-xl border transition-all',
                      selectedDifficulty.id === diff.id
                        ? 'bg-blue-900/30 border-blue-600 text-blue-100'
                        : 'bg-[#0a0f1e] border-[#1e293b] text-slate-300 hover:border-slate-600'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-sm">{diff.label}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{diff.description}</p>
                      </div>
                      <div className="text-right ml-4 shrink-0">
                        <p className="text-lg font-bold text-emerald-400">${(diff.startingCapital / 1_000_000).toFixed(0)}M</p>
                        <p className="text-[11px] text-slate-500">capital</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">{t('starterJetLabel')}</label>
                <select
                  value={startingAircraftId}
                  onChange={e => setStartingAircraftId(e.target.value)}
                  className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-4 py-2.5 text-sm text-slate-200"
                >
                  <option value="">{t('noneCashOnly')}</option>
                  {starterModels.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.maxSeats} seats · {m.range.toLocaleString()} km · {formatCurrency(m.monthlyLease, 'USD', true)}/mo lease)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-5 space-y-2.5 text-sm">
                <div className="flex items-center justify-center mb-3">
                  <div
                    className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold text-white shadow-lg"
                    style={{ background: `linear-gradient(135deg, ${logoColor}, #06b6d4)` }}
                  >
                    {iataCode}
                  </div>
                </div>
                {[
                  { label: 'Airline Name', value: airlineName },
                  { label: 'IATA Code', value: iataCode },
                  { label: 'Slogan', value: slogan },
                  { label: 'Hub Airport', value: `${selectedAirport?.name} (${selectedHub})` },
                  { label: 'Difficulty', value: selectedDifficulty.label },
                  { label: 'Starting Capital', value: `$${(selectedDifficulty.startingCapital / 1_000_000).toFixed(0)} Million` },
                  { label: 'Starter Aircraft', value: starterModels.find(m => m.id === startingAircraftId)?.fullName ?? 'None' },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between items-center py-1.5 border-b border-[#1e293b] last:border-0">
                    <span className="text-slate-500">{label}</span>
                    <span className="font-semibold text-slate-200">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex justify-between gap-4">
          <Button variant="outline" onClick={() => setStep(s => Math.max(0, s - 1))} disabled={step === 0}>
            <ChevronLeft className="w-4 h-4" /> {t('back')}
          </Button>
          {step < 3 ? (
            <Button onClick={() => setStep(s => s + 1)} disabled={!canNext()} className="flex-1">
              {t('continueBtn')} <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button variant="success" className="flex-1" onClick={handleLaunch}>
              <Plane className="w-4 h-4" /> {t('launchAirline')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default NewGameScreen;
