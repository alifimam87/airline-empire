'use client';
// src/components/screens/MapScreen.tsx
import dynamic from 'next/dynamic';
import { useState, useEffect, useMemo } from 'react';
import { Map as MapIcon, Plane, Building2, Layers, Radio } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useUIStore, type MapStyle } from '../../store/uiStore';
import { GAME_CONFIG } from '../../data/gameConfig';
import { formatClockTime, sampleDayFraction } from '../../lib/simClock';
import { evaluateAircraftLiveState, generateRouteSchedule } from '../../engine/FlightSchedule';
import { cn, formatCurrency } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

const WorldMap = dynamic(() => import('../map/WorldMap'), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-[#0a0f1e]">
      <div className="text-center text-slate-600">
        <MapIcon className="w-12 h-12 mx-auto mb-3 animate-pulse opacity-50" />
        <p className="text-sm">Loading interactive world map...</p>
      </div>
    </div>
  ),
});

const MAP_STYLES: { id: MapStyle; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'osm', label: 'OpenStreetMap' },
  { id: 'light', label: 'Light' },
  { id: 'satellite', label: 'Satellite' },
];

export function MapScreen() {
  const { t, language } = useTranslation();
  const isId = language === 'id';
  const [showPlayerRoutes, setShowPlayerRoutes] = useState(true);
  const [showCompetitorRoutes, setShowCompetitorRoutes] = useState(false);
  const [showAllAirports, setShowAllAirports] = useState(true);
  const [showRadar, setShowRadar] = useState(true);
  const [focusAircraftKey, setFocusAircraftKey] = useState<string | null>(null);
  const [dayFrac, setDayFrac] = useState(0.25);

  const routes = useGameStore((s) => s.routes);
  const fleet = useGameStore((s) => s.fleet);
  const hubs = useGameStore((s) => s.hubs);
  const gameDate = useGameStore((s) => s.gameDate);
  const isPaused = useGameStore((s) => s.isPaused);
  const isRunning = useGameStore((s) => s.isRunning);
  const gameSpeed = useGameStore((s) => s.gameSpeed);
  const mapStyle = useUIStore((s) => s.mapStyle);
  const setMapStyle = useUIStore((s) => s.setMapStyle);

  useEffect(() => {
    const update = () => {
      setDayFrac(sampleDayFraction(isPaused, isRunning, gameSpeed, GAME_CONFIG.realSecondsPerGameDay));
    };
    update();
    const id = setInterval(update, 400);
    return () => clearInterval(id);
  }, [isPaused, isRunning, gameSpeed]);

  const liveFlights = useMemo(() => {
    const fleetMap = new Map(fleet.map(a => [a.id, a]));
    const dayOfWeek = new Date(gameDate).getDay();
    const currentHour = dayFrac * 24;
    const rows: {
      key: string;
      registration: string;
      modelName: string;
      routeProfit: number;
      loadFactor: number;
      flightNumber: string;
      fromIata: string;
      toIata: string;
      departTime: string;
      arriveTime: string;
      isAirborne: boolean;
      phase: string;
      pct: number;
    }[] = [];

    for (const route of routes) {
      if (route.status !== 'active') continue;
      const acIds = route.assignedAircraftIds?.length
        ? route.assignedAircraftIds
        : route.assignedAircraftId ? [route.assignedAircraftId] : [];
      const activeFleet = acIds
        .map(id => fleetMap.get(id))
        .filter((a): a is NonNullable<typeof a> => !!a && a.status !== 'maintenance' && a.status !== 'grounded');
      if (activeFleet.length === 0) continue;

      const schedule = generateRouteSchedule(route, activeFleet, dayOfWeek, true);
      for (const ac of activeFleet) {
        const trips = schedule.roundTrips.filter(tr => tr.aircraftId === ac.id);
        const tel = evaluateAircraftLiveState(trips, currentHour);
        if (!tel) continue;
        rows.push({
          key: `${route.id}:${ac.id}`,
          registration: ac.registration,
          modelName: ac.modelName,
          routeProfit: route.monthlyProfit,
          loadFactor: route.loadFactor,
          flightNumber: tel.activeFlightNumber,
          fromIata: tel.fromIata,
          toIata: tel.toIata,
          departTime: tel.departFormatted,
          arriveTime: tel.arriveFormatted,
          isAirborne: tel.isAirborne,
          phase: tel.phase,
          pct: Math.round(tel.legProgress * 100),
        });
      }
    }

    return rows.sort((a, b) => Number(b.isAirborne) - Number(a.isAirborne));
  }, [routes, fleet, gameDate, dayFrac]);

  const airborneCount = liveFlights.filter(f => f.isAirborne).length;

  return (
    <div className="flex flex-col h-full relative">
      {/* Top overlay controls */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap gap-2 pointer-events-auto">
          <button
            onClick={() => setShowPlayerRoutes(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showPlayerRoutes ? 'bg-blue-600/90 border-blue-500 text-white' : 'bg-[#0d1529]/85 border-[#1e293b] text-slate-300 hover:text-white'
            )}
          >
            <Plane className="w-3 h-3 inline mr-1" />{t('myRoutes')} ({routes.filter(r => r.status === 'active').length})
          </button>
          <button
            onClick={() => setShowCompetitorRoutes(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showCompetitorRoutes ? 'bg-purple-600/90 border-purple-500 text-white' : 'bg-[#0d1529]/85 border-[#1e293b] text-slate-300 hover:text-white'
            )}
          >
            {t('competitorNetworks')}
          </button>
          <button
            onClick={() => setShowAllAirports(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showAllAirports ? 'bg-cyan-600/90 border-cyan-500 text-white' : 'bg-[#0d1529]/85 border-[#1e293b] text-slate-300 hover:text-white'
            )}
          >
            <Building2 className="w-3 h-3 inline mr-1" />{t('allAirportsMap')}
          </button>

          {/* Map style selector (zero API key) */}
          <div className="flex items-center gap-1 bg-[#0d1529]/90 backdrop-blur-sm border border-[#1e293b] rounded-lg p-1">
            <Layers className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
            {MAP_STYLES.map(ms => (
              <button
                key={ms.id}
                onClick={() => setMapStyle(ms.id)}
                className={cn(
                  'px-2.5 py-1 rounded text-xs font-medium transition-all',
                  mapStyle === ms.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                )}
              >
                {ms.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#0d1529]/90 backdrop-blur-sm border border-[#1e293b] rounded-lg px-3 py-1.5 text-xs text-slate-300 pointer-events-auto flex items-center gap-3">
          <button
            onClick={() => setShowRadar(v => !v)}
            className={cn(
              'flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-semibold transition-all',
              showRadar ? 'bg-emerald-900/40 border-emerald-600/50 text-emerald-300' : 'border-[#1e293b] text-slate-400'
            )}
          >
            <Radio className="w-3 h-3" />
            Radar ({airborneCount}/{liveFlights.length})
          </button>
          <span className="font-mono text-sky-400 font-bold">{formatClockTime(dayFrac)}</span>
          <span className="text-slate-500 hidden sm:inline">|</span>
          <span className="hidden sm:inline">Hubs: <b className="text-blue-400">{hubs.map(h => h.iata).join(', ')}</b></span>
        </div>
      </div>

      {/* Live Flight Radar Panel */}
      {showRadar && liveFlights.length > 0 && (
        <div className="absolute bottom-5 left-4 z-[1000] w-80 max-h-64 bg-[#0d1529]/92 backdrop-blur-md border border-[#1e293b] rounded-xl shadow-2xl overflow-hidden flex flex-col">
          <div className="px-3.5 py-2 border-b border-[#1e293b] flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-emerald-400" />
              {isId ? 'Radar Pesawat Realtime' : 'Live Flight Radar'}
            </span>
            <span className="font-mono text-[11px] text-emerald-400">
              {airborneCount} {isId ? 'terbang' : 'airborne'}
            </span>
          </div>
          <div className="overflow-y-auto divide-y divide-[#1e293b]">
            {liveFlights.map(f => (
              <button
                key={f.key}
                onClick={() => setFocusAircraftKey(f.key)}
                className="w-full text-left px-3.5 py-2 hover:bg-[#1a2235] transition-colors text-xs space-y-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-sky-400">
                    {f.registration} · <span className="text-slate-200">{f.modelName}</span>
                  </span>
                  <span className={cn('text-[10px] font-bold', f.isAirborne ? 'text-emerald-400' : 'text-amber-400')}>
                    {f.isAirborne ? `● ${f.pct}%` : 'TRANSIT'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{f.flightNumber}: {f.fromIata} → {f.toIata} ({f.departTime}–{f.arriveTime})</span>
                  <span className={cn('font-mono font-semibold', f.routeProfit >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                    {f.routeProfit >= 0 ? '+' : ''}{formatCurrency(f.routeProfit, 'USD', true)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Map */}
      <div className="flex-1" style={{ minHeight: 'calc(100vh - 60px)' }}>
        <WorldMap
          showPlayerRoutes={showPlayerRoutes}
          showCompetitorRoutes={showCompetitorRoutes}
          showAllAirports={showAllAirports}
          mapStyle={mapStyle}
          focusAircraftKey={focusAircraftKey}
        />
      </div>
    </div>
  );
}

export default MapScreen;
