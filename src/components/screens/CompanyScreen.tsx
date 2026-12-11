'use client';
// src/components/screens/CompanyScreen.tsx
import { useState, useRef } from 'react';
import { Briefcase, Award, TrendingUp, Star, Users, Sliders, Lock, Building, Camera, Trash2, Crown, Sparkles } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { ProgressBar } from '../ui/ProgressBar';
import { Button } from '../ui/Button';
import { useGameStore } from '../../store/gameStore';
import { useAuthStore } from '../../store/authStore';
import { useFinancials } from '../../hooks/useFinancials';
import { useFleet } from '../../hooks/useFleet';
import { useRoutes } from '../../hooks/useRoutes';
import { isFeatureUnlocked } from '../../engine/LevelSystem';
import { compressImageFile } from '../../lib/imageUpload';
import { formatCurrency, dateToGameDate, cn } from '../../lib/utils';
import { STAGE_REQUIREMENTS } from '../../data/gameConfig';
import { useTranslation } from '../../lib/i18n';

export function CompanyScreen() {
  const { t, language } = useTranslation();
  const {
    airline,
    gameStage,
    gameDate,
    achievements,
    playerLevel,
    isSandboxMode,
    cash,
    hubs,
    subsidiaries,
    updateAirlineProfile,
    updateServiceQuality,
    updateSalaryMultiplier,
    foundSubsidiary,
    upgradeFfpTier,
    buildVipLounge,
    hireCrew,
    upgradeCrewTraining,
    updateAirlineLivery,
  } = useGameStore();
  const { companyValuation, totalRevenue } = useFinancials();
  const { stats: fleetStats } = useFleet();
  const { stats: routeStats } = useRoutes();

  const [sloganDraft, setSloganDraft] = useState(airline?.slogan ?? '');
  const [marketingDraft, setMarketingDraft] = useState(airline?.marketingBudgetMonthly ?? 25_000);
  const [subName, setSubName] = useState('');
  const [subFocus, setSubFocus] = useState<'regional' | 'low_cost' | 'cargo'>('regional');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const airlinePhotoInputRef = useRef<HTMLInputElement>(null);
  const ceoPhotoInputRef = useRef<HTMLInputElement>(null);
  const user = useAuthStore((s) => s.user);
  const localAvatarUrl = useAuthStore((s) => s.localAvatarUrl);
  const updateAvatar = useAuthStore((s) => s.updateAvatar);
  const ceoAvatarUrl = user?.avatarUrl || localAvatarUrl;
  const subsidiariesUnlocked = isFeatureUnlocked('subsidiaries', playerLevel, isSandboxMode);
  const isId = language === 'id';

  const handleAirlineLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setUploadError(null);
      const dataUrl = await compressImageFile(file, 256);
      updateAirlineProfile({ logoUrl: dataUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal upload foto maskapai.');
    }
  };

  const handleCeoAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setUploadError(null);
      const dataUrl = await compressImageFile(file, 256);
      const res = await updateAvatar(dataUrl);
      if (!res.ok) {
        setUploadError(isId ? 'Gagal menyimpan foto profil.' : 'Failed to save profile photo.');
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal upload foto profil.');
    }
  };

  if (!airline) {
    return (
      <div className="p-6 flex items-center justify-center h-full text-slate-600">
        <div className="text-center">
          <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No airline created yet.</p>
        </div>
      </div>
    );
  }

  const stageInfo = STAGE_REQUIREMENTS.find(s => s.stage === gameStage);
  const reputation = airline.reputation;
  const repBreakdown = [
    { label: 'Safety', value: airline.reputationBreakdown.safety, color: 'green' as const },
    { label: 'Service Quality', value: airline.reputationBreakdown.service, color: 'blue' as const },
    { label: 'Punctuality', value: airline.reputationBreakdown.punctuality, color: 'amber' as const },
    { label: 'Ticket Value', value: airline.reputationBreakdown.value, color: 'green' as const },
  ];

  const totalStaffCount =
    airline.staff.pilots +
    airline.staff.cabinCrew +
    airline.staff.engineers +
    airline.staff.groundStaff +
    airline.staff.admin;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-100">{t('companyTitle')}</h1>
        <p className="text-sm text-slate-500 mt-0.5">{t('companySubtitle')}</p>
      </div>

      {/* Hero card */}
      <Card className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 to-cyan-900/10 pointer-events-none" />
        <CardBody className="p-6 md:p-8">
          <input
            ref={airlinePhotoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleAirlineLogoUpload}
            className="hidden"
          />
          <input
            ref={ceoPhotoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleCeoAvatarUpload}
            className="hidden"
          />

          <div className="flex items-center gap-6 flex-wrap">
            <div className="relative group shrink-0">
              <div
                className="w-20 h-20 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-lg overflow-hidden border border-white/15"
                style={{ background: `linear-gradient(135deg, ${airline.logoColor}, #06b6d4)` }}
              >
                {airline.logoUrl ? (
                  <img src={airline.logoUrl} alt={airline.name} className="w-full h-full object-cover" />
                ) : (
                  airline.iataCode
                )}
              </div>
              <button
                type="button"
                onClick={() => airlinePhotoInputRef.current?.click()}
                title={isId ? 'Upload Foto / Logo Maskapai' : 'Upload Airline Photo'}
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-500 text-white border border-white/20 flex items-center justify-center shadow-lg transition-transform hover:scale-105"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-2xl font-bold text-white">{airline.name}</h2>
              <p className="text-sm text-slate-400 italic mt-0.5">&ldquo;{airline.slogan}&rdquo;</p>
              <div className="flex items-center gap-3 mt-2 flex-wrap">
                <Badge variant={gameStage}>{stageInfo?.label ?? gameStage}</Badge>
                <span className="text-sm text-slate-400">Hub: <span className="text-blue-400 font-semibold">{airline.hubIata}</span></span>
                <span className="text-sm text-slate-400">Founded: <span className="text-slate-200">{dateToGameDate(new Date(airline.foundedDate))}</span></span>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <Button size="xs" variant="outline" onClick={() => airlinePhotoInputRef.current?.click()}>
                  <Camera className="w-3.5 h-3.5" /> {isId ? 'Upload Foto Maskapai' : 'Airline Photo'}
                </Button>
                {airline.logoUrl && (
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => updateAirlineProfile({ logoUrl: '' })}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> {isId ? 'Hapus Foto Maskapai' : 'Remove'}
                  </Button>
                )}
                <div className="h-4 w-px bg-[#1E2D4F] hidden sm:block" />
                <div className="flex items-center gap-2">
                  {ceoAvatarUrl && (
                    <img
                      src={ceoAvatarUrl}
                      alt="CEO"
                      className="w-6 h-6 rounded-full object-cover border border-sky-400/50"
                    />
                  )}
                  <Button size="xs" variant="outline" onClick={() => ceoPhotoInputRef.current?.click()}>
                    <Camera className="w-3.5 h-3.5" /> {isId ? 'Upload Foto Profil CEO' : 'CEO Photo'}
                  </Button>
                  {ceoAvatarUrl && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => updateAvatar(null)}
                      className="text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
              {uploadError && <p className="text-xs text-rose-400 mt-2">{uploadError}</p>}
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{t('companyValuation')}</p>
              <p className="text-3xl font-bold text-blue-400">{formatCurrency(companyValuation, 'USD', true)}</p>
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Workforce & Service Level */}
        <Card>
          <CardHeader>
            <CardTitle icon={<Users className="w-4 h-4" />}>{t('staffOpsTitle')}</CardTitle>
            <span className="text-xs text-slate-400 font-mono">{totalStaffCount} employees · {formatCurrency(airline.staff.monthlyPayroll, 'USD', true)}/mo</span>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="grid grid-cols-5 gap-2 text-center text-xs">
              {[
                { label: 'Pilots', val: airline.staff.pilots },
                { label: 'Cabin Crew', val: airline.staff.cabinCrew },
                { label: 'Engineers', val: airline.staff.engineers },
                { label: 'Ground', val: airline.staff.groundStaff },
                { label: 'Admin', val: airline.staff.admin },
              ].map(s => (
                <div key={s.label} className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-2.5">
                  <p className="text-base font-bold text-slate-100 font-mono">{s.val}</p>
                  <p className="text-[11px] text-slate-500">{s.label}</p>
                </div>
              ))}
            </div>

            <div>
              <p className="text-xs font-medium text-slate-300 mb-2">In-Flight Service Standard</p>
              <div className="grid grid-cols-5 gap-1.5">
                {([1, 2, 3, 4, 5] as const).map(lvl => (
                  <button
                    key={lvl}
                    onClick={() => updateServiceQuality(lvl)}
                    className={cn(
                      'py-2 rounded-lg text-xs font-semibold border transition-all',
                      airline.staff.serviceQualityLevel === lvl
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#0a0f1e] border-[#1e293b] text-slate-400 hover:border-slate-600'
                    )}
                  >
                    Tier {lvl}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Higher tiers boost passenger satisfaction, ancillary revenue, and demand, at higher crew payroll.
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Salary Competitiveness (Morale: {airline.staff.morale}%)</span>
                <span className="font-mono text-sky-400">{Math.round(airline.staff.salaryMultiplier * 100)}%</span>
              </div>
              <input
                type="range" min={0.85} max={1.30} step={0.05}
                value={airline.staff.salaryMultiplier}
                onChange={e => updateSalaryMultiplier(Number(e.target.value))}
                className="w-full accent-blue-500"
              />
            </div>

            <div className="pt-2 border-t border-[#1e293b] space-y-2.5">
              {(() => {
                const reqPilots = fleetStats.active * 4;
                const reqCabin = fleetStats.active * 8;
                const trainingTier = airline.staff.crewTrainingLevel ?? 0;
                const trainCost = trainingTier === 0 ? 450_000 : trainingTier === 1 ? 1_200_000 : 2_800_000;
                const isShortage = airline.staff.pilots < reqPilots || airline.staff.cabinCrew < reqCabin;
                return (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-300">
                        {isId ? 'Rekrutmen & Pelatihan Kru' : 'Crew Recruitment & Training'}
                      </span>
                      <span className={cn('text-[11px] font-mono', isShortage ? 'text-amber-400 font-bold' : 'text-emerald-400')}>
                        {isShortage
                          ? (isId ? `Butuh ${reqPilots}P / ${reqCabin}CC` : `Need ${reqPilots}P / ${reqCabin}CC`)
                          : (isId ? 'Kru Cukup' : 'Crew Ready')}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="xs" variant="outline" disabled={cash < 56_000} onClick={() => hireCrew('pilots', 2)}>
                        +2 Pilots ($56K)
                      </Button>
                      <Button size="xs" variant="outline" disabled={cash < 38_000} onClick={() => hireCrew('cabinCrew', 4)}>
                        +4 Cabin Crew ($38K)
                      </Button>
                      {trainingTier < 3 ? (
                        <Button size="xs" variant="primary" disabled={cash < trainCost} onClick={upgradeCrewTraining}>
                          {isId ? `Training T${trainingTier + 1}` : `Training T${trainingTier + 1}`} ({formatCurrency(trainCost, 'USD', true)})
                        </Button>
                      ) : (
                        <span className="text-[11px] text-emerald-400 font-semibold self-center">✓ Training Max (T3)</span>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="pt-2 border-t border-[#1e293b] space-y-2.5">
              <p className="text-xs font-medium text-slate-300 flex items-center gap-1.5"><Sliders size={12} /> Brand, Livery &amp; Marketing</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={sloganDraft}
                  onChange={e => setSloganDraft(e.target.value)}
                  placeholder="Airline slogan..."
                  className="flex-1 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-1.5 text-xs text-slate-200"
                />
                <input
                  type="number"
                  value={marketingDraft}
                  onChange={e => setMarketingDraft(Number(e.target.value))}
                  step={5000}
                  className="w-28 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono"
                />
                <Button size="xs" onClick={() => updateAirlineProfile({ slogan: sloganDraft, marketingBudgetMonthly: marketingDraft })}>
                  Save
                </Button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span>Livery:</span>
                  <input
                    type="color"
                    value={airline.logoColor}
                    onChange={e => updateAirlineLivery(e.target.value, airline.liveryAccentColor ?? '#38bdf8', airline.liveryPattern ?? 'modern')}
                    className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    title="Primary Livery Color"
                  />
                  <input
                    type="color"
                    value={airline.liveryAccentColor ?? '#38bdf8'}
                    onChange={e => updateAirlineLivery(airline.logoColor, e.target.value, airline.liveryPattern ?? 'modern')}
                    className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    title="Accent Livery Color"
                  />
                </div>
                <div className="flex gap-1">
                  {(['classic', 'modern', 'retro', 'gradient'] as const).map(pat => (
                    <button
                      key={pat}
                      type="button"
                      onClick={() => updateAirlineLivery(airline.logoColor, airline.liveryAccentColor ?? '#38bdf8', pat)}
                      className={cn(
                        'px-2 py-0.5 rounded text-[10px] font-semibold capitalize border',
                        (airline.liveryPattern ?? 'modern') === pat
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-[#0a0f1e] border-[#1e293b] text-slate-400'
                      )}
                    >
                      {pat}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Reputation */}
        <Card>
          <CardHeader>
            <CardTitle icon={<Star className="w-4 h-4" />}>{t('reputationTitle')}</CardTitle>
            <span className="text-2xl font-bold text-amber-400">{reputation}/100</span>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-2.5">
                <p className="text-slate-500">Loyalty</p>
                <p className="text-base font-bold text-cyan-400 font-mono">{airline.loyaltyScore}%</p>
              </div>
              <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-2.5">
                <p className="text-slate-500">Fleet / Routes</p>
                <p className="text-base font-bold text-slate-200 font-mono">{fleetStats.total} / {routeStats.active}</p>
              </div>
              <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-2.5">
                <p className="text-slate-500">Monthly Rev</p>
                <p className="text-base font-bold text-blue-400 font-mono">{formatCurrency(totalRevenue, 'USD', true)}</p>
              </div>
            </div>

            {repBreakdown.map(({ label, value, color }) => (
              <ProgressBar key={label} label={label} value={value} color={color} size="md" showValue />
            ))}
          </CardBody>
        </Card>
      </div>

      {/* Frequent Flyer Loyalty Program & Hub VIP Lounges */}
      <Card>
        <CardHeader>
          <CardTitle icon={<Crown className="w-4 h-4 text-[#FBBF24]" />}>
            {isId ? 'Program Loyalitas (Frequent Flyer) & VIP Lounge' : 'Frequent Flyer Program & VIP Lounges'}
          </CardTitle>
          <span className="text-xs font-mono text-sky-400">
            Tier {(airline.ffpTier ?? 0)} / 3
          </span>
        </CardHeader>
        <CardBody className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl bg-[#0a0f1e] border border-[#1e293b] p-4 flex flex-col justify-between gap-3">
            <div>
              <p className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FBBF24]" />
                {isId ? 'Status Frequent Flyer:' : 'Frequent Flyer Tier:'}{' '}
                <span className="text-sky-400">
                  {['Belum Aktif', 'Silver Miles (+3% Demand)', 'Gold Club (+6% Demand)', 'Platinum Sky (+9% Demand)'][airline.ffpTier ?? 0]}
                </span>
              </p>
              <p className="text-slate-400 mt-1">
                {isId
                  ? 'Meningkatkan loyalitas penumpang berulang dan menaikkan demand di semua rute.'
                  : 'Boosts repeat passenger loyalty and lifts demand across every active route.'}
              </p>
            </div>
            {(airline.ffpTier ?? 0) < 3 ? (() => {
              const cur = airline.ffpTier ?? 0;
              const nextCost = cur === 0 ? 1_200_000 : cur === 1 ? 3_500_000 : 8_000_000;
              return (
                <Button size="xs" variant="primary" disabled={cash < nextCost} onClick={upgradeFfpTier}>
                  {isId ? `Upgrade ke Tier ${cur + 1}` : `Upgrade to Tier ${cur + 1}`} ({formatCurrency(nextCost, 'USD', true)})
                </Button>
              );
            })() : (
              <span className="text-emerald-400 font-semibold">✓ {isId ? 'Tier Loyalitas Maksimal Aktif' : 'Max Loyalty Tier Active'}</span>
            )}
          </div>

          <div className="rounded-xl bg-[#0a0f1e] border border-[#1e293b] p-4 space-y-2.5">
            <p className="font-bold text-slate-100 text-sm">
              {isId ? 'VIP Airport Lounge di Hub (+5% Demand Rute Hub)' : 'Hub VIP Airport Lounges (+5% Hub Route Demand)'}
            </p>
            <div className="space-y-2">
              {hubs.map((h) => {
                const hasLounge = airline.vipLoungeHubs?.includes(h.iata);
                return (
                  <div key={h.iata} className="flex items-center justify-between gap-2 py-1 border-b border-[#1e293b] last:border-0">
                    <span className="font-mono font-bold text-slate-200">{h.iata} {h.isPrimary ? '(Primary)' : ''}</span>
                    {hasLounge ? (
                      <span className="text-emerald-400 font-semibold">✓ VIP Lounge Aktif</span>
                    ) : (
                      <Button size="xs" variant="outline" disabled={cash < 2_800_000} onClick={() => buildVipLounge(h.iata)}>
                        {isId ? 'Bangun Lounge' : 'Build Lounge'} ($2.8M)
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Airline Subsidiaries (Level 45 Unlock) */}
      <Card>
        <CardHeader>
          <CardTitle icon={<Building className="w-4 h-4 text-sky-400" />}>
            {isId ? 'Anak Perusahaan Maskapai' : 'Airline Subsidiaries'}
          </CardTitle>
          <span className="text-xs font-mono text-slate-400">
            {subsidiariesUnlocked ? `${subsidiaries.length} active` : '🔒 Lv.45'}
          </span>
        </CardHeader>
        <CardBody className="space-y-3">
          {!subsidiariesUnlocked ? (
            <p className="text-xs text-slate-400 flex items-center gap-2">
              <Lock size={14} className="text-amber-400 shrink-0" />
              {isId
                ? 'Terkunci — Capai Player Level 45 untuk mendirikan anak perusahaan regional, LCC, atau kargo ($25M modal pendirian).'
                : 'Locked — Reach Player Level 45 to launch airline subsidiaries ($25M setup capital, recurring monthly income).'}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={subName}
                  onChange={e => setSubName(e.target.value)}
                  placeholder={isId ? 'Nama anak perusahaan...' : 'Subsidiary name...'}
                  className="flex-1 min-w-44 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-1.5 text-xs text-slate-200"
                />
                <select
                  value={subFocus}
                  onChange={e => setSubFocus(e.target.value as 'regional' | 'low_cost' | 'cargo')}
                  className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-1.5 text-xs text-slate-200"
                >
                  <option value="regional">Regional (+$1.4M/mo)</option>
                  <option value="low_cost">Low-Cost (+$1.9M/mo)</option>
                  <option value="cargo">Cargo (+$2.4M/mo)</option>
                </select>
                <Button
                  size="xs"
                  disabled={cash < 25_000_000 || subName.trim().length < 3}
                  onClick={() => {
                    if (foundSubsidiary(subName, subFocus)) setSubName('');
                  }}
                >
                  Launch ($25M)
                </Button>
              </div>

              {subsidiaries.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {subsidiaries.map(sub => (
                    <div key={sub.id} className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-3 text-xs">
                      <p className="font-semibold text-slate-100">{sub.name}</p>
                      <p className="text-slate-400 capitalize mt-0.5">
                        {sub.focus.replace('_', ' ')} · <span className="text-emerald-400 font-mono">+{formatCurrency(sub.monthlyContribution, 'USD', true)}/mo</span>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </CardBody>
      </Card>

      {/* Achievements */}
      <Card>
        <CardHeader>
          <CardTitle icon={<Award className="w-4 h-4" />}>{t('achievementsTitle')}</CardTitle>
          <span className="text-xs text-slate-500">
            {achievements.filter(a => a.unlocked).length} / {achievements.length} unlocked
          </span>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {achievements.map(ach => (
              <div
                key={ach.id}
                className={cn(
                  'p-3 rounded-xl border text-center transition-all',
                  ach.unlocked
                    ? 'bg-amber-900/20 border-amber-700/40 text-amber-200'
                    : 'bg-[#0a0f1e] border-[#1e293b] text-slate-500 opacity-60'
                )}
              >
                <div className="text-2xl mb-1">{ach.icon}</div>
                <p className="text-xs font-semibold">{ach.title}</p>
                <p className="text-[11px] opacity-80 mt-0.5">{ach.description}</p>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

export default CompanyScreen;
