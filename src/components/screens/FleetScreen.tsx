'use client';
// src/components/screens/FleetScreen.tsx
import React, { useState, useMemo } from 'react';
import {
  Plane, Plus, LayoutGrid, List, Filter, ChevronDown,
  Wrench, CheckCircle, Clock, AlertTriangle, TrendingUp,
  Package, Users, BarChart2, ShieldCheck, Star,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useTranslation } from '../../lib/i18n';
import AircraftCard from '../fleet/AircraftCard';
import AircraftDetail from '../fleet/AircraftDetail';
import PurchaseAircraftModal from '../fleet/PurchaseAircraftModal';
import MaintenancePanel from '../fleet/MaintenancePanel';

type ViewMode = 'grid' | 'table';
type CategoryFilter = 'all' | 'regional' | 'narrow-body' | 'wide-body' | 'long-haul' | 'cargo';
type StatusFilter = 'all' | 'active' | 'maintenance' | 'idle' | 'grounded';
type SortKey = 'registration' | 'model' | 'age' | 'utilization' | 'status';

export function FleetScreen() {
  const { t, language } = useTranslation();
  const isId = language === 'id';
  const { fleet, autoMaintenance, setAutoMaintenance, scheduleMaintenance, unassignAircraft, setAllIdleAsStandbyReserve } = useGameStore();
  const { selectedAircraftId, selectAircraft, theme } = useUIStore();
  const isLight = theme === 'light';

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('registration');
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [showMaintenancePanel, setShowMaintenancePanel] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [showSortMenu, setShowSortMenu] = useState(false);

  const stats = useMemo(() => {
    const total = fleet.length;
    const available = fleet.filter(a => a.status === 'idle').length;
    const inService = fleet.filter(a => a.status === 'active').length;
    const inMaintenance = fleet.filter(a => a.status === 'maintenance').length;
    const grounded = fleet.filter(a => a.status === 'grounded').length;
    const avgAge = fleet.length > 0
      ? (fleet.reduce((sum, a) => sum + a.ageYears, 0) / fleet.length).toFixed(1)
      : '0.0';
    const totalSeats = fleet.reduce((sum, a) => sum + a.totalSeats, 0);
    const totalCargo = fleet.reduce((sum, a) => sum + (a.cargoCapacity || 0), 0);
    return { total, available, inService, inMaintenance, grounded, avgAge, totalSeats, totalCargo };
  }, [fleet]);

  const displayedFleet = useMemo(() => {
    let result = [...fleet];
    if (categoryFilter !== 'all') result = result.filter(a => a.category === categoryFilter);
    if (statusFilter !== 'all') result = result.filter(a => a.status === statusFilter);
    result.sort((a, b) => {
      switch (sortKey) {
        case 'registration': return a.registration.localeCompare(b.registration);
        case 'model': return a.modelName.localeCompare(b.modelName);
        case 'age': return a.ageYears - b.ageYears;
        case 'utilization': return b.utilizationRate - a.utilizationRate;
        case 'status': return a.status.localeCompare(b.status);
        default: return 0;
      }
    });
    return result;
  }, [fleet, categoryFilter, statusFilter, sortKey]);

  const selectedAircraft = fleet.find(a => a.id === selectedAircraftId) || null;
  const spotlightAircraft = selectedAircraft ?? displayedFleet[0] ?? fleet[0] ?? null;
  const spotlightFuelStars = spotlightAircraft
    ? (() => {
        const denom = spotlightAircraft.category === 'cargo'
          ? Math.max(10, spotlightAircraft.cargoCapacity * 4)
          : Math.max(40, spotlightAircraft.totalSeats);
        const ratio = spotlightAircraft.fuelBurn / denom;
        return ratio <= 15 ? 5 : ratio <= 21 ? 4 : ratio <= 28 ? 3 : ratio <= 36 ? 2 : 1;
      })()
    : 4;

  const summaryCards = [
    { label: t('totalAircraft'), value: stats.total, icon: Plane, color: 'text-[#60A5FA]', bg: 'bg-[#0E172F]' },
    { label: t('available'), value: stats.available, icon: Clock, color: 'text-[#3B82F6]', bg: 'bg-[#0E172F]' },
    { label: t('inService'), value: stats.inService, icon: CheckCircle, color: 'text-emerald-400', bg: 'bg-[#0E172F]' },
    { label: t('maintenanceBtn'), value: stats.inMaintenance, icon: Wrench, color: 'text-[#FBBF24]', bg: 'bg-[#0E172F]' },
    { label: t('grounded'), value: stats.grounded, icon: AlertTriangle, color: 'text-red-400', bg: 'bg-[#0E172F]' },
  ];

  return (
    <div className="flex h-full bg-[#081126] text-white overflow-hidden relative">
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="border-b border-[#1E2D4F] bg-[#0A1328]/80 px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1E4ED8] to-[#2563EB] flex items-center justify-center shadow-[0_6px_18px_rgba(37,99,235,0.4)] shrink-0">
              <Plane className="text-white" size={20} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">{t('fleetTitle')}</h1>
              <p className="text-xs text-slate-400 mt-0.5">{t('fleetSubtitle')}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setAutoMaintenance(!autoMaintenance)}
              title="Toggle Automatic Maintenance when cash is sufficient"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-colors text-xs font-semibold ${
                autoMaintenance
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400 hover:bg-emerald-900/50'
                  : 'bg-[#0E172F] border-[#1E2D4F] text-slate-400 hover:text-white'
              }`}
            >
              <ShieldCheck size={14} />
              {autoMaintenance ? t('autoMaintOn') : t('autoMaintOff')}
            </button>
            <button
              onClick={() => setShowMaintenancePanel(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-950/50 border border-[#FBBF24]/40 text-[#FBBF24] hover:bg-amber-900/40 transition-colors text-xs sm:text-sm font-semibold"
            >
              <Wrench size={14} />
              {t('maintenanceBtn')}
            </button>
            <button
              onClick={() => setShowPurchaseModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#1E4ED8] to-[#2563EB] hover:from-[#2563EB] hover:to-[#3B82F6] transition-all text-xs sm:text-sm font-bold shadow-[0_8px_22px_rgba(37,99,235,0.4)]"
            >
              <Plus size={14} />
              {t('acquireAircraftBtn')}
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="border-b border-[#1E2D4F] px-4 sm:px-6 py-3 flex-shrink-0 bg-[#0A1328]/45">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {summaryCards.map(card => (
              <div key={card.label} className={`flex items-center gap-3 p-3 rounded-xl ${card.bg} border border-[#1E2D4F]`}>
                <card.icon className={card.color} size={18} />
                <div>
                  <div className={`text-lg font-extrabold font-mono ${card.color}`}>{card.value}</div>
                  <div className="text-[11px] text-slate-400">{card.label}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-6 mt-3 pt-2.5 border-t border-[#1E2D4F]">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-400">
              <BarChart2 size={14} className="text-[#60A5FA]" />
              <span>Avg Age: <span className="text-slate-100 font-semibold font-mono">{stats.avgAge} yrs</span></span>
            </div>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-400">
              <Users size={14} className="text-[#60A5FA]" />
              <span>Total Seats: <span className="text-slate-100 font-semibold font-mono">{stats.totalSeats.toLocaleString()}</span></span>
            </div>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-400">
              <Package size={14} className="text-[#FBBF24]" />
              <span>Cargo Cap: <span className="text-slate-100 font-semibold font-mono">{Math.round(stats.totalCargo).toLocaleString()} t</span></span>
            </div>
          </div>
        </div>

        {/* Filter / Sort Bar */}
        <div className="border-b border-[#1E2D4F] px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3 flex-shrink-0 bg-[#0A1328]/70">
          <Filter size={14} className="text-slate-400" />

          <div className="relative">
            <button
              onClick={() => { setShowFilterMenu(!showFilterMenu); setShowSortMenu(false); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0E172F] border border-[#1E2D4F] text-xs sm:text-sm hover:border-[#3B82F6] transition-colors"
            >
              <span className="text-slate-400">Category:</span>
              <span className="text-slate-100 capitalize font-semibold">{categoryFilter}</span>
              <ChevronDown size={12} className="text-slate-400" />
            </button>
            {showFilterMenu && (
              <div className="absolute top-full mt-1 left-0 z-30 bg-[#0E172F] border border-[#1E2D4F] rounded-xl shadow-2xl w-44 py-1">
                {(['all', 'regional', 'narrow-body', 'wide-body', 'long-haul', 'cargo'] as CategoryFilter[]).map(cat => (
                  <button
                    key={cat}
                    onClick={() => { setCategoryFilter(cat); setShowFilterMenu(false); }}
                    className={`w-full text-left px-3 py-2 text-sm capitalize hover:bg-[#172546] transition-colors ${categoryFilter === cat ? 'text-[#60A5FA] font-semibold' : 'text-slate-300'}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-1.5 flex-wrap items-center">
            {(['all', 'active', 'maintenance', 'idle', 'grounded'] as StatusFilter[]).map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1 rounded-full text-xs capitalize font-semibold transition-colors ${
                  statusFilter === s
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#0E172F] border border-[#1E2D4F] text-slate-400 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
            {stats.available > 0 && (() => {
              const idlePlanes = fleet.filter(a => a.status === 'idle' && !a.assignedRouteId && !(a.assignedRouteIds?.length));
              const allIdleReserve = idlePlanes.length > 0 && idlePlanes.every(a => a.isStandbyReserve);
              if (idlePlanes.length === 0) return null;
              return (
                <button
                  type="button"
                  onClick={() => setAllIdleAsStandbyReserve(!allIdleReserve)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                    allIdleReserve
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/25'
                      : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                  }`}
                  title="Pesawat cadangan otomatis mengisi rute saat pesawat utama masuk maintenance atau grounded"
                >
                  {allIdleReserve
                    ? `✓ ${idlePlanes.length} Idle Siap Cadangan`
                    : `Jadikan ${idlePlanes.length} Idle Cadangan`}
                </button>
              );
            })()}
          </div>

          <div className="relative ml-auto">
            <button
              onClick={() => { setShowSortMenu(!showSortMenu); setShowFilterMenu(false); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0E172F] border border-[#1E2D4F] text-xs sm:text-sm hover:border-[#3B82F6] transition-colors"
            >
              <TrendingUp size={12} className="text-slate-400" />
              <span className="text-slate-400">Sort:</span>
              <span className="text-slate-100 capitalize font-semibold">{sortKey}</span>
              <ChevronDown size={12} className="text-slate-400" />
            </button>
            {showSortMenu && (
              <div className="absolute top-full mt-1 right-0 z-30 bg-[#0E172F] border border-[#1E2D4F] rounded-xl shadow-2xl w-40 py-1">
                {(['registration', 'model', 'age', 'utilization', 'status'] as SortKey[]).map(sk => (
                  <button
                    key={sk}
                    onClick={() => { setSortKey(sk); setShowSortMenu(false); }}
                    className={`w-full text-left px-3 py-2 text-sm capitalize hover:bg-[#172546] transition-colors ${sortKey === sk ? 'text-[#60A5FA] font-semibold' : 'text-slate-300'}`}
                  >
                    {sk}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center bg-[#0E172F] border border-[#1E2D4F] rounded-xl p-0.5">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'}`}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'table' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'}`}
            >
              <List size={14} />
            </button>
          </div>
        </div>

        {/* Aircraft Showcase + Grid/Table */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {spotlightAircraft && (
            <div className="rounded-2xl bg-[#0E172F] border border-[#1E2D4F] p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center shadow-[0_14px_40px_rgba(3,9,24,0.45)]">
              <div
                className={`${isLight ? '' : 'photo-card-dark'} lg:col-span-5 h-44 sm:h-48 rounded-xl border border-[#1E2D4F] relative overflow-hidden bg-cover bg-center`}
                style={{ backgroundImage: "url('/images/fleet-airliner.jpg')" }}
              >
                <div className={`absolute inset-0 bg-gradient-to-t ${isLight ? 'from-white/95 via-white/30 to-transparent' : 'from-[#081126]/90 via-transparent to-transparent'}`} />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2">
                  <div>
                    <span className={`text-[10px] font-bold uppercase tracking-widest ${isLight ? 'text-amber-600' : 'text-[#FBBF24] photo-card-gold'}`}>
                      {isId ? 'Sorotan Armada' : 'Fleet Spotlight'}
                    </span>
                    <p className={`text-lg font-extrabold leading-tight ${isLight ? 'text-slate-900' : 'text-white photo-card-ink'}`}>
                      {spotlightAircraft.modelName}
                    </p>
                  </div>
                  <span className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg border ${isLight ? 'bg-white/90 border-slate-300 text-blue-600' : 'bg-[#081126]/85 border-white/15 text-[#60A5FA] photo-card-sky'}`}>
                    {spotlightAircraft.registration}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-4 space-y-2.5 text-xs sm:text-sm">
                <div className="flex justify-between py-1.5 border-b border-[#1E2D4F]">
                  <span className="text-slate-400">{isId ? 'Kapasitas' : 'Capacity'}</span>
                  <span className="font-mono font-bold text-slate-100">
                    {spotlightAircraft.category === 'cargo'
                      ? `${spotlightAircraft.cargoCapacity} t Cargo`
                      : `${spotlightAircraft.totalSeats} seats`}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#1E2D4F]">
                  <span className="text-slate-400">{isId ? 'Jangkauan (Range)' : 'Range'}</span>
                  <span className="font-mono font-bold text-slate-100">{spotlightAircraft.range.toLocaleString()} km</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#1E2D4F]">
                  <span className="text-slate-400">{isId ? 'Kecepatan Jelajah' : 'Cruise Speed'}</span>
                  <span className="font-mono font-bold text-slate-100">{spotlightAircraft.cruiseSpeed} km/h</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-[#1E2D4F]">
                  <span className="text-slate-400">{isId ? 'Efisiensi Bahan Bakar' : 'Fuel Efficiency'}</span>
                  <span className="inline-flex items-center gap-0.5">
                    {Array.from({ length: 5 }, (_, idx) => (
                      <Star
                        key={idx}
                        size={13}
                        className={idx < spotlightFuelStars ? 'text-[#FBBF24] fill-[#FBBF24]' : 'text-slate-700'}
                      />
                    ))}
                  </span>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => selectAircraft(spotlightAircraft.id)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#14203B] border border-[#1E2D4F] hover:border-[#3B82F6] text-xs font-semibold text-slate-100 transition-colors"
                  >
                    {isId ? 'Lihat Detail' : 'View Details'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPurchaseModal(true)}
                    className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#1E4ED8] to-[#2563EB] hover:from-[#2563EB] hover:to-[#3B82F6] text-xs font-bold text-white shadow-sm transition-all"
                  >
                    {isId ? '+ Tambah Armada' : '+ Acquire Jet'}
                  </button>
                </div>
              </div>

              {/* Right Mini Selector List (Moodboard #2 Right Thumbnails) */}
              <div className="lg:col-span-3 space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {displayedFleet.slice(0, 6).map((ac) => (
                  <button
                    key={ac.id}
                    type="button"
                    onClick={() => selectAircraft(ac.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-all ${
                      spotlightAircraft.id === ac.id
                        ? 'bg-[#1E4ED8]/25 border-[#3B82F6] text-white'
                        : 'bg-[#081126]/70 border-[#1E2D4F] text-slate-300 hover:border-[#3B82F6]/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-[#60A5FA] truncate">{ac.registration}</p>
                      <p className="text-[11px] text-slate-400 truncate">{ac.modelName}</p>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{Math.round(ac.condition * 100)}%</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {displayedFleet.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Plane className="text-slate-600 mb-4" size={48} />
              <p className="text-slate-300 text-lg font-semibold">{t('noAircraftFound')}</p>
              <p className="text-slate-500 text-sm mt-1">
                {fleet.length === 0 ? t('fleetSubtitle') : 'Try adjusting your filters'}
              </p>
              {fleet.length === 0 && (
                <button
                  onClick={() => setShowPurchaseModal(true)}
                  className="mt-4 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1E4ED8] to-[#2563EB] hover:from-[#2563EB] hover:to-[#3B82F6] transition-all text-sm font-bold"
                >
                  <Plus size={14} />
                  {t('acquireAircraftBtn')}
                </button>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
              {displayedFleet.map(aircraft => (
                <AircraftCard
                  key={aircraft.id}
                  aircraft={aircraft}
                  onClick={() => selectAircraft(aircraft.id)}
                  onAssignClick={() => selectAircraft(aircraft.id)}
                  onMaintenanceClick={() => scheduleMaintenance(aircraft.id)}
                  onUnassignClick={() => unassignAircraft(aircraft.id)}
                  isSelected={aircraft.id === selectedAircraftId}
                />
              ))}
            </div>
          ) : (
            <div className="bg-[#0E172F] border border-[#1E2D4F] rounded-2xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#1E2D4F] bg-[#081126]">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Registration</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Model</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Route</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Condition</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Utilization</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Ownership</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2D4F]">
                  {displayedFleet.map(aircraft => {
                    const statusColors: Record<string, string> = {
                      active: 'text-emerald-400 bg-emerald-950/60',
                      maintenance: 'text-[#FBBF24] bg-amber-950/60',
                      idle: 'text-[#60A5FA] bg-blue-950/60',
                      grounded: 'text-red-400 bg-red-950/60',
                    };
                    return (
                      <tr
                        key={aircraft.id}
                        onClick={() => selectAircraft(aircraft.id)}
                        className="hover:bg-[#172546]/50 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3 font-mono text-[#60A5FA] font-bold">{aircraft.registration}</td>
                        <td className="px-4 py-3 text-slate-100 font-medium">{aircraft.modelName}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${statusColors[aircraft.status] || 'text-slate-400'}`}>
                            {aircraft.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-300 font-mono text-xs">{aircraft.assignedRouteLabel || <span className="text-slate-500">Unassigned</span>}</td>
                        <td className="px-4 py-3 font-mono text-slate-200">{Math.round(aircraft.condition * 100)}%</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-[#081126] rounded-full overflow-hidden">
                              <div className="h-full rounded-full bg-[#3B82F6]" style={{ width: `${aircraft.utilizationRate}%` }} />
                            </div>
                            <span className="text-slate-300 text-xs font-mono">{aircraft.utilizationRate}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${aircraft.ownership === 'owned' ? 'text-[#60A5FA] bg-blue-950/60' : 'text-[#FBBF24] bg-amber-950/60'}`}>
                            {aircraft.ownership === 'owned' ? 'Owned' : 'Leased'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                            <button onClick={() => selectAircraft(aircraft.id)} className="px-2.5 py-1 text-xs rounded-lg bg-[#14203B] hover:bg-[#1E4ED8] text-slate-200">
                              Manage
                            </button>
                            <button
                              onClick={() => scheduleMaintenance(aircraft.id)}
                              disabled={aircraft.status === 'maintenance'}
                              className="px-2.5 py-1 text-xs rounded-lg bg-[#14203B] hover:bg-amber-900/50 text-[#FBBF24] disabled:opacity-40"
                            >
                              Maint.
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {selectedAircraft && (
        <AircraftDetail
          aircraft={selectedAircraft}
          onClose={() => selectAircraft(null)}
        />
      )}

      {showMaintenancePanel && (
        <MaintenancePanel onClose={() => setShowMaintenancePanel(false)} />
      )}

      {showPurchaseModal && (
        <PurchaseAircraftModal onClose={() => setShowPurchaseModal(false)} />
      )}
    </div>
  );
}

export default FleetScreen;
