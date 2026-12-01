'use client';
// src/components/fleet/AircraftCard.tsx
import React from 'react';
import { Plane, AlertCircle, Wrench, Unlink } from 'lucide-react';
import type { Aircraft } from '../../types';

interface AircraftCardProps {
  aircraft: Aircraft;
  onClick: () => void;
  onAssignClick: () => void;
  onMaintenanceClick: () => void;
  onUnassignClick: () => void;
  isSelected: boolean;
}

const CATEGORY_GRADIENTS: Record<string, string> = {
  regional: 'from-teal-900 to-teal-700',
  'narrow-body': 'from-sky-900 to-sky-700',
  'wide-body': 'from-indigo-900 to-indigo-700',
  'long-haul': 'from-violet-900 to-violet-700',
  cargo: 'from-amber-900 to-amber-700',
};

const STATUS_CONFIG: Record<
  Aircraft['status'],
  { label: string; color: string; bg: string; dot: string }
> = {
  active: { label: 'Active', color: 'text-green-400', bg: 'bg-green-900/40 border-green-700/50', dot: 'bg-green-400' },
  maintenance: { label: 'Maintenance', color: 'text-amber-400', bg: 'bg-amber-900/40 border-amber-700/50', dot: 'bg-amber-400' },
  idle: { label: 'Idle', color: 'text-blue-400', bg: 'bg-blue-900/40 border-blue-700/50', dot: 'bg-blue-400' },
  grounded: { label: 'Grounded', color: 'text-red-400', bg: 'bg-red-900/40 border-red-700/50', dot: 'bg-red-400' },
};

export default function AircraftCard({
  aircraft,
  onClick,
  onAssignClick,
  onMaintenanceClick,
  onUnassignClick,
  isSelected,
}: AircraftCardProps) {
  const gradient = CATEGORY_GRADIENTS[aircraft.category] || 'from-slate-900 to-slate-700';
  const status = STATUS_CONFIG[aircraft.status];
  const conditionPct = Math.round(aircraft.condition * 100);
  const utilPct = Math.round(aircraft.utilizationRate);

  const utilizationColor =
    utilPct >= 75 ? 'bg-green-500' :
    utilPct >= 45 ? 'bg-sky-500' :
    utilPct >= 20 ? 'bg-amber-500' : 'bg-slate-600';

  const conditionColor =
    conditionPct >= 80 ? 'text-green-400' :
    conditionPct >= 50 ? 'text-amber-400' : 'text-red-400';

  return (
    <div
      onClick={onClick}
      className={`
        bg-[#111827] border rounded-xl overflow-hidden cursor-pointer
        hover:border-sky-600/60 transition-all duration-200 group
        ${isSelected ? 'border-sky-500 ring-1 ring-sky-500/30' : 'border-[#1e293b]'}
      `}
    >
      {/* Header banner */}
      <div className={`relative h-24 bg-gradient-to-br ${gradient} flex items-center justify-center overflow-hidden`}>
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-4 left-0 right-0 h-px bg-white/40" />
          <div className="absolute bottom-5 left-0 right-0 h-px bg-white/40" />
        </div>
        <div className="relative flex flex-col items-center gap-1">
          <Plane
            size={36}
            className="text-white/75 group-hover:text-white transition-colors"
            style={{ transform: 'rotate(-45deg)' }}
          />
          <span className="text-white/60 text-[11px] uppercase tracking-wider">{aircraft.category}</span>
        </div>
        <div
          className={`absolute top-2 right-2 px-2 py-0.5 rounded text-xs font-medium ${
            aircraft.ownership === 'owned'
              ? 'bg-sky-900/80 text-sky-300 border border-sky-700/50'
              : 'bg-purple-900/80 text-purple-300 border border-purple-700/50'
          }`}
        >
          {aircraft.ownership === 'owned' ? 'Owned' : 'Leased'}
        </div>
        {conditionPct < 80 && (
          <div className="absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-950/80 border border-red-700/50 text-red-300 text-[10px]">
            <AlertCircle size={12} />
            <span>Check Due</span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-4">
        <div className="flex items-start justify-between mb-2 gap-2">
          <div className="min-w-0">
            <p className="font-mono text-sky-400 font-bold text-base tracking-wider">{aircraft.registration}</p>
            <p className="text-white text-sm font-medium mt-0.5 truncate">{aircraft.modelName}</p>
          </div>
          <span className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium border shrink-0 ${status.bg} ${status.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
            {status.label}
          </span>
        </div>

        {/* Key stats */}
        <div className="grid grid-cols-3 gap-2 mt-3">
          <div className="bg-[#0d1424] rounded-lg p-2 text-center">
            <p className="text-white text-sm font-semibold">
              {aircraft.category === 'cargo' ? `${aircraft.cargoCapacity}t` : aircraft.totalSeats}
            </p>
            <p className="text-slate-500 text-xs mt-0.5">
              {aircraft.category === 'cargo' ? 'Payload' : 'Seats'}
            </p>
          </div>
          <div className="bg-[#0d1424] rounded-lg p-2 text-center">
            <p className="text-white text-sm font-semibold">{(aircraft.range / 1000).toFixed(1)}k</p>
            <p className="text-slate-500 text-xs mt-0.5">km Range</p>
          </div>
          <div className="bg-[#0d1424] rounded-lg p-2 text-center">
            <p className={`text-sm font-semibold ${conditionColor}`}>{conditionPct}%</p>
            <p className="text-slate-500 text-xs mt-0.5">Condition</p>
          </div>
        </div>

        {/* Assigned route */}
        <div className="mt-3 flex items-center gap-2 text-xs">
          <Plane size={12} className="text-slate-500 shrink-0" />
          {aircraft.assignedRouteLabel ? (
            <span className="text-slate-200 font-medium">{aircraft.assignedRouteLabel}</span>
          ) : (
            <span className="text-slate-500 italic">Unassigned</span>
          )}
          <span className="ml-auto text-slate-500">{aircraft.ageYears.toFixed(1)} yrs</span>
        </div>

        {/* Utilization */}
        <div className="mt-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-slate-500 text-xs">Utilization</span>
            <span className="text-slate-300 text-xs font-medium">{utilPct}%</span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-500 ${utilizationColor}`} style={{ width: `${utilPct}%` }} />
          </div>
        </div>

        {/* Quick actions */}
        <div className="mt-3 pt-3 border-t border-[#1e293b] flex gap-2" onClick={e => e.stopPropagation()}>
          <button
            onClick={onAssignClick}
            className="flex-1 py-1.5 text-xs rounded-lg bg-sky-900/30 border border-sky-700/40 text-sky-400 hover:bg-sky-900/50 transition-colors"
          >
            {aircraft.assignedRouteId ? 'Change Route' : 'Assign Route'}
          </button>
          <button
            onClick={onMaintenanceClick}
            disabled={aircraft.status === 'maintenance'}
            title="Schedule Maintenance"
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg bg-amber-900/30 border border-amber-700/40 text-amber-400 hover:bg-amber-900/50 disabled:opacity-40 transition-colors"
          >
            <Wrench size={12} />
          </button>
          {aircraft.assignedRouteId && (
            <button
              onClick={onUnassignClick}
              title="Unassign Route"
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 transition-colors"
            >
              <Unlink size={12} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
