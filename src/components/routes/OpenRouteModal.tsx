'use client';
// src/components/routes/OpenRouteModal.tsx
import { useState, useMemo, useEffect } from 'react';
import { Plane, AlertTriangle, CheckCircle, Check, Lock } from 'lucide-react';
import { AIRPORTS, AIRPORTS_BY_IATA, searchAirports } from '../../data/airports';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { marketSimulator } from '../../engine/MarketSimulator';
import { routeSimulator } from '../../engine/RouteSimulator';
import {
  formatHourHHMM,
  getAirportRunwaySlotSummary,
  getDepartureTimeOptions,
  resolveRouteItinerary,
} from '../../engine/FlightSchedule';
import { getRouteLockReason, isFeatureUnlocked } from '../../engine/LevelSystem';
import { calculateDistance, formatCurrency, formatDuration, formatTicketPrice, USD_TO_IDR, cn } from '../../lib/utils';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface OpenRouteModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialOriginIata?: string | null;
}

export default function OpenRouteModal({ isOpen, onClose, initialOriginIata }: OpenRouteModalProps) {
  const { airline, fleet, routes, hubs, competitors, fuelPrice, economyIndex, gameDate, playerLevel, isSandboxMode, openRoute } = useGameStore();
  const { ticketCurrency, setTicketCurrency } = useUIStore();

  const [step, setStep] = useState(0);
  const [originIata, setOriginIata] = useState(initialOriginIata || airline?.hubIata || '');
  const [destIata, setDestIata] = useState('');
  const [allowOneWayToHub, setAllowOneWayToHub] = useState(false);
  const [selectedAircraftIds, setSelectedAircraftIds] = useState<string[]>([]);
  const [frequency, setFrequency] = useState(7);
  const [departureHour, setDepartureHour] = useState(7);
  const [returnDepartureHour, setReturnDepartureHour] = useState<number | null>(null);
  const [hasEditedDepHour, setHasEditedDepHour] = useState(false);
  const [prices, setPrices] = useState({ economy: 180, business: 540, first: 1050 });
  const [searchOrigin, setSearchOrigin] = useState('');
  const [searchDest, setSearchDest] = useState('');

  useEffect(() => {
    if (isOpen) {
      const orig = initialOriginIata || airline?.hubIata || '';
      setOriginIata(orig);
      setStep(orig ? 1 : 0);
      setDestIata('');
      setAllowOneWayToHub(false);
      setSelectedAircraftIds([]);
      setReturnDepartureHour(null);
      setHasEditedDepHour(false);
    }
  }, [isOpen, initialOriginIata, airline?.hubIata]);

  const hubIatas = useMemo(() => hubs.map(h => h.iata), [hubs]);
  const destIsHub = !!destIata && hubIatas.includes(destIata);

  const itinerary = useMemo(() => {
    if (!originIata || !destIata) return null;
    return resolveRouteItinerary([originIata, destIata], hubIatas, {
      allowOneWayToHub,
      autoCompleteNonHub: true,
    });
  }, [originIata, destIata, hubIatas, allowOneWayToHub]);

  const originAirport = AIRPORTS_BY_IATA[originIata];
  const destAirport = AIRPORTS_BY_IATA[destIata];

  const distanceKm = useMemo(() => {
    if (!originAirport || !destAirport) return 0;
    return Math.round(calculateDistance(originAirport.lat, originAirport.lng, destAirport.lat, destAirport.lng));
  }, [originAirport, destAirport]);

  useEffect(() => {
    if (distanceKm > 0) {
      setPrices({
        economy: marketSimulator.calculateReferencePrice(distanceKm, 'economy'),
        business: marketSimulator.calculateReferencePrice(distanceKm, 'business'),
        first: marketSimulator.calculateReferencePrice(distanceKm, 'first'),
      });
    }
  }, [distanceKm]);

  const availableFleet = useMemo(() => {
    const usable = fleet.filter(a => a.status !== 'grounded' && a.status !== 'maintenance');
    // Idle aircraft first, then multi-route eligible aircraft (< 95% utilization)
    return [...usable].sort((a, b) => {
      const aIdle = !a.assignedRouteId ? 0 : 1;
      const bIdle = !b.assignedRouteId ? 0 : 1;
      return aIdle - bIdle || a.utilizationRate - b.utilizationRate;
    });
  }, [fleet]);
  const selectedAircraftList = fleet.filter(a => selectedAircraftIds.includes(a.id));
  const firstSelectedPrefHour = selectedAircraftList[0]?.preferredDepartureHour ?? 7;

  // Automatically pick aircraft preferred time (default 07:00) or next open runway slot
  useEffect(() => {
    if (!originIata || hasEditedDepHour) return;
    const slotInfo = getAirportRunwaySlotSummary(originIata, firstSelectedPrefHour, routes, fleet, AIRPORTS_BY_IATA);
    setDepartureHour(slotInfo.nextSuggestedHour);
  }, [originIata, firstSelectedPrefHour, routes, fleet, hasEditedDepHour]);

  const runwaySlotInfo = useMemo(() => {
    if (!originIata) return null;
    return getAirportRunwaySlotSummary(originIata, departureHour, routes, fleet, AIRPORTS_BY_IATA);
  }, [originIata, departureHour, routes, fleet]);

  const toggleAircraft = (id: string) => {
    setSelectedAircraftIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const projection = useMemo(() => {
    if (!originAirport || !destAirport) return null;
    const simFleet = selectedAircraftList.length > 0 ? selectedAircraftList : (fleet.slice(0, 1));
    if (simFleet.length === 0) return null;
    return routeSimulator.projectRouteMonthly(
      originAirport,
      destAirport,
      simFleet,
      frequency,
      prices,
      fuelPrice,
      economyIndex,
      airline,
      competitors,
      hubs,
      routes,
      new Date(gameDate),
      itinerary?.resolvedWaypoints,
      itinerary?.isOneWay
    );
  }, [originAirport, destAirport, selectedAircraftList, fleet, frequency, prices, fuelPrice, economyIndex, airline, competitors, hubs, routes, gameDate, itinerary]);

  const internationalUnlocked = isFeatureUnlocked('international_ops', playerLevel, isSandboxMode);
  const intercontinentalUnlocked = isFeatureUnlocked('intercontinental_ops', playerLevel, isSandboxMode);

  const filteredOrigin = useMemo(() => {
    const allowedOrigin = (ap: (typeof AIRPORTS)[number]) => {
      if (isSandboxMode || internationalUnlocked) return true;
      if (hubIatas.includes(ap.iata)) return true;
      return airline?.countryCode ? ap.countryCode === airline.countryCode : true;
    };
    const results = searchAirports(searchOrigin, 80, undefined, allowedOrigin);
    // Prioritize owned hubs first
    return [...results].sort((a, b) => {
      const aHub = hubIatas.includes(a.iata) ? 0 : 1;
      const bHub = hubIatas.includes(b.iata) ? 0 : 1;
      return aHub - bHub;
    });
  }, [searchOrigin, isSandboxMode, internationalUnlocked, hubIatas, airline?.countryCode]);

  const filteredDest = useMemo(() => {
    const allowedDest = (ap: (typeof AIRPORTS)[number]) => {
      if (!originAirport || isSandboxMode) return true;
      if (!internationalUnlocked && ap.countryCode !== originAirport.countryCode) {
        return false;
      }
      if (!intercontinentalUnlocked && ap.continent !== originAirport.continent) {
        const dist = calculateDistance(originAirport.lat, originAirport.lng, ap.lat, ap.lng);
        if (dist > 5500) return false;
      }
      return true;
    };
    return searchAirports(searchDest, 80, originIata, allowedDest);
  }, [searchDest, originIata, originAirport, isSandboxMode, internationalUnlocked, intercontinentalUnlocked]);

  const isDuplicateRoute = routes.some(
    r => (r.originIata === originIata && r.destIata === destIata) ||
         (r.originIata === destIata && r.destIata === originIata)
  );

  const hasOutOfRange = selectedAircraftList.some(ac => distanceKm > 0 && ac.range < distanceKm);
  const allCargo = selectedAircraftList.length > 0 && selectedAircraftList.every(a => a.category === 'cargo');
  const routeLock = getRouteLockReason(originAirport, destAirport, distanceKm, allCargo, playerLevel, isSandboxMode);

  const handleConfirm = () => {
    if (!originIata || !destIata || isDuplicateRoute || hasOutOfRange || routeLock.locked) return;
    if (selectedAircraftList.length > 0 && projection?.viabilityError) return;
    const ok = openRoute(originIata, destIata, {
      aircraftIds: selectedAircraftIds,
      frequencyPerWeek: frequency,
      departureHour,
      returnDepartureHour,
      prices,
      waypoints: itinerary?.resolvedWaypoints,
      isOneWay: itinerary?.isOneWay,
    });
    if (ok) onClose();
  };

  const isIDR = ticketCurrency === 'IDR';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Open New Route — Step ${step + 1} of 4`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={() => (step > 0 ? setStep(s => s - 1) : onClose())}>
            {step > 0 ? 'Back' : 'Cancel'}
          </Button>
          {step < 3 ? (
            <Button
              onClick={() => setStep(s => s + 1)}
              disabled={
                (step === 0 && !originIata) ||
                (step === 1 && (!destIata || isDuplicateRoute || hasOutOfRange || routeLock.locked))
              }
            >
              Continue →
            </Button>
          ) : (
            <Button
              variant="success"
              disabled={!originIata || !destIata || (selectedAircraftList.length > 0 && !!projection?.viabilityError) || isDuplicateRoute || routeLock.locked}
              onClick={handleConfirm}
            >
              <Plane size={14} /> {selectedAircraftIds.length > 0 ? `Launch Route (${selectedAircraftIds.length} aircraft)` : 'Save Route (Assign in Fleet)'}
            </Button>
          )}
        </>
      }
    >
      {/* Step 0: Origin */}
      {step === 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-sm text-slate-400">
              {internationalUnlocked
                ? `Select departure airport (${AIRPORTS.length.toLocaleString()} world airports):`
                : `Select domestic departure airport (${airline?.country ?? 'Home Country'}):`}
            </p>
            {!internationalUnlocked && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-center gap-1">
                <Lock size={11} /> Domestik (Intl Lv.10)
              </span>
            )}
          </div>
          <input
            type="text"
            placeholder="Search airports by name, city, or IATA..."
            value={searchOrigin}
            onChange={e => setSearchOrigin(e.target.value)}
            className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-4 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm"
          />
          <div className="max-h-64 overflow-y-auto space-y-1">
            {filteredOrigin.map(ap => {
              const isHub = hubs.some(h => h.iata === ap.iata);
              return (
                <button
                  key={ap.iata}
                  onClick={() => setOriginIata(ap.iata)}
                  className={cn(
                    'w-full text-left px-4 py-2.5 rounded-lg text-sm border transition-all flex items-center justify-between',
                    originIata === ap.iata ? 'bg-blue-900/40 border-blue-600 text-blue-200' : 'bg-[#0a0f1e] border-[#1e293b] text-slate-300 hover:border-slate-600'
                  )}
                >
                  <div>
                    <span className="font-mono font-bold text-blue-400 mr-2">{ap.iata}</span>
                    {ap.name} · <span className="text-slate-500">{ap.city}, {ap.country}</span>
                  </div>
                  {isHub && <span className="text-xs text-cyan-400 font-semibold">★ HUB</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 1: Destination + Multi-Aircraft Selection */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
              <p className="text-sm text-slate-400">
                Origin: <span className="text-blue-400 font-mono font-bold">{originIata}</span> — Select available destination:
              </p>
              {!isSandboxMode && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-sky-300">
                  {!internationalUnlocked
                    ? `Domestik (${originAirport?.country ?? ''}) · Intl buka Lv.10`
                    : !intercontinentalUnlocked
                      ? 'Domestik & Regional/Intl · Lintas Benua (>5.500 km) buka Lv.35'
                      : 'Global (Semua Bandara Terbuka)'}
                </span>
              )}
            </div>
            <input
              type="text"
              placeholder="Search destination airports..."
              value={searchDest}
              onChange={e => setSearchDest(e.target.value)}
              className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-4 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm"
            />
            <div className="max-h-40 overflow-y-auto space-y-1 mt-2">
              {filteredDest.map(ap => {
                const dist = originAirport ? Math.round(calculateDistance(originAirport.lat, originAirport.lng, ap.lat, ap.lng)) : 0;
                return (
                  <button
                    key={ap.iata}
                    onClick={() => setDestIata(ap.iata)}
                    className={cn(
                      'w-full text-left px-4 py-2 rounded-lg text-sm border transition-all flex justify-between',
                      destIata === ap.iata ? 'bg-blue-900/40 border-blue-600 text-blue-200' : 'bg-[#0a0f1e] border-[#1e293b] text-slate-300 hover:border-slate-600'
                    )}
                  >
                    <span>
                      <span className="font-mono font-bold text-blue-400 mr-2">{ap.iata}</span>
                      {ap.city}, {ap.country}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">{dist.toLocaleString()} km</span>
                  </button>
                );
              })}
            </div>
          </div>

          {destIata && itinerary && (
            <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-3 text-xs space-y-2">
              {destIsHub ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAllowOneWayToHub(false)}
                    className={cn('flex-1 py-1.5 rounded border text-center', !allowOneWayToHub ? 'bg-blue-600/20 border-blue-500 text-sky-300 font-semibold' : 'bg-[#111827] border-[#1e293b] text-slate-400')}
                  >
                    PP ({originIata} → {destIata} → {originIata})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllowOneWayToHub(true)}
                    className={cn('flex-1 py-1.5 rounded border text-center', allowOneWayToHub ? 'bg-cyan-600/20 border-cyan-500 text-cyan-300 font-semibold' : 'bg-[#111827] border-[#1e293b] text-slate-400')}
                  >
                    1 Arah ke Hub ({originIata} → {destIata})
                  </button>
                </div>
              ) : (
                <p className="text-slate-400">
                  ⓘ <b className="text-slate-200">{destIata}</b> bukan Hub — otomatis PP (<span className="font-mono text-sky-400">{itinerary.resolvedWaypoints.join(' → ')}</span>). Multi-leg dapat dirangkai per pesawat di menu <b className="text-slate-200">Fleet / Armada</b>.
                </p>
              )}
            </div>
          )}

          {distanceKm > 0 && (
            <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-3 text-xs flex justify-between text-slate-400">
              <span>Distance: <span className="text-slate-200 font-mono font-semibold">{distanceKm.toLocaleString()} km</span></span>
              <span>Block Time: <span className="text-slate-200 font-semibold">{formatDuration(routeSimulator.calculateFlightDuration(distanceKm, selectedAircraftList[0]?.cruiseSpeed ?? 840))}</span></span>
            </div>
          )}

          {isDuplicateRoute && (
            <div className="text-xs text-red-400 bg-red-950/30 border border-red-800/40 rounded-lg p-2.5 flex items-center gap-2">
              <AlertTriangle size={14} /> You already operate a route between {originIata} and {destIata}.
            </div>
          )}

          {routeLock.locked && (
            <div className="text-xs text-amber-300 bg-amber-950/30 border border-amber-700/40 rounded-lg p-2.5 flex items-center gap-2">
              <Lock size={14} className="shrink-0 text-amber-400" />
              <span>
                {routeLock.feature === 'cargo_ops'
                  ? `Cargo routes unlock at Level ${routeLock.requiredLevel}.`
                  : routeLock.feature === 'intercontinental_ops'
                    ? `Intercontinental routes (> 5,500 km across continents) unlock at Level ${routeLock.requiredLevel}.`
                    : `International flights unlock at Level ${routeLock.requiredLevel}. Expand domestic routes first!`}
              </span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-slate-400">Assign 1 or more aircraft ({availableFleet.length} idle):</p>
              <span className="text-xs text-sky-400 font-semibold">
                {selectedAircraftList.length} selected ({selectedAircraftList.reduce((s, a) => s + a.totalSeats, 0)} seats/wave)
              </span>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {availableFleet.length === 0 ? (
                <p className="text-xs text-amber-400 py-4 text-center bg-[#0a0f1e] rounded-lg">
                  No unassigned aircraft available. Acquire aircraft in Fleet Management first.
                </p>
              ) : (
                availableFleet.map(ac => {
                  const outOfRange = distanceKm > 0 && ac.range < distanceKm;
                  const isSelected = selectedAircraftIds.includes(ac.id);
                  return (
                    <button
                      key={ac.id}
                      disabled={outOfRange}
                      onClick={() => toggleAircraft(ac.id)}
                      className={cn(
                        'w-full text-left px-4 py-2 rounded-lg text-sm border transition-all flex justify-between items-center disabled:opacity-40',
                        isSelected ? 'bg-blue-900/40 border-blue-500 text-blue-100' : 'bg-[#0a0f1e] border-[#1e293b] text-slate-300 hover:border-slate-600'
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span className={cn(
                          'w-4 h-4 rounded border flex items-center justify-center text-[10px]',
                          isSelected ? 'bg-blue-500 border-blue-400 text-white' : 'border-slate-600'
                        )}>
                          {isSelected && <Check size={10} />}
                        </span>
                        <span className="font-mono text-sky-400">{ac.registration}</span>
                        <span className="font-semibold">{ac.modelName}</span>
                        <span className="text-slate-500 text-xs">({ac.totalSeats} seats)</span>
                      </span>
                      <span className={cn('text-xs font-mono', outOfRange ? 'text-red-400' : 'text-slate-400')}>
                        {outOfRange ? `Max ${ac.range} km` : `${ac.range.toLocaleString()} km`}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Frequency & Fares (USD / IDR) */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="flex items-center justify-between bg-[#0a0f1e] border border-[#1e293b] rounded-xl px-4 py-2.5">
            <span className="text-xs text-slate-400">Ticket Pricing Currency</span>
            <div className="flex gap-1 bg-[#111827] border border-[#1e293b] p-0.5 rounded-lg">
              {(['USD', 'IDR'] as const).map(cur => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setTicketCurrency(cur)}
                  className={cn(
                    'px-3 py-1 rounded text-xs font-semibold transition-all',
                    ticketCurrency === cur ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  )}
                >
                  {cur === 'USD' ? '$ USD' : 'Rp IDR'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Weekly Frequency per Aircraft: <span className="text-blue-400 font-mono">{frequency}x / wk</span>
              <span className="text-xs text-slate-500 ml-2">({frequency * selectedAircraftList.length}x total flights/wk)</span>
            </label>
            <input type="range" min={1} max={28} value={frequency} onChange={e => setFrequency(Number(e.target.value))} className="w-full accent-blue-500" />
            <div className="flex justify-between text-xs text-slate-500 mt-1"><span>1x/wk</span><span>Daily (7x = 1x PP/day)</span><span>4x/day (28x)</span></div>
          </div>

          <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl px-4 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs text-slate-300 font-medium block">First Outbound Departure (PP Wave)</span>
                {runwaySlotInfo && (
                  <span className={cn('text-[11px]', runwaySlotInfo.isFull ? 'text-amber-400' : 'text-slate-500')}>
                    {originIata} · {runwaySlotInfo.runways} Runway ({runwaySlotInfo.hourlyCapacity}/jam) · Jam {String(Math.floor(departureHour)).padStart(2, '0')}:00: {runwaySlotInfo.usedInHour}/{runwaySlotInfo.hourlyCapacity} gerak
                    {runwaySlotInfo.isFull
                      ? ` (penuh — otomatis antre ke ${formatHourHHMM(runwaySlotInfo.nextSuggestedHour).time})`
                      : ''}
                  </span>
                )}
              </div>
              <select
                value={departureHour}
                onChange={(e) => {
                  setHasEditedDepHour(true);
                  setDepartureHour(Number(e.target.value));
                }}
                className="bg-[#111827] border border-[#1e293b] rounded-lg px-2.5 py-1 text-xs font-mono text-sky-400"
              >
                {getDepartureTimeOptions(departureHour).map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {!itinerary?.isOneWay && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1e293b]">
                <div>
                  <span className="text-xs text-slate-300 font-medium block">Jam Pulang / Turnaround</span>
                  <span className="text-[11px] text-slate-500">Pilih &quot;Otomatis&quot; atau tentukan jam balik (mis. 17:00)</span>
                </div>
                <select
                  value={returnDepartureHour === null ? 'auto' : String(returnDepartureHour)}
                  onChange={(e) => setReturnDepartureHour(e.target.value === 'auto' ? null : Number(e.target.value))}
                  className="bg-[#111827] border border-[#1e293b] rounded-lg px-2.5 py-1 text-xs font-mono text-cyan-400"
                >
                  <option value="auto">Auto (Tercepat)</option>
                  {getDepartureTimeOptions(returnDepartureHour ?? undefined).map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {(['economy', 'business', 'first'] as const).map(cls => {
            const refUsd = marketSimulator.calculateReferencePrice(distanceKm, cls);
            const minUsd = Math.max(cls === 'economy' ? 30 : cls === 'business' ? 120 : 250, Math.round(refUsd * 0.45));
            const maxUsd = Math.round(refUsd * 2.1);
            const currentUsd = prices[cls];
            const displayVal = isIDR ? Math.round((currentUsd * USD_TO_IDR) / 1000) * 1000 : currentUsd;
            const minDisp = isIDR ? Math.round((minUsd * USD_TO_IDR) / 1000) * 1000 : minUsd;
            const maxDisp = isIDR ? Math.round((maxUsd * USD_TO_IDR) / 1000) * 1000 : maxUsd;
            const stepDisp = isIDR ? (cls === 'economy' ? 50_000 : cls === 'business' ? 200_000 : 500_000) : (cls === 'economy' ? 5 : cls === 'business' ? 20 : 50);

            const updatePrice = (val: number) => {
              const usd = isIDR ? Math.max(20, Math.round(val / USD_TO_IDR)) : Math.max(20, Math.round(val));
              setPrices(p => ({ ...p, [cls]: usd }));
            };

            return (
              <div key={cls}>
                <div className="flex justify-between items-center text-sm font-medium text-slate-300 mb-1 capitalize gap-2">
                  <span>{cls} Class Ticket</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">
                      {isIDR ? `$${currentUsd}` : formatTicketPrice(currentUsd, 'IDR')}
                    </span>
                    <input
                      type="number"
                      min={minDisp}
                      max={maxDisp * 2}
                      step={stepDisp}
                      value={displayVal}
                      onChange={e => updatePrice(Number(e.target.value))}
                      className="w-36 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-1 text-right font-mono text-blue-400 font-bold text-xs focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min={minDisp}
                  max={maxDisp}
                  step={stepDisp}
                  value={Math.min(maxDisp, Math.max(minDisp, displayVal))}
                  onChange={e => updatePrice(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Ref: {formatTicketPrice(refUsd, ticketCurrency)}</span>
                  <span className="text-blue-400 font-mono">{formatTicketPrice(currentUsd, ticketCurrency)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Step 3: Financial Feasibility Preview */}
      {step === 3 && (
        <div className="space-y-4">
          {!projection && (
            <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-4 text-xs text-slate-400 space-y-1.5">
              <p className="text-slate-200 font-semibold">
                {originAirport?.city} ({originIata}) {itinerary?.isOneWay ? '→' : '↔'} {destAirport?.city} ({destIata})
              </p>
              <p>Rute akan dibuat tanpa pesawat terpasang dulu (`suspended`). Anda bisa menugaskan pesawat atau merangkai rotasi multi-leg melalui menu <b>Fleet / Armada → Detail Pesawat → Route &amp; Rotasi</b>.</p>
            </div>
          )}
          {projection && (
            <>
              <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-4 space-y-2 text-sm">
                {[
                  { label: 'Route', value: itinerary ? itinerary.resolvedWaypoints.join(' → ') : `${originIata} ↔ ${destIata}` },
                  { label: 'Distance & Duration', value: `${projection.distanceKm.toLocaleString()} km · ${formatDuration(projection.flightDurationHours)}` },
                  { label: 'Assigned Fleet', value: selectedAircraftList.length > 0 ? `${selectedAircraftList.length}× aircraft (${projection.totalSeatsOffered.toLocaleString()} seats/wave)` : 'Pending assignment (Assign in Fleet)' },
                  { label: 'Economy Ticket', value: `${formatTicketPrice(prices.economy, ticketCurrency)} (${ticketCurrency === 'IDR' ? `$${prices.economy}` : formatTicketPrice(prices.economy, 'IDR')})` },
                  { label: 'Daily Market Demand', value: `${projection.dailyDemand.toLocaleString()} passengers/day` },
                  { label: 'Competition', value: `${projection.competitionCount} rival airline(s)` },
                  { label: 'Est. Load Factor (Break-even)', value: `${Math.round(projection.estimatedLoadFactor * 100)}% (BE: ${Math.round(projection.breakEvenLoadFactor * 100)}%)` },
                ].map(r => (
                  <div key={r.label} className="flex justify-between py-1 border-b border-[#1e293b] last:border-0">
                    <span className="text-slate-500">{r.label}</span>
                    <span className="text-slate-200 font-semibold text-right">{r.value}</span>
                  </div>
                ))}
              </div>

              {selectedAircraftList.length > 0 && (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-blue-900/20 border border-blue-700/30 rounded-lg p-3 text-center">
                      <p className="text-xs text-slate-500 mb-1">Est. Revenue/mo</p>
                      <p className="text-blue-400 font-bold font-mono text-sm">{formatCurrency(projection.estimatedMonthlyRevenue, 'USD', true)}</p>
                    </div>
                    <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3 text-center">
                      <p className="text-xs text-slate-500 mb-1">Est. Costs/mo</p>
                      <p className="text-red-400 font-bold font-mono text-sm">{formatCurrency(projection.estimatedMonthlyExpenses, 'USD', true)}</p>
                    </div>
                    <div className={cn('rounded-lg p-3 text-center border', projection.estimatedMonthlyProfit >= 0 ? 'bg-emerald-900/20 border-emerald-700/30' : 'bg-red-900/20 border-red-700/30')}>
                      <p className="text-xs text-slate-500 mb-1">Est. Profit/mo</p>
                      <p className={cn('font-bold font-mono text-sm', projection.estimatedMonthlyProfit >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                        {projection.estimatedMonthlyProfit >= 0 ? '+' : ''}{formatCurrency(projection.estimatedMonthlyProfit, 'USD', true)}
                      </p>
                    </div>
                  </div>

                  <div className={cn(
                    'rounded-lg p-3 text-xs flex items-center gap-2 border',
                    projection.estimatedMonthlyProfit >= 0
                      ? 'bg-emerald-950/30 border-emerald-800/40 text-emerald-300'
                      : 'bg-amber-950/30 border-amber-800/40 text-amber-300'
                  )}>
                    {projection.estimatedMonthlyProfit >= 0 ? <CheckCircle size={14} /> : <AlertTriangle size={14} />}
                    <span>
                      {projection.estimatedMonthlyProfit >= 0
                        ? 'Feasibility Check Passed: Route is projected to be profitable.'
                        : 'Caution: Capacity may exceed demand or fares are too low. Consider fewer aircraft or higher ticket prices.'}
                    </span>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
