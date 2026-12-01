'use client';
// src/components/screens/FleetScreen.tsx
import React, { useState, useMemo } from 'react';
import {
  Plane, Plus, LayoutGrid, List, Filter, ChevronDown,
  Wrench, CheckCircle, Clock, AlertTriangle, TrendingUp,
  Package, Users, BarChart2, ShieldCheck,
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
  const { t } = useTranslation();
  const { fleet, autoMaintenance, setAutoMaintenance, scheduleMaintenance, unassignAircraft } = useGameStore();
  const { selectedAircraftId, selectAircraft } = useUIStore();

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

  const summaryCards = [
    { label: t('totalAircraft'), value: stats.total, icon: Plane, color: 'text-sky-400', bg: 'bg-sky-900/20' },
    { label: t('available'), value: stats.available, icon: Clock, color: 'text-blue-400', bg: 'bg-blue-900/20' },
    { label: t('inService'), value: stats.inService, icon: CheckCircle, color: 'text-green-400', bg: 'bg-green-900/20' },
    { label: t('maintenanceBtn'), value: stats.inMaintenance, icon: Wrench, color: 'text-amber-400', bg: 'bg-amber-900/20' },
    { label: t('grounded'), value: stats.grounded, icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-900/20' },
  ];

  return (
    <div className="flex h-full bg-[#0a0f1e] text-white overflow-hidden relative">
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="border-b border-[#1e293b] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-3">
            <Plane className="text-sky-400 shrink-0" size={24} />
            <div>
              <h1 className="text-xl font-bold">{t('fleetTitle')}</h1>
              <p className="text-xs text-slate-400 mt-0.5">{t('fleetSubtitle')}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setAutoMaintenance(!autoMaintenance)}
              title="Toggle Automatic Maintenance when cash is sufficient"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border transition-colors text-xs font-semibold ${
                autoMaintenance
                  ? 'bg-emerald-900/30 border-emerald-700/50 text-emerald-400 hover:bg-emerald-900/50'
                  : 'bg-[#111827] border-[#1e293b] text-slate-400 hover:text-white'
              }`}
            >
              <ShieldCheck size={14} />
              {autoMaintenance ? t('autoMaintOn') : t('autoMaintOff')}
            </button>
            <button
              onClick={() => setShowMaintenancePanel(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-900/30 border border-amber-700/50 text-amber-400 hover:bg-amber-900/50 transition-colors text-sm"
            >
              <Wrench size={14} />
              {t('maintenanceBtn')}
            </button>
            <button
              onClick={() => setShowPurchaseModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 transition-colors text-sm font-medium"
            >
              <Plus size={14} />
              {t('acquireAircraftBtn')}
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="border-b border-[#1e293b] px-6 py-3 flex-shrink-0">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {summaryCards.map(card => (
              <div key={card.label} className={`flex items-center gap-3 p-3 rounded-lg ${card.bg} border border-white/5`}>
                <card.icon className={card.color} size={18} />
                <div>
                  <div className={`text-lg font-bold ${card.color}`}>{card.value}</div>
                  <div className="text-xs text-slate-400">{card.label}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-6 mt-3 pt-3 border-t border-[#1e293b]">
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <BarChart2 size={14} className="text-slate-500" />
              <span>Avg Age: <span className="text-white font-medium">{stats.avgAge} yrs</span></span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Users size={14} className="text-slate-500" />
              <span>Total Seats: <span className="text-white font-medium">{stats.totalSeats.toLocaleString()}</span></span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Package size={14} className="text-slate-500" />
              <span>Cargo Cap: <span className="text-white font-medium">{Math.round(stats.totalCargo).toLocaleString()} t</span></span>
            </div>
          </div>
        </div>

        {/* Filter / Sort Bar */}
        <div className="border-b border-[#1e293b] px-6 py-3 flex flex-wrap items-center gap-3 flex-shrink-0 bg-[#0d1424]">
          <Filter size={14} className="text-slate-400" />

          <div className="relative">
            <button
              onClick={() => { setShowFilterMenu(!showFilterMenu); setShowSortMenu(false); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] border border-[#1e293b] text-sm hover:border-sky-600/50 transition-colors"
            >
              <span className="text-slate-400">Category:</span>
              <span className="text-white capitalize">{categoryFilter}</span>
              <ChevronDown size={12} className="text-slate-400" />
            </button>
            {showFilterMenu && (
              <div className="absolute top-full mt-1 left-0 z-30 bg-[#111827] border border-[#1e293b] rounded-lg shadow-xl w-44 py-1">
                {(['all', 'regional', 'narrow-body', 'wide-body', 'long-haul', 'cargo'] as CategoryFilter[]).map(cat => (
                  <button
                    key={cat}
                    onClick={() => { setCategoryFilter(cat); setShowFilterMenu(false); }}
                    className={`w-full text-left px-3 py-2 text-sm capitalize hover:bg-[#1e293b] transition-colors ${categoryFilter === cat ? 'text-sky-400' : 'text-slate-300'}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-1.5 flex-wrap">
            {(['all', 'active', 'maintenance', 'idle', 'grounded'] as StatusFilter[]).map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1 rounded-full text-xs capitalize transition-colors ${
                  statusFilter === s
                    ? 'bg-sky-600 text-white'
                    : 'bg-[#111827] border border-[#1e293b] text-slate-400 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="relative ml-auto">
            <button
              onClick={() => { setShowSortMenu(!showSortMenu); setShowFilterMenu(false); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] border border-[#1e293b] text-sm hover:border-sky-600/50 transition-colors"
            >
              <TrendingUp size={12} className="text-slate-400" />
              <span className="text-slate-400">Sort:</span>
              <span className="text-white capitalize">{sortKey}</span>
              <ChevronDown size={12} className="text-slate-400" />
            </button>
            {showSortMenu && (
              <div className="absolute top-full mt-1 right-0 z-30 bg-[#111827] border border-[#1e293b] rounded-lg shadow-xl w-40 py-1">
                {(['registration', 'model', 'age', 'utilization', 'status'] as SortKey[]).map(sk => (
                  <button
                    key={sk}
                    onClick={() => { setSortKey(sk); setShowSortMenu(false); }}
                    className={`w-full text-left px-3 py-2 text-sm capitalize hover:bg-[#1e293b] transition-colors ${sortKey === sk ? 'text-sky-400' : 'text-slate-300'}`}
                  >
                    {sk}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center bg-[#111827] border border-[#1e293b] rounded-lg p-0.5">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded transition-colors ${viewMode === 'grid' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded transition-colors ${viewMode === 'table' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              <List size={14} />
            </button>
          </div>
        </div>

        {/* Aircraft Grid/Table */}
        <div className="flex-1 overflow-y-auto p-6">
          {displayedFleet.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <Plane className="text-slate-600 mb-4" size={48} />
              <p className="text-slate-400 text-lg font-medium">{t('noAircraftFound')}</p>
              <p className="text-slate-500 text-sm mt-1">
                {fleet.length === 0 ? t('fleetSubtitle') : 'Try adjusting your filters'}
              </p>
              {fleet.length === 0 && (
                <button
                  onClick={() => setShowPurchaseModal(true)}
                  className="mt-4 flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 transition-colors text-sm font-medium"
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
            <div className="bg-[#111827] border border-[#1e293b] rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#1e293b] bg-[#0d1424]">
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
                <tbody className="divide-y divide-[#1e293b]">
                  {displayedFleet.map(aircraft => {
                    const statusColors: Record<string, string> = {
                      active: 'text-green-400 bg-green-900/30',
                      maintenance: 'text-amber-400 bg-amber-900/30',
                      idle: 'text-blue-400 bg-blue-900/30',
                      grounded: 'text-red-400 bg-red-900/30',
                    };
                    return (
                      <tr
                        key={aircraft.id}
                        onClick={() => selectAircraft(aircraft.id)}
                        className="hover:bg-[#1e293b]/50 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3 font-mono text-sky-400 font-medium">{aircraft.registration}</td>
                        <td className="px-4 py-3 text-white">{aircraft.modelName}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusColors[aircraft.status] || 'text-slate-400'}`}>
                            {aircraft.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-300">{aircraft.assignedRouteLabel || <span className="text-slate-500">Unassigned</span>}</td>
                        <td className="px-4 py-3 font-mono text-slate-200">{Math.round(aircraft.condition * 100)}%</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                              <div className="h-full rounded-full bg-sky-500" style={{ width: `${aircraft.utilizationRate}%` }} />
                            </div>
                            <span className="text-slate-300 text-xs">{aircraft.utilizationRate}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded text-xs ${aircraft.ownership === 'owned' ? 'text-sky-400 bg-sky-900/30' : 'text-purple-400 bg-purple-900/30'}`}>
                            {aircraft.ownership === 'owned' ? 'Owned' : 'Leased'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                            <button onClick={() => selectAircraft(aircraft.id)} className="px-2 py-1 text-xs rounded bg-[#1e293b] hover:bg-[#273548] text-slate-300">
                              Manage
                            </button>
                            <button
                              onClick={() => scheduleMaintenance(aircraft.id)}
                              disabled={aircraft.status === 'maintenance'}
                              className="px-2 py-1 text-xs rounded bg-[#1e293b] hover:bg-[#273548] text-amber-300 disabled:opacity-40"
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
