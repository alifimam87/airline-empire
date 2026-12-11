'use client';
// src/components/screens/MapScreen.tsx
import dynamic from 'next/dynamic';
import { useState, useEffect, useMemo } from 'react';
import {
  Map as MapIcon,
  Plane,
  Building2,
  Layers,
  Radio,
  Crosshair,
  Search,
  Tag,
  Calendar,
  X,
  Gauge,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useUIStore, type MapStyle } from '../../store/uiStore';
import { GAME_CONFIG } from '../../data/gameConfig';
import { AIRPORTS_BY_IATA } from '../../data/airports';
import { formatClockTime, sampleDayFraction } from '../../lib/simClock';
import { evaluateAircraftLiveState, resolveRunwaySchedules } from '../../engine/FlightSchedule';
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
  const [showCompetitorTraffic, setShowCompetitorTraffic] = useState(true);
  const [showAllAirports, setShowAllAirports] = useState(true);
  const [showCallsigns, setShowCallsigns] = useState(true);
  const [showRadar, setShowRadar] = useState(true);
  const [radarSearch, setRadarSearch] = useState('');
  const [radarFilter, setRadarFilter] = useState<'all' | 'airborne' | 'ground'>('all');
  const [focusAircraftKey, setFocusAircraftKey] = useState<string | null>(null);
  const [followAircraftKey, setFollowAircraftKey] = useState<string | null>(null);
  const [selectedTrackerKey, setSelectedTrackerKey] = useState<string | null>(null);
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
  const selectRoute = useUIStore((s) => s.selectRoute);
  const setView = useUIStore((s) => s.setView);
  const theme = useUIStore((s) => s.theme);

  const isLightOverlay = theme === 'light' || mapStyle === 'light' || mapStyle === 'osm';
  const panelCls = isLightOverlay
    ? 'bg-white/92 border-slate-300 text-slate-800 shadow-xl'
    : 'bg-[#0d1529]/92 border-[#1e293b] text-slate-200 shadow-2xl';
  const chipInactiveCls = isLightOverlay
    ? 'bg-white/90 border-slate-300 text-slate-700 hover:bg-slate-100'
    : 'bg-[#0d1529]/85 border-[#1e293b] text-slate-300 hover:text-white';

  useEffect(() => {
    const update = () => {
      setDayFrac(sampleDayFraction(isPaused, isRunning, gameSpeed, GAME_CONFIG.realSecondsPerGameDay));
    };
    update();
    const id = setInterval(update, 350);
    return () => clearInterval(id);
  }, [isPaused, isRunning, gameSpeed]);

  const dayOfWeek = new Date(gameDate).getDay();
  const runwaySchedules = useMemo(
    () => resolveRunwaySchedules(routes, fleet, AIRPORTS_BY_IATA, dayOfWeek, true),
    [routes, fleet, dayOfWeek]
  );

  const liveFlights = useMemo(() => {
    const fleetMap = new Map(fleet.map(a => [a.id, a]));
    const currentHour = dayFrac * 24;
    const rows: {
      key: string;
      routeId: string;
      registration: string;
      modelName: string;
      cruiseSpeed: number;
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
      runwayNumber?: number;
      atcDelayMinutes?: number;
      altitudeFt: number;
      speedKmh: number;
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

      const schedule = runwaySchedules.get(route.id);
      if (!schedule) continue;

      for (const ac of activeFleet) {
        const trips = schedule.roundTrips.filter(tr => tr.aircraftId === ac.id);
        const tel = evaluateAircraftLiveState(trips, currentHour);
        if (!tel) continue;

        const cruiseAlt = ac.category === 'wide-body' || ac.category === 'long-haul' ? 39000 : ac.category === 'regional' ? 28000 : 35000;
        const altFactor = tel.isAirborne
          ? (tel.legProgress < 0.12 ? tel.legProgress / 0.12 : tel.legProgress > 0.88 ? (1 - tel.legProgress) / 0.12 : 1)
          : 0;
        const altitudeFt = Math.round((cruiseAlt * Math.max(0.15, altFactor)) / 100) * 100;

        rows.push({
          key: `${route.id}:${ac.id}`,
          routeId: route.id,
          registration: ac.registration,
          modelName: ac.modelName,
          cruiseSpeed: ac.cruiseSpeed,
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
          runwayNumber: tel.activeRunway,
          atcDelayMinutes: tel.atcDelayMinutes,
          altitudeFt: tel.isAirborne ? altitudeFt : 0,
          speedKmh: tel.isAirborne ? ac.cruiseSpeed : 0,
        });
      }
    }

    return rows.sort((a, b) => Number(b.isAirborne) - Number(a.isAirborne));
  }, [routes, fleet, runwaySchedules, dayFrac]);

  const filteredRadarFlights = useMemo(() => {
    const q = radarSearch.trim().toLowerCase();
    return liveFlights.filter((f) => {
      if (radarFilter === 'airborne' && !f.isAirborne) return false;
      if (radarFilter === 'ground' && f.isAirborne) return false;
      if (!q) return true;
      return (
        f.flightNumber.toLowerCase().includes(q) ||
        f.registration.toLowerCase().includes(q) ||
        f.fromIata.toLowerCase().includes(q) ||
        f.toIata.toLowerCase().includes(q) ||
        f.modelName.toLowerCase().includes(q)
      );
    });
  }, [liveFlights, radarSearch, radarFilter]);

  const selectedFlight = useMemo(
    () => (selectedTrackerKey ? liveFlights.find(f => f.key === selectedTrackerKey) ?? null : null),
    [liveFlights, selectedTrackerKey]
  );

  const airborneCount = liveFlights.filter(f => f.isAirborne).length;

  const handleSelectFlight = (key: string) => {
    setFocusAircraftKey(key);
    setSelectedTrackerKey(key);
  };

  return (
    <div className="flex flex-col h-full relative">
      {/* Top overlay controls */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap gap-2 pointer-events-auto">
          <button
            onClick={() => setShowPlayerRoutes(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showPlayerRoutes ? 'bg-blue-600/90 border-blue-500 text-white' : chipInactiveCls
            )}
          >
            <Plane className="w-3 h-3 inline mr-1" />{t('myRoutes')} ({routes.filter(r => r.status === 'active').length})
          </button>

          <button
            onClick={() => setShowCompetitorRoutes(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showCompetitorRoutes ? 'bg-purple-600/90 border-purple-500 text-white' : chipInactiveCls
            )}
          >
            {t('competitorNetworks')}
          </button>

          <button
            onClick={() => setShowCompetitorTraffic(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showCompetitorTraffic ? 'bg-indigo-600/90 border-indigo-500 text-white' : chipInactiveCls
            )}
          >
            <Radio className="w-3 h-3 inline mr-1" />{isId ? 'Traffic AI' : 'AI Traffic'}
          </button>

          <button
            onClick={() => setShowCallsigns(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showCallsigns ? 'bg-sky-600/90 border-sky-500 text-white' : chipInactiveCls
            )}
          >
            <Tag className="w-3 h-3 inline mr-1" />{isId ? 'Label No.' : 'Callsigns'}
          </button>

          <button
            onClick={() => setShowAllAirports(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showAllAirports ? 'bg-cyan-600/90 border-cyan-500 text-white' : chipInactiveCls
            )}
          >
            <Building2 className="w-3 h-3 inline mr-1" />{t('allAirportsMap')}
          </button>

          {/* Map style selector */}
          <div className={cn('flex items-center gap-1 backdrop-blur-sm border rounded-lg p-1', panelCls)}>
            <Layers className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
            {MAP_STYLES.map(ms => (
              <button
                key={ms.id}
                onClick={() => setMapStyle(ms.id)}
                className={cn(
                  'px-2.5 py-1 rounded text-xs font-medium transition-all',
                  mapStyle === ms.id
                    ? 'bg-blue-600 text-white'
                    : isLightOverlay ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                )}
              >
                {ms.label}
              </button>
            ))}
          </div>
        </div>

        <div className={cn('backdrop-blur-sm border rounded-lg px-3 py-1.5 text-xs pointer-events-auto flex items-center gap-3', panelCls)}>
          <button
            onClick={() => setShowRadar(v => !v)}
            className={cn(
              'flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-semibold transition-all',
              showRadar
                ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-400'
                : 'border-slate-600/40 text-slate-400'
            )}
          >
            <Radio className="w-3 h-3" />
            Radar ({airborneCount}/{liveFlights.length})
          </button>
          <span className="font-mono text-sky-500 font-bold">{formatClockTime(dayFrac)}</span>
          <span className="opacity-40 hidden sm:inline">|</span>
          <span className="hidden sm:inline">Hubs: <b className="text-blue-500">{hubs.map(h => h.iata).join(', ')}</b></span>
        </div>
      </div>

      {/* Live Flight Radar Panel (Left Bottom) */}
      {showRadar && liveFlights.length > 0 && (
        <div className={cn('absolute bottom-4 left-3 right-3 sm:right-auto sm:left-4 z-[1000] sm:w-80 max-h-56 sm:max-h-72 backdrop-blur-md border rounded-xl overflow-hidden flex flex-col', panelCls)}>
          <div className={cn('px-3.5 py-2 border-b flex items-center justify-between text-xs', isLightOverlay ? 'border-slate-200' : 'border-[#1e293b]')}>
            <span className="font-semibold flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-emerald-500" />
              {isId ? 'Radar Pesawat Realtime' : 'Live Flight Radar'}
            </span>
            <span className="font-mono text-[11px] text-emerald-500 font-bold">
              {airborneCount} {isId ? 'terbang' : 'airborne'}
            </span>
          </div>

          {/* Search & Status Filter */}
          <div className={cn('px-2.5 py-2 border-b space-y-1.5', isLightOverlay ? 'border-slate-200 bg-slate-50/70' : 'border-[#1e293b] bg-[#0a0f1e]/60')}>
            <div className="relative">
              <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={radarSearch}
                onChange={(e) => setRadarSearch(e.target.value)}
                placeholder={isId ? 'Cari flight, reg, CGK...' : 'Search callsign, reg, IATA...'}
                className={cn(
                  'w-full rounded-md pl-7 pr-2 py-1 text-[11px] border focus:outline-none focus:border-blue-500',
                  isLightOverlay ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0d1529] border-[#1e293b] text-slate-200'
                )}
              />
            </div>
            <div className="flex gap-1 text-[10px]">
              {([
                { id: 'all', label: isId ? `Semua (${liveFlights.length})` : `All (${liveFlights.length})` },
                { id: 'airborne', label: isId ? `Terbang (${airborneCount})` : `Airborne (${airborneCount})` },
                { id: 'ground', label: `Transit (${liveFlights.length - airborneCount})` },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRadarFilter(tab.id)}
                  className={cn(
                    'flex-1 py-0.5 rounded font-semibold transition-colors',
                    radarFilter === tab.id
                      ? 'bg-blue-600 text-white'
                      : isLightOverlay ? 'text-slate-600 hover:bg-slate-200' : 'text-slate-400 hover:bg-[#1a2235]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className={cn('overflow-y-auto divide-y', isLightOverlay ? 'divide-slate-200' : 'divide-[#1e293b]')}>
            {filteredRadarFlights.length === 0 ? (
              <div className="px-3.5 py-5 text-center text-[11px] text-slate-500">
                {isId ? 'Tidak ada penerbangan cocok.' : 'No matching flights.'}
              </div>
            ) : (
              filteredRadarFlights.map(f => {
                const isSelected = selectedTrackerKey === f.key;
                const isFollowed = followAircraftKey === f.key;
                return (
                  <button
                    key={f.key}
                    onClick={() => handleSelectFlight(f.key)}
                    className={cn(
                      'w-full text-left px-3.5 py-2 transition-colors text-xs space-y-0.5',
                      isLightOverlay
                        ? (isSelected ? 'bg-blue-50' : 'hover:bg-slate-100')
                        : (isSelected ? 'bg-blue-950/40' : 'hover:bg-[#1a2235]')
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-sky-500">
                        {f.flightNumber} · <span className={isLightOverlay ? 'text-slate-800' : 'text-slate-200'}>{f.registration}</span>
                      </span>
                      <span className={cn('text-[10px] font-bold flex items-center gap-1', f.isAirborne ? 'text-emerald-500' : 'text-amber-500')}>
                        {isFollowed && <Crosshair className="w-3 h-3 animate-spin" />}
                        {f.isAirborne ? `● ${f.pct}%` : 'TRANSIT'}
                      </span>
                    </div>
                    <div className={cn('flex items-center justify-between text-[11px]', isLightOverlay ? 'text-slate-600' : 'text-slate-400')}>
                      <span>{f.fromIata} → {f.toIata} ({f.departTime}–{f.arriveTime})</span>
                      <span className={cn('font-mono font-semibold', f.routeProfit >= 0 ? 'text-emerald-500' : 'text-red-500')}>
                        {f.routeProfit >= 0 ? '+' : ''}{formatCurrency(f.routeProfit, 'USD', true)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Selected Live Flight Telemetry HUD Card (Bottom Right) */}
      {selectedFlight && (
        <div className={cn('hidden md:flex flex-col gap-3 absolute bottom-5 right-14 z-[1000] w-80 backdrop-blur-md border rounded-xl p-4', panelCls)}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-sm text-sky-500">{selectedFlight.flightNumber}</span>
                <span className={cn(
                  'text-[10px] font-bold px-2 py-0.5 rounded-full',
                  selectedFlight.isAirborne ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                )}>
                  {selectedFlight.isAirborne ? (isId ? `Mengudara ${selectedFlight.pct}%` : `Airborne ${selectedFlight.pct}%`) : 'Transit'}
                </span>
              </div>
              <p className="text-xs font-semibold mt-0.5">
                {selectedFlight.registration} · {selectedFlight.modelName}
                {(() => {
                  const ac = fleet.find(a => a.registration === selectedFlight.registration);
                  return ac?.nickname ? <span className="text-sky-400 font-normal"> · &ldquo;{ac.nickname}&rdquo;</span> : null;
                })()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedTrackerKey(null);
                if (followAircraftKey === selectedFlight.key) setFollowAircraftKey(null);
              }}
              className="text-slate-400 hover:text-slate-200 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Track Progress Strip */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-xs font-bold">
              <span>{selectedFlight.fromIata} <span className="text-[10px] font-normal text-slate-400">{selectedFlight.departTime}</span></span>
              <span className="text-[10px] text-slate-400">
                {selectedFlight.runwayNumber ? `RWY ${selectedFlight.runwayNumber}` : ''}
                {selectedFlight.atcDelayMinutes ? ` (+${selectedFlight.atcDelayMinutes}m)` : ''}
              </span>
              <span><span className="text-[10px] font-normal text-slate-400">{selectedFlight.arriveTime}</span> {selectedFlight.toIata}</span>
            </div>
            <div className={cn('w-full h-2 rounded-full overflow-hidden relative', isLightOverlay ? 'bg-slate-200' : 'bg-slate-800')}>
              <div
                style={{ width: `${selectedFlight.isAirborne ? Math.max(4, selectedFlight.pct) : 0}%` }}
                className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300"
              />
            </div>
          </div>

          {/* Flight Telemetry Grid */}
          <div className={cn('grid grid-cols-3 gap-2 text-[11px] rounded-lg p-2.5 border', isLightOverlay ? 'bg-slate-50 border-slate-200' : 'bg-[#0a0f1e]/70 border-[#1e293b]')}>
            <div>
              <div className="text-[10px] text-slate-400 flex items-center gap-1"><Gauge className="w-3 h-3" /> Alt</div>
              <div className="font-mono font-bold">
                {selectedFlight.altitudeFt > 0 ? `${(selectedFlight.altitudeFt / 1000).toFixed(1)}k ft` : 'Ground'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Speed</div>
              <div className="font-mono font-bold">{selectedFlight.speedKmh} km/h</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Load</div>
              <div className="font-mono font-bold text-emerald-500">{Math.round(selectedFlight.loadFactor * 100)}%</div>
            </div>
          </div>

          {/* Tracker Actions */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const isAlreadyFollowing = followAircraftKey === selectedFlight.key;
                setFollowAircraftKey(isAlreadyFollowing ? null : selectedFlight.key);
                if (!isAlreadyFollowing) setFocusAircraftKey(selectedFlight.key);
              }}
              className={cn(
                'flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition-colors',
                followAircraftKey === selectedFlight.key
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 border-blue-500 text-white'
              )}
            >
              <Crosshair className="w-3.5 h-3.5" />
              {followAircraftKey === selectedFlight.key
                ? (isId ? 'Mengikuti' : 'Following')
                : (isId ? 'Ikuti Pesawat' : 'Follow')}
            </button>
            <button
              type="button"
              onClick={() => {
                selectRoute(selectedFlight.routeId);
                setView('flight-schedule');
              }}
              className={cn(
                'flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition-colors',
                isLightOverlay
                  ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  : 'bg-[#0a0f1e] border-[#1e293b] text-slate-200 hover:border-blue-500/60'
              )}
            >
              <Calendar className="w-3.5 h-3.5 text-sky-400" />
              {isId ? 'Jadwal Rute' : 'Schedule'}
            </button>
          </div>
        </div>
      )}

      {/* Map */}
      <div className="flex-1" style={{ minHeight: 'calc(100vh - 60px)' }}>
        <WorldMap
          showPlayerRoutes={showPlayerRoutes}
          showCompetitorRoutes={showCompetitorRoutes}
          showCompetitorTraffic={showCompetitorTraffic}
          showAllAirports={showAllAirports}
          showCallsigns={showCallsigns}
          mapStyle={mapStyle}
          focusAircraftKey={focusAircraftKey}
          followAircraftKey={followAircraftKey}
          onSelectAircraft={setSelectedTrackerKey}
          onFollowStop={() => setFollowAircraftKey(null)}
        />
      </div>
    </div>
  );
}

export default MapScreen;
