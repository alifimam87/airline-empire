'use client';
// src/components/fleet/AircraftDetail.tsx
import { useState } from 'react';
import { X, Plane, Wrench, DollarSign, Map, Armchair, Trash2 } from 'lucide-react';
import type { Aircraft } from '../../types';
import { useGameStore } from '../../store/gameStore';
import { AIRCRAFT_MODELS_BY_ID } from '../../data/aircraft';
import { aircraftManager } from '../../engine/AircraftManager';
import { formatCurrency, dateToGameDate } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import CabinConfigurator from './CabinConfigurator';

interface AircraftDetailProps {
  aircraft: Aircraft;
  onClose: () => void;
}

export default function AircraftDetail({ aircraft, onClose }: AircraftDetailProps) {
  const [tab, setTab] = useState<'overview' | 'cabin' | 'economics' | 'maintenance' | 'assign'>('overview');
  const {
    routes,
    assignAircraftToRoute,
    unassignAircraft,
    updateCabinConfig,
    scheduleMaintenance,
    sellAircraft,
    returnLeasedAircraft,
  } = useGameStore();

  const model = AIRCRAFT_MODELS_BY_ID[aircraft.modelId];
  const conditionPct = Math.round(aircraft.condition * 100);
  const maintCost = aircraftManager.calculateMaintenanceCost(aircraft);
  const saleValue = aircraftManager.calculateSaleValue(aircraft);

  const compatibleRoutes = routes.filter(r => r.distanceKm <= aircraft.range);

  return (
    <aside className="w-[420px] flex-shrink-0 bg-[#0d1529] border-l border-[#1e293b] flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-lg font-bold text-sky-400">{aircraft.registration}</span>
            <Badge variant={aircraft.status} dot>{aircraft.status}</Badge>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">{aircraft.modelName}</p>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2235]">
          <X size={16} />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-4 pt-3 border-b border-[#1e293b] flex gap-1 overflow-x-auto">
        {[
          { id: 'overview', label: 'Specs', icon: Plane },
          { id: 'cabin', label: 'Cabin', icon: Armchair },
          { id: 'economics', label: 'Econ', icon: DollarSign },
          { id: 'maintenance', label: 'Maint.', icon: Wrench },
          { id: 'assign', label: 'Route', icon: Map },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'border-sky-500 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <t.icon size={12} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                { label: 'Range', value: `${aircraft.range.toLocaleString()} km` },
                { label: 'Cruise Speed', value: `${aircraft.cruiseSpeed} km/h` },
                { label: 'Fuel Burn', value: `${aircraft.fuelBurn.toLocaleString()} kg/hr` },
                { label: 'Min Runway', value: `${aircraft.minRunwayLength.toLocaleString()} m` },
                { label: 'Total Seats', value: `${aircraft.totalSeats} (Y${aircraft.economySeats}/J${aircraft.businessSeats}/F${aircraft.firstSeats})` },
                { label: 'Cargo Payload', value: `${aircraft.cargoCapacity} tonnes` },
                { label: 'Age', value: `${aircraft.ageYears.toFixed(1)} years` },
                { label: 'Flight Hours', value: `${Math.round(aircraft.totalFlightHours).toLocaleString()} hrs` },
              ].map(item => (
                <div key={item.label} className="bg-[#111827] border border-[#1e293b] rounded-lg p-3">
                  <p className="text-slate-500 mb-0.5">{item.label}</p>
                  <p className="text-slate-200 font-semibold">{item.value}</p>
                </div>
              ))}
            </div>
            {model?.description && (
              <p className="text-xs text-slate-400 leading-relaxed bg-[#111827] border border-[#1e293b] rounded-lg p-3">
                {model.description}
              </p>
            )}
          </div>
        )}

        {tab === 'cabin' && (
          <CabinConfigurator
            aircraft={aircraft}
            contextKey={`ac:${aircraft.id}`}
            scopeNote={`Berlaku khusus untuk pesawat ${aircraft.registration} (${aircraft.assignedRouteLabel || 'Idle'}) — tidak mengubah pesawat tipe sama di rute lain.`}
            onSave={(cfg) => updateCabinConfig(aircraft.id, cfg)}
          />
        )}

        {tab === 'economics' && (
          <div className="space-y-3 text-xs">
            {[
              { label: 'Ownership', value: aircraft.ownership === 'owned' ? 'Owned' : 'Operating Lease' },
              { label: 'Purchase / Book Value', value: formatCurrency(aircraft.currentValue) },
              ...(aircraft.ownership === 'owned'
                ? [{ label: 'Est. Resale Value', value: formatCurrency(saleValue) }]
                : [{ label: 'Monthly Lease Payment', value: `${formatCurrency(aircraft.monthlyLeaseCost)}/mo` }]),
              { label: 'Total Revenue Generated', value: formatCurrency(aircraft.totalRevenueGenerated) },
              { label: 'Lifetime Fuel Spend', value: formatCurrency(aircraft.totalFuelCost) },
              { label: 'Lifetime Maintenance Spend', value: formatCurrency(aircraft.totalMaintenanceCost) },
              { label: 'Utilization Rate', value: `${aircraft.utilizationRate}%` },
            ].map(row => (
              <div key={row.label} className="flex justify-between py-2 border-b border-[#1e293b]">
                <span className="text-slate-400">{row.label}</span>
                <span className="font-mono text-slate-200 font-semibold">{row.value}</span>
              </div>
            ))}

            <div className="pt-4">
              {aircraft.ownership === 'owned' ? (
                <Button
                  variant="danger"
                  className="w-full"
                  onClick={() => { sellAircraft(aircraft.id); onClose(); }}
                >
                  <Trash2 size={14} /> Sell Aircraft ({formatCurrency(saleValue, 'USD', true)})
                </Button>
              ) : (
                <Button
                  variant="danger"
                  className="w-full"
                  onClick={() => { returnLeasedAircraft(aircraft.id); onClose(); }}
                >
                  <Trash2 size={14} /> Return Lease (Fee: {formatCurrency(aircraft.monthlyLeaseCost * 1.5, 'USD', true)})
                </Button>
              )}
            </div>
          </div>
        )}

        {tab === 'maintenance' && (
          <div className="space-y-4">
            <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-slate-400">Airframe Condition</span>
                <span className={`text-lg font-bold font-mono ${conditionPct >= 80 ? 'text-emerald-400' : conditionPct >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                  {conditionPct}%
                </span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${conditionPct >= 80 ? 'bg-emerald-500' : conditionPct >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                  style={{ width: `${conditionPct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Aircraft below 80% face higher delay risk; below 5% are automatically grounded.
              </p>
            </div>

            <Button
              variant="amber"
              className="w-full"
              disabled={aircraft.status === 'maintenance'}
              onClick={() => scheduleMaintenance(aircraft.id)}
            >
              <Wrench size={14} />
              {aircraft.status === 'maintenance'
                ? `In Hangar (${aircraft.maintenanceDaysRemaining}d remaining)`
                : `Schedule Check (${formatCurrency(maintCost)})`}
            </Button>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-400 uppercase">Maintenance History</h4>
              {aircraft.maintenanceHistory.length === 0 ? (
                <p className="text-xs text-slate-600 py-4 text-center">No checks logged yet.</p>
              ) : (
                aircraft.maintenanceHistory.map(rec => (
                  <div key={rec.id} className="bg-[#111827] border border-[#1e293b] rounded-lg p-3 text-xs flex justify-between">
                    <div>
                      <p className="text-slate-200 font-medium">{rec.description}</p>
                      <p className="text-slate-500">{dateToGameDate(new Date(rec.date))}</p>
                    </div>
                    <span className="text-amber-400 font-mono">{formatCurrency(rec.cost)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'assign' && (
          <div className="space-y-3">
            {aircraft.assignedRouteId && (
              <div className="bg-sky-900/20 border border-sky-700/40 rounded-lg p-3 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">Currently Assigned</p>
                  <p className="text-sm font-bold text-sky-300">{aircraft.assignedRouteLabel}</p>
                </div>
                <Button size="xs" variant="outline" onClick={() => unassignAircraft(aircraft.id)}>
                  Unassign
                </Button>
              </div>
            )}

            <h4 className="text-xs font-semibold text-slate-400 uppercase">Compatible Routes ({compatibleRoutes.length})</h4>
            {compatibleRoutes.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No routes within this aircraft&apos;s {aircraft.range.toLocaleString()} km range. Open a route in the Routes screen first.
              </p>
            ) : (
              compatibleRoutes.map(r => {
                const countOnRoute = (r.assignedAircraftIds ?? (r.assignedAircraftId ? [r.assignedAircraftId] : [])).length;
                const isHere = aircraft.assignedRouteId === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => assignAircraftToRoute(aircraft.id, r.id)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition-all ${
                      isHere
                        ? 'bg-sky-900/30 border-sky-600 text-sky-200'
                        : 'bg-[#111827] border-[#1e293b] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{r.flightNumber}: {r.originIata} ↔ {r.destIata}</span>
                      <span>{Math.round(r.distanceKm).toLocaleString()} km</span>
                    </div>
                    <div className="flex justify-between text-slate-500 mt-1">
                      <span>{r.frequencyPerWeek}x/week · LF {Math.round(r.loadFactor * 100)}%</span>
                      <span>{isHere ? 'Assigned here' : `${countOnRoute} aircraft on route`}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
