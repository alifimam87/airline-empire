'use client';
// src/components/fleet/AircraftCard.tsx
import React from 'react';
import { Plane, AlertCircle, Wrench, Unlink, Star } from 'lucide-react';
import type { Aircraft } from '../../types';
import { useUIStore } from '../../store/uiStore';

interface AircraftCardProps {
  aircraft: Aircraft;
  onClick: () => void;
  onAssignClick: () => void;
  onMaintenanceClick: () => void;
  onUnassignClick: () => void;
  isSelected: boolean;
}

const CATEGORY_TINTS: Record<string, string> = {
  regional: 'from-cyan-950/75 via-[#081126]/65 to-[#0E172F]',
  'narrow-body': 'from-[#1E4ED8]/45 via-[#081126]/60 to-[#0E172F]',
  'wide-body': 'from-indigo-950/70 via-[#081126]/60 to-[#0E172F]',
  'long-haul': 'from-violet-950/70 via-[#081126]/60 to-[#0E172F]',
  cargo: 'from-amber-950/65 via-[#081126]/60 to-[#0E172F]',
};

const STATUS_CONFIG: Record<
  Aircraft['status'],
  { label: string; color: string; bg: string; dot: string }
> = {
  active: { label: 'Active', color: 'text-emerald-400', bg: 'bg-emerald-950/60 border-emerald-500/40', dot: 'bg-emerald-400' },
  maintenance: { label: 'Maintenance', color: 'text-[#FBBF24]', bg: 'bg-amber-950/60 border-[#FBBF24]/40', dot: 'bg-[#FBBF24]' },
  idle: { label: 'Idle', color: 'text-[#60A5FA]', bg: 'bg-blue-950/60 border-[#3B82F6]/40', dot: 'bg-[#60A5FA]' },
  grounded: { label: 'Grounded', color: 'text-red-400', bg: 'bg-red-950/60 border-red-500/40', dot: 'bg-red-400' },
};

function computeFuelStars(aircraft: Aircraft): number {
  const denom = aircraft.category === 'cargo' ? Math.max(10, aircraft.cargoCapacity * 4) : Math.max(40, aircraft.totalSeats);
  const burnPerUnit = aircraft.fuelBurn / denom;
  if (burnPerUnit <= 15) return 5;
  if (burnPerUnit <= 21) return 4;
  if (burnPerUnit <= 28) return 3;
  if (burnPerUnit <= 36) return 2;
  return 1;
}

export default function AircraftCard({
  aircraft,
  onClick,
  onAssignClick,
  onMaintenanceClick,
  onUnassignClick,
  isSelected,
}: AircraftCardProps) {
  const isLight = useUIStore((s) => s.theme === 'light');
  const tint = isLight
    ? 'from-sky-50/75 via-white/45 to-white/95'
    : (CATEGORY_TINTS[aircraft.category] || 'from-slate-900/70 via-[#081126]/65 to-[#0E172F]');
  const status = STATUS_CONFIG[aircraft.status];
  const conditionPct = Math.round(aircraft.condition * 100);
  const utilPct = Math.round(aircraft.utilizationRate);
  const fuelStars = computeFuelStars(aircraft);

  const utilizationColor =
    utilPct >= 75 ? 'bg-emerald-500' :
    utilPct >= 45 ? 'bg-[#3B82F6]' :
    utilPct >= 20 ? 'bg-[#FBBF24]' : 'bg-slate-600';

  const conditionColor =
    conditionPct >= 80 ? 'text-emerald-400' :
    conditionPct >= 50 ? 'text-[#FBBF24]' : 'text-red-400';

  return (
    <div
      onClick={onClick}
      className={`
        bg-[#0E172F] border rounded-2xl overflow-hidden cursor-pointer
        hover:border-[#3B82F6]/60 hover:shadow-[0_12px_32px_rgba(30,78,216,0.2)] transition-all duration-200 group
        ${isSelected ? 'border-[#3B82F6] ring-1 ring-[#3B82F6]/40 shadow-[0_12px_36px_rgba(37,99,235,0.28)]' : 'border-[#1E2D4F]'}
      `}
    >
      {/* Photorealistic Airliner Visual Header */}
      <div
        className={`${isLight ? '' : 'photo-card-dark'} relative h-28 overflow-hidden bg-cover bg-center`}
        style={{ backgroundImage: "url('/images/fleet-airliner.jpg')" }}
      >
        <div className={`absolute inset-0 bg-gradient-to-b ${tint}`} />
        <div className="relative h-full p-3 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            {conditionPct < 80 ? (
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-950/85 border border-red-500/50 text-red-200 text-[10px] font-semibold">
                <AlertCircle size={11} />
                <span>Check Due</span>
              </div>
            ) : (
              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${isLight ? 'bg-white/90 border-slate-300 text-slate-800' : 'bg-[#081126]/75 border-white/15 text-slate-200 photo-card-ink'}`}>
                {aircraft.category}
              </span>
            )}
            <div className="flex items-center gap-1.5">
              {aircraft.isStandbyReserve && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-emerald-950/85 border-emerald-500/50 text-emerald-300">
                  Cadangan
                </span>
              )}
              <div
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                  aircraft.ownership === 'owned'
                    ? 'bg-[#1E4ED8]/80 text-white border-[#60A5FA]/40'
                    : 'bg-[#081126]/80 text-[#FBBF24] border-[#FBBF24]/40'
                }`}
              >
                {aircraft.ownership === 'owned' ? 'Owned' : 'Leased'}
              </div>
            </div>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className={`font-mono font-extrabold text-sm tracking-wider leading-none ${isLight ? 'text-blue-700' : 'text-[#60A5FA] photo-card-sky'}`}>
                {aircraft.registration}
              </p>
              <p className={`text-sm font-bold mt-1 truncate ${isLight ? 'text-slate-900' : 'text-white photo-card-ink'}`}>{aircraft.modelName}</p>
            </div>
            <div className={`flex items-center gap-0.5 px-1.5 py-1 rounded-lg border shrink-0 ${isLight ? 'bg-white/90 border-slate-300' : 'bg-[#081126]/80 border-white/10'}`} title="Fuel Efficiency">
              {Array.from({ length: 5 }, (_, idx) => (
                <Star
                  key={idx}
                  size={10}
                  className={idx < fuelStars ? 'text-[#FBBF24] fill-[#FBBF24]' : 'text-slate-600'}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs text-slate-400 truncate">
            {aircraft.manufacturer} · {aircraft.ageYears.toFixed(1)} yrs
          </span>
          <span className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${status.bg} ${status.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
            {status.label}
          </span>
        </div>

        {/* Key Specs */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-[#081126]/85 border border-[#1E2D4F] rounded-xl p-2 text-center">
            <p className="text-slate-100 text-sm font-bold font-mono">
              {aircraft.category === 'cargo' ? `${aircraft.cargoCapacity}t` : aircraft.totalSeats}
            </p>
            <p className="text-slate-400 text-[10px] uppercase tracking-wider mt-0.5">
              {aircraft.category === 'cargo' ? 'Payload' : 'Capacity'}
            </p>
          </div>
          <div className="bg-[#081126]/85 border border-[#1E2D4F] rounded-xl p-2 text-center">
            <p className="text-slate-100 text-sm font-bold font-mono">{aircraft.range.toLocaleString()}</p>
            <p className="text-slate-400 text-[10px] uppercase tracking-wider mt-0.5">km Range</p>
          </div>
          <div className="bg-[#081126]/85 border border-[#1E2D4F] rounded-xl p-2 text-center">
            <p className={`text-sm font-bold font-mono ${conditionColor}`}>{conditionPct}%</p>
            <p className="text-slate-400 text-[10px] uppercase tracking-wider mt-0.5">Condition</p>
          </div>
        </div>

        {/* Assigned route */}
        <div className="mt-3 flex items-center gap-2 text-xs bg-[#081126]/65 border border-[#1E2D4F]/70 rounded-lg px-2.5 py-1.5">
          <Plane size={12} className="text-[#60A5FA] shrink-0" />
          {aircraft.assignedRouteLabel ? (
            <span className="text-slate-200 font-mono font-semibold truncate">{aircraft.assignedRouteLabel}</span>
          ) : (
            <span className="text-slate-500 italic">Unassigned</span>
          )}
        </div>

        {/* Utilization */}
        <div className="mt-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-slate-400 text-xs">Daily Utilization</span>
            <span className="text-slate-200 font-mono text-xs font-bold">{utilPct}%</span>
          </div>
          <div className="h-1.5 bg-[#081126] rounded-full overflow-hidden border border-[#1E2D4F]">
            <div className={`h-full rounded-full transition-all duration-500 ${utilizationColor}`} style={{ width: `${utilPct}%` }} />
          </div>
        </div>

        {/* Quick actions */}
        <div className="mt-3.5 pt-3 border-t border-[#1E2D4F] flex gap-2" onClick={e => e.stopPropagation()}>
          <button
            onClick={onAssignClick}
            className="flex-1 py-1.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-[#1E4ED8] to-[#2563EB] hover:from-[#2563EB] hover:to-[#3B82F6] text-white transition-all shadow-sm"
          >
            {aircraft.assignedRouteId ? 'View Details' : 'Assign Route'}
          </button>
          <button
            onClick={onMaintenanceClick}
            disabled={aircraft.status === 'maintenance'}
            title="Schedule Maintenance"
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-xl bg-amber-950/60 border border-[#FBBF24]/40 text-[#FBBF24] hover:bg-amber-900/50 disabled:opacity-40 transition-colors"
          >
            <Wrench size={12} />
          </button>
          {aircraft.assignedRouteId && (
            <button
              onClick={onUnassignClick}
              title="Unassign Route"
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-xl bg-[#14203B] border border-[#1E2D4F] text-slate-300 hover:border-[#3B82F6] transition-colors"
            >
              <Unlink size={12} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
