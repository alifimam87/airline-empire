'use client';
// src/components/fleet/AircraftDetail.tsx
import { useState, useMemo, useEffect } from 'react';
import { X, Plane, Wrench, DollarSign, Map as MapIcon, Armchair, Trash2, Clock, Plus, RotateCcw, Wifi } from 'lucide-react';
import type { Aircraft } from '../../types';
import { useGameStore } from '../../store/gameStore';
import { AIRCRAFT_MODELS_BY_ID } from '../../data/aircraft';
import { AIRPORTS_BY_IATA, searchAirports } from '../../data/airports';
import { aircraftManager } from '../../engine/AircraftManager';
import { getDepartureTimeOptions, resolveRouteItinerary } from '../../engine/FlightSchedule';
import { calculateDistance, formatCurrency, dateToGameDate, cn } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ConfirmModal } from '../ui/ConfirmModal';
import CabinConfigurator from './CabinConfigurator';

interface AircraftDetailProps {
  aircraft: Aircraft;
  onClose: () => void;
}

export default function AircraftDetail({ aircraft, onClose }: AircraftDetailProps) {
  const [tab, setTab] = useState<'overview' | 'cabin' | 'economics' | 'maintenance' | 'assign'>('overview');
  const [confirmAction, setConfirmAction] = useState<'sell' | 'return_lease' | null>(null);
  const [assignMode, setAssignMode] = useState<'single' | 'multileg'>(() =>
    aircraft.rotation && aircraft.rotation.waypoints.length >= 3 ? 'multileg' : 'single'
  );
  const {
    airline,
    hubs,
    routes,
    assignAircraftToRoute,
    assignAircraftRotation,
    unassignAircraft,
    unassignAircraftFromRoute,
    updateCabinConfig,
    updateAircraftDepartureHour,
    updateAircraftSchedule,
    scheduleMaintenance,
    sellAircraft,
    returnLeasedAircraft,
    upgradeAircraftWifiIfe,
    renameAircraftNickname,
    toggleAircraftStandbyReserve,
  } = useGameStore();
  const cash = useGameStore((s) => s.cash);
  const [nicknameDraft, setNicknameDraft] = useState(aircraft.nickname ?? '');

  const hubIatas = useMemo(() => hubs.map(h => h.iata), [hubs]);
  const defaultHub = airline?.hubIata || hubIatas[0] || '';

  const [rotWaypoints, setRotWaypoints] = useState<string[]>(() =>
    aircraft.rotation?.waypoints?.length ? aircraft.rotation.waypoints : (defaultHub ? [defaultHub] : [])
  );
  const [rotRouteIds, setRotRouteIds] = useState<string[]>(() => aircraft.rotation?.routeIds ?? []);
  const [rotSearch, setRotSearch] = useState('');

  useEffect(() => {
    setRotWaypoints(aircraft.rotation?.waypoints?.length ? aircraft.rotation.waypoints : (defaultHub ? [defaultHub] : []));
    setRotRouteIds(aircraft.rotation?.routeIds ?? []);
  }, [aircraft.id, aircraft.rotation, defaultHub]);

  const currentRotStop = rotWaypoints[rotWaypoints.length - 1] ?? defaultHub;
  const currentStopAp = AIRPORTS_BY_IATA[currentRotStop];

  const compatibleRoutes = routes.filter(r => r.distanceKm <= aircraft.range);
  const connectedRoutes = useMemo(() => {
    if (!currentRotStop) return compatibleRoutes;
    return compatibleRoutes.filter(
      r => r.originIata === currentRotStop || (!r.isOneWay && r.destIata === currentRotStop)
    );
  }, [compatibleRoutes, currentRotStop]);

  const rotCandidateAirports = useMemo(() => {
    if (!currentStopAp) return [];
    return searchAirports(rotSearch, 40, currentRotStop).filter(ap => {
      const d = calculateDistance(currentStopAp.lat, currentStopAp.lng, ap.lat, ap.lng);
      return d <= aircraft.range;
    });
  }, [rotSearch, currentRotStop, currentStopAp, aircraft.range]);

  const rotValidation = useMemo(() => {
    if (rotWaypoints.length < 2) return null;
    const isTwo = rotWaypoints.length === 2;
    return resolveRouteItinerary(rotWaypoints, hubIatas, {
      allowOneWayToHub: true,
      autoCompleteNonHub: isTwo,
    });
  }, [rotWaypoints, hubIatas]);

  const rotReturnHub = hubIatas.includes(rotWaypoints[0] ?? '') ? rotWaypoints[0] : defaultHub;

  const model = AIRCRAFT_MODELS_BY_ID[aircraft.modelId];
  const conditionPct = Math.round(aircraft.condition * 100);
  const maintCost = aircraftManager.calculateMaintenanceCost(aircraft);
  const saleValue = aircraftManager.calculateSaleValue(aircraft);

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px] z-30 xl:hidden"
        onClick={onClose}
      />
      <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[420px] xl:static xl:w-[420px] flex-shrink-0 bg-[#0d1529] border-l border-[#1e293b] flex flex-col h-full overflow-hidden shadow-2xl xl:shadow-none">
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
          { id: 'assign', label: 'Route', icon: MapIcon },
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
            <div className="bg-[#111827] border border-[#1e293b] rounded-lg p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-slate-300 font-semibold flex items-center gap-1.5">
                    <Clock size={12} className="text-sky-400" /> Jam Terbang Pergi
                  </p>
                  <p className="text-[11px] text-slate-500">Default 07:00 — khusus pesawat ini</p>
                </div>
                <select
                  value={aircraft.preferredDepartureHour ?? 7}
                  onChange={(e) => updateAircraftDepartureHour(aircraft.id, Number(e.target.value))}
                  className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-2.5 py-1.5 font-mono text-sky-400"
                >
                  {getDepartureTimeOptions(aircraft.preferredDepartureHour ?? 7).map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1e293b]">
                <div>
                  <p className="text-slate-300 font-semibold flex items-center gap-1.5">
                    <Clock size={12} className="text-cyan-400" /> Jam Pulang / Turnaround
                  </p>
                  <p className="text-[11px] text-slate-500">Mis. pergi 05:00 &amp; pulang 17:00</p>
                </div>
                <select
                  value={aircraft.preferredReturnHour == null ? 'auto' : String(aircraft.preferredReturnHour)}
                  onChange={(e) =>
                    updateAircraftSchedule(
                      aircraft.id,
                      aircraft.preferredDepartureHour ?? 7,
                      e.target.value === 'auto' ? null : Number(e.target.value)
                    )
                  }
                  className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-2.5 py-1.5 font-mono text-cyan-400"
                >
                  <option value="auto">Auto (Tercepat)</option>
                  {getDepartureTimeOptions(aircraft.preferredReturnHour ?? undefined).map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
            {model?.description && (
              <p className="text-xs text-slate-400 leading-relaxed bg-[#111827] border border-[#1e293b] rounded-lg p-3">
                {model.description}
              </p>
            )}

            {/* Aircraft Nickname & Cabin Wi-Fi / IFE Retrofit */}
            <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-3.5 space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={nicknameDraft}
                  onChange={(e) => setNicknameDraft(e.target.value)}
                  placeholder="Julukan pesawat (mis. Spirit of Nusantara)..."
                  className="flex-1 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-1.5 text-slate-200"
                />
                <Button size="xs" variant="outline" onClick={() => renameAircraftNickname(aircraft.id, nicknameDraft)}>
                  Simpan Nama
                </Button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1e293b]">
                <div>
                  <p className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <Wifi size={12} className="text-sky-400" /> Upgrade Wi-Fi &amp; IFE Kabin (+4% Demand)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {aircraft.hasWifiAndIfe ? 'Terpasang permanen di pesawat ini.' : 'Tingkatkan daya tarik kabin untuk semua rute pesawat ini.'}
                  </p>
                </div>
                {aircraft.hasWifiAndIfe ? (
                  <span className="text-emerald-400 font-semibold shrink-0">✓ Terpasang</span>
                ) : (() => {
                  const wifiCost = Math.max(180_000, Math.round(aircraft.totalSeats * 1_800));
                  return (
                    <Button
                      size="xs"
                      variant="primary"
                      disabled={cash < wifiCost}
                      onClick={() => upgradeAircraftWifiIfe(aircraft.id)}
                    >
                      Pasang ({formatCurrency(wifiCost, 'USD', true)})
                    </Button>
                  );
                })()}
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1e293b]">
                <div>
                  <p className="font-semibold text-slate-200">
                    Pesawat Cadangan Otomatis (Standby Reserve)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Saat idle, pesawat ini otomatis menggantikan rute yang kosong karena maintenance/grounded.
                  </p>
                </div>
                <Button
                  size="xs"
                  variant={aircraft.isStandbyReserve ? 'primary' : 'outline'}
                  onClick={() => toggleAircraftStandbyReserve(aircraft.id)}
                >
                  {aircraft.isStandbyReserve ? '✓ Cadangan Aktif' : 'Jadikan Cadangan'}
                </Button>
              </div>
            </div>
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
                  onClick={() => setConfirmAction('sell')}
                >
                  <Trash2 size={14} /> Sell Aircraft ({formatCurrency(saleValue, 'USD', true)})
                </Button>
              ) : (
                <Button
                  variant="danger"
                  className="w-full"
                  onClick={() => setConfirmAction('return_lease')}
                >
                  <Trash2 size={14} /> Return Lease (Fee: {formatCurrency(aircraft.monthlyLeaseCost * 1.5, 'USD', true)})
                </Button>
              )}
            </div>

            <ConfirmModal
              isOpen={confirmAction !== null}
              onClose={() => setConfirmAction(null)}
              onConfirm={() => {
                if (confirmAction === 'sell') {
                  sellAircraft(aircraft.id);
                } else if (confirmAction === 'return_lease') {
                  returnLeasedAircraft(aircraft.id);
                }
                onClose();
              }}
              title={
                confirmAction === 'sell'
                  ? `Jual Pesawat ${aircraft.registration}?`
                  : `Kembalikan Sewa ${aircraft.registration}?`
              }
              description={
                confirmAction === 'sell'
                  ? `Pesawat ${aircraft.modelName} (${aircraft.registration}) akan dijual permanen. Jika sedang bertugas di rute, pesawat akan otomatis dilepas dari jadwal.`
                  : `Mengembalikan pesawat sewaan lebih awal akan dikenakan penalti pemutusan kontrak sebesar 1.5× biaya sewa bulanan.`
              }
              confirmLabel={confirmAction === 'sell' ? 'Ya, Jual Pesawat' : 'Ya, Kembalikan Sewa'}
              impacts={
                confirmAction === 'sell'
                  ? [
                      { label: 'Nilai Buku / Beli', value: formatCurrency(aircraft.currentValue), tone: 'neutral' },
                      { label: 'Harga Jual Diterima', value: `+${formatCurrency(saleValue)}`, tone: 'gain' },
                      {
                        label: 'Selisih / Depresiasi Aset',
                        value: `-${formatCurrency(Math.max(0, aircraft.currentValue - saleValue))}`,
                        tone: 'loss',
                      },
                    ]
                  : [
                      { label: 'Biaya Sewa / Bulan', value: formatCurrency(aircraft.monthlyLeaseCost), tone: 'neutral' },
                      {
                        label: 'Penalti Pengembalian Dini',
                        value: `-${formatCurrency(aircraft.monthlyLeaseCost * 1.5)}`,
                        tone: 'loss',
                      },
                    ]
              }
            />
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
          <div className="space-y-4">
            {aircraft.assignedRouteId && (
              <div className="bg-sky-900/20 border border-sky-700/40 rounded-lg p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">
                    {aircraft.rotation ? 'Rotasi Multi-Leg Aktif' : 'Currently Assigned'}
                  </p>
                  <p className="text-sm font-bold text-sky-300 truncate">{aircraft.assignedRouteLabel}</p>
                </div>
                <Button size="xs" variant="outline" onClick={() => unassignAircraft(aircraft.id)}>
                  Unassign
                </Button>
              </div>
            )}

            {/* Single Route vs Multi-Leg Aircraft Rotation Switcher */}
            <div className="flex bg-[#111827] border border-[#1e293b] p-0.5 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setAssignMode('single')}
                className={cn(
                  'flex-1 py-1.5 rounded-md font-semibold transition-all',
                  assignMode === 'single' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Rute Tunggal (PP)
              </button>
              <button
                type="button"
                onClick={() => setAssignMode('multileg')}
                className={cn(
                  'flex-1 py-1.5 rounded-md font-semibold transition-all',
                  assignMode === 'multileg' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Rotasi Multi-Leg
              </button>
            </div>

            {assignMode === 'single' ? (
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold text-slate-400 uppercase">
                  Compatible Routes ({compatibleRoutes.length})
                </h4>
                {compatibleRoutes.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No routes within this aircraft&apos;s {aircraft.range.toLocaleString()} km range. Open a route in the Routes screen first.
                  </p>
                ) : (
                  compatibleRoutes.map(r => {
                    const countOnRoute = (r.assignedAircraftIds ?? (r.assignedAircraftId ? [r.assignedAircraftId] : [])).length;
                    const assignedToThisRoute = (r.assignedAircraftIds ?? (r.assignedAircraftId ? [r.assignedAircraftId] : [])).includes(aircraft.id);
                    const isHere = assignedToThisRoute && !aircraft.rotation;
                    return (
                      <button
                        key={r.id}
                        onClick={() =>
                          isHere
                            ? unassignAircraftFromRoute(aircraft.id, r.id)
                            : assignAircraftToRoute(aircraft.id, r.id, { keepExisting: true })
                        }
                        className={`w-full text-left p-3 rounded-lg border text-xs transition-all ${
                          isHere
                            ? 'bg-sky-900/30 border-sky-600 text-sky-200'
                            : 'bg-[#111827] border-[#1e293b] text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex justify-between font-semibold">
                          <span>{r.flightNumber}: {r.originIata} {r.isOneWay ? '→' : '↔'} {r.destIata} ({r.frequencyPerWeek}x/wk)</span>
                          <span>{isHere ? '✓ Aktif (Klik untuk lepas)' : `${Math.round(r.distanceKm).toLocaleString()} km · + Multi-Assign`}</span>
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
            ) : (
              <div className="space-y-3 text-xs">
                <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-300">Rantai Rotasi Pesawat</span>
                    {rotWaypoints.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setRotWaypoints(defaultHub ? [defaultHub] : []);
                          setRotRouteIds([]);
                        }}
                        className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1"
                      >
                        <RotateCcw size={11} /> Reset
                      </button>
                    )}
                  </div>

                  {/* Visual chain pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(rotValidation?.resolvedWaypoints ?? rotWaypoints).map((code, idx) => {
                      const isHub = hubIatas.includes(code);
                      const isEditableTail = idx > 0 && idx === rotWaypoints.length - 1;
                      return (
                        <span key={`${code}-${idx}`} className="inline-flex items-center gap-1">
                          {idx > 0 && <span className="text-slate-500">→</span>}
                          <span className={cn(
                            'px-2 py-0.5 rounded font-mono font-semibold border inline-flex items-center gap-1',
                            isHub ? 'bg-cyan-950/50 border-cyan-700/50 text-cyan-300' : 'bg-[#0a0f1e] border-[#1e293b] text-slate-200'
                          )}>
                            {isHub ? '★ ' : ''}{code}
                            {isEditableTail && (
                              <button
                                type="button"
                                onClick={() => setRotWaypoints(prev => prev.slice(0, -1))}
                                className="text-slate-400 hover:text-red-400"
                              >
                                <X size={10} />
                              </button>
                            )}
                          </span>
                        </span>
                      );
                    })}
                  </div>

                  {rotWaypoints.length === 2 && rotValidation?.autoCompletedPP && !hubIatas.includes(rotWaypoints[1]) && (
                    <p className="text-[11px] text-amber-400">
                      ⓘ {rotWaypoints[1]} bukan Hub — otomatis PP: <b>{rotValidation.resolvedWaypoints.join(' → ')}</b>
                    </p>
                  )}

                  {rotWaypoints.length >= 3 && rotValidation && !rotValidation.endsAtHub && (
                    <div className="bg-red-950/30 border border-red-700/40 rounded-lg p-2.5 space-y-2 text-red-300">
                      <p className="text-[11px] font-medium">
                        ✖ {rotValidation.terminalError}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setRotWaypoints(prev => [...prev, rotReturnHub])}
                          className="px-2 py-1 rounded bg-emerald-600/25 border border-emerald-500/50 text-emerald-300 text-[11px] font-semibold"
                        >
                          + Balik ke Hub ({rotReturnHub})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const back = rotWaypoints.slice(1, -1).reverse().concat([rotReturnHub]);
                            setRotWaypoints(prev => [...prev, ...back]);
                          }}
                          className="px-2 py-1 rounded bg-sky-600/25 border border-sky-500/50 text-sky-300 text-[11px] font-semibold"
                        >
                          ↺ PP Jalur Balik (→ {rotReturnHub})
                        </button>
                      </div>
                    </div>
                  )}

                  {rotValidation?.endsAtHub && (
                    <Button
                      size="sm"
                      variant="primary"
                      className="w-full"
                      disabled={compatibleRoutes.length === 0}
                      onClick={() => assignAircraftRotation(aircraft.id, rotValidation.resolvedWaypoints, rotRouteIds)}
                    >
                      <Plane size={13} /> Terapkan Rotasi ({rotValidation.resolvedWaypoints.join(' → ')})
                    </Button>
                  )}

                  {compatibleRoutes.length === 0 && (
                    <p className="text-[11px] text-amber-400">
                      Buat minimal 1 rute yang cocok terlebih dahulu di menu Routes agar rotasi dapat diaktifkan.
                    </p>
                  )}
                </div>

                {/* Connected Open Routes from current stop */}
                {connectedRoutes.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase">
                      Rute Terbuka dari {currentRotStop}
                    </p>
                    {connectedRoutes.map(r => {
                      const nextStop = r.originIata === currentRotStop ? r.destIata : r.originIata;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setRotWaypoints(prev => (prev[prev.length - 1] === nextStop ? prev : [...prev, nextStop]));
                            setRotRouteIds(prev => (prev.includes(r.id) ? prev : [...prev, r.id]));
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg bg-[#111827] border border-[#1e293b] hover:border-blue-500 flex items-center justify-between text-slate-200"
                        >
                          <span>
                            <Plus size={11} className="inline mr-1 text-sky-400" />
                            <b className="font-mono text-sky-400">{currentRotStop} → {nextStop}</b>
                            <span className="text-slate-500 ml-1.5">({r.flightNumber})</span>
                          </span>
                          <span className="font-mono text-slate-400">{Math.round(r.distanceKm)} km</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Pick any reachable city from current stop */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase">
                    Atau Tambah Kota Tujuan dari {currentRotStop}
                  </p>
                  <input
                    type="text"
                    placeholder={`Cari bandara dari ${currentRotStop} (mis. DPS, LOP, PNK, CGK)...`}
                    value={rotSearch}
                    onChange={(e) => setRotSearch(e.target.value)}
                    className="w-full bg-[#111827] border border-[#1e293b] rounded-lg px-3 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-blue-500"
                  />
                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {rotCandidateAirports.slice(0, 20).map(ap => {
                      const d = currentStopAp ? Math.round(calculateDistance(currentStopAp.lat, currentStopAp.lng, ap.lat, ap.lng)) : 0;
                      const isHub = hubIatas.includes(ap.iata);
                      return (
                        <button
                          key={ap.iata}
                          type="button"
                          onClick={() => {
                            const matchedRoute = compatibleRoutes.find(
                              r => (r.originIata === currentRotStop && r.destIata === ap.iata) ||
                                   (r.destIata === currentRotStop && r.originIata === ap.iata)
                            );
                            setRotWaypoints(prev => (prev[prev.length - 1] === ap.iata ? prev : [...prev, ap.iata]));
                            if (matchedRoute) {
                              setRotRouteIds(prev => (prev.includes(matchedRoute.id) ? prev : [...prev, matchedRoute.id]));
                            }
                          }}
                          className="w-full text-left px-3 py-1.5 rounded bg-[#111827] border border-[#1e293b] hover:border-blue-500 flex items-center justify-between text-slate-200"
                        >
                          <span>
                            <span className="font-mono font-bold text-sky-400 mr-1.5">{ap.iata}</span>
                            {ap.city} {isHub && <span className="text-cyan-400 font-semibold">★ HUB</span>}
                          </span>
                          <span className="font-mono text-slate-400">{d.toLocaleString()} km</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
    </>
  );
}
