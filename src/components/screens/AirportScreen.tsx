'use client';
// src/components/screens/AirportScreen.tsx
import { useState, useMemo } from 'react';
import { Building2, MapPin, DollarSign, Plus, ArrowUpCircle, Plane, Users, Layers, Lock } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmModal } from '../ui/ConfirmModal';
import { AIRPORTS, AIRPORTS_BY_IATA } from '../../data/airports';
import { GAME_CONFIG } from '../../data/gameConfig';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useRoutes } from '../../hooks/useRoutes';
import { getRouteLockReason, isFeatureUnlocked } from '../../engine/LevelSystem';
import { calculateDistance, formatCurrency, cn, getCountryFlag } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

const CONTINENTS = [
  'All',
  'Southeast Asia',
  'Asia',
  'Europe',
  'North America',
  'South America',
  'Middle East',
  'Africa',
  'Oceania',
] as const;

export function AirportScreen() {
  const { t } = useTranslation();
  const {
    airline,
    hubs,
    cash,
    gameStage,
    playerLevel,
    isSandboxMode,
    openSecondaryHub,
    closeSecondaryHub,
    upgradeGroundHandling,
    buyHubSlots,
  } = useGameStore();
  const hubMgmtUnlocked = isFeatureUnlocked('hub_management', playerLevel, isSandboxMode);
  const { startOpenRouteFrom } = useUIStore();
  const { routes: enrichedRoutes } = useRoutes();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'hubs' | 'active' | 'all'>('all');
  const [continent, setContinent] = useState<string>('All');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [confirmCloseHubIata, setConfirmCloseHubIata] = useState<string | null>(null);
  const homeAirport = airline?.hubIata ? AIRPORTS_BY_IATA[airline.hubIata] : undefined;

  const maxHubsMap = {
    startup: GAME_CONFIG.maxHubsStartup,
    regional: GAME_CONFIG.maxHubsRegional,
    national: GAME_CONFIG.maxHubsNational,
    international: GAME_CONFIG.maxHubsInternational,
    global: GAME_CONFIG.maxHubsGlobal,
  };
  const maxHubs = maxHubsMap[gameStage];

  const operatedIatas = useMemo(
    () =>
      new Set([
        ...enrichedRoutes.map(r => r.originIata),
        ...enrichedRoutes.map(r => r.destIata),
      ]),
    [enrichedRoutes]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qUpper = q.toUpperCase();
    const list = AIRPORTS.filter(a => {
      if (filter === 'hubs' && !hubs.some(h => h.iata === a.iata)) return false;
      if (filter === 'active' && !operatedIatas.has(a.iata) && !hubs.some(h => h.iata === a.iata)) return false;
      if (continent !== 'All' && a.continent !== continent) return false;
      if (!q) return true;
      return (
        a.iata === qUpper ||
        a.icao === qUpper ||
        a.name.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.country.toLowerCase().includes(q) ||
        a.iata.toLowerCase().includes(q)
      );
    });
    if (q) {
      list.sort((a, b) => {
        const aExact = a.iata === qUpper || a.icao === qUpper ? 0 : 1;
        const bExact = b.iata === qUpper || b.icao === qUpper ? 0 : 1;
        return aExact - bExact;
      });
    }
    return list;
  }, [filter, continent, search, hubs, operatedIatas]);

  const visibleAirports = filtered.slice(0, visibleLimit);
  const totalTransitPax = enrichedRoutes.reduce((s, r) => s + r.connectingPassengers, 0);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1E4ED8] to-[#2563EB] flex items-center justify-center shadow-[0_6px_18px_rgba(37,99,235,0.4)] shrink-0">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-100 tracking-tight">{t('airportsTitle')}</h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              {AIRPORTS.length.toLocaleString()} world airports · Operating at {operatedIatas.size} · Hubs: <span className="text-[#60A5FA] font-semibold">{hubs.length}/{maxHubs}</span> ({gameStage} stage)
            </p>
          </div>
        </div>
        <div className="bg-[#0A1328] border border-[#1E2D4F] rounded-xl px-4 py-2 text-xs flex items-center gap-3">
          <Users className="w-4 h-4 text-cyan-400" />
          <div>
            <p className="text-slate-400">{t('transitFlow')}</p>
            <p className="text-cyan-300 font-mono font-semibold">{totalTransitPax.toLocaleString()} pax/day</p>
          </div>
        </div>
      </div>

      {/* Active Hubs Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {hubs.map(hub => {
          const ap = AIRPORTS.find(a => a.iata === hub.iata);
          if (!ap) return null;
          const hubRoutes = enrichedRoutes.filter(r => r.originIata === hub.iata || r.destIata === hub.iata);
          const usedSlots = hubRoutes.reduce((s, r) => s + Math.ceil(r.frequencyPerWeek / 7), 0);
          const upgradeCost = hub.groundHandlingLevel === 1 ? 1_500_000 : 3_500_000;
          const slotPackCost = (ap.size === 'mega' ? 450_000 : 200_000) * 5;
          const congestionPct = Math.min(98, Math.round((ap.size === 'mega' ? 78 : ap.size === 'large' ? 62 : 40) + usedSlots * 1.5));

          return (
            <Card key={hub.iata} glow="blue">
              <CardHeader>
                <CardTitle icon={<Building2 className="w-4 h-4 text-blue-400" />}>
                  {hub.isPrimary ? 'Primary Hub' : 'Secondary Hub'} — {ap.iata} ({ap.city})
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="info">{hub.isPrimary ? 'Primary' : 'Secondary'}</Badge>
                  {!hub.isPrimary && (
                    <button onClick={() => setConfirmCloseHubIata(hub.iata)} className="text-xs text-red-400 hover:underline">
                      Close Hub
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardBody className="space-y-4">
                <div className="grid grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-slate-500">Routes</p>
                    <p className="text-lg font-bold text-blue-400">{hubRoutes.length}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Slots Used</p>
                    <p className="text-lg font-bold text-slate-200">{usedSlots}/{hub.leasedSlots}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Congestion</p>
                    <p className={cn('text-lg font-bold', congestionPct > 80 ? 'text-red-400' : 'text-amber-400')}>{congestionPct}%</p>
                  </div>
                  <div>
                    <p
                      className="text-slate-500 cursor-help underline decoration-dotted decoration-slate-600"
                      title="Level Ground Handling di Hub: L1 = biaya normal (100%), L2 = diskon -8% biaya handling keberangkatan, L3 = diskon -15% biaya handling keberangkatan."
                    >
                      Handling Lvl
                    </p>
                    <p className="text-lg font-bold text-emerald-400">L{hub.groundHandlingLevel}/3</p>
                    <p className="text-[10px] text-slate-500">
                      {hub.groundHandlingLevel === 3 ? '-15% fee' : hub.groundHandlingLevel === 2 ? '-8% fee' : 'Biaya normal'}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  Runway aktif: <b className="text-slate-300">{ap.runways} Runway</b> · Kapasitas ATC: <b className="text-sky-400">{ap.runways * 4} penerbangan/jam</b> (maks 4 terbang/mendarat per runway tiap jam).
                </p>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#1e293b]">
                  <Button size="xs" variant="primary" onClick={() => startOpenRouteFrom(hub.iata)}>
                    <Plane size={12} /> Open Route
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={!hubMgmtUnlocked || cash < slotPackCost}
                    title={!hubMgmtUnlocked ? 'Hub Management unlocks at Level 15' : ''}
                    onClick={() => buyHubSlots(hub.iata, 5)}
                  >
                    {!hubMgmtUnlocked ? <Lock size={12} /> : <Layers size={12} />} +5 Slots ({hubMgmtUnlocked ? formatCurrency(slotPackCost, 'USD', true) : 'Lv.15'})
                  </Button>
                  {hub.groundHandlingLevel < 3 && (
                    <Button
                      size="xs"
                      variant="cyan"
                      disabled={!hubMgmtUnlocked || cash < upgradeCost}
                      title={!hubMgmtUnlocked ? 'Hub Management unlocks at Level 15' : ''}
                      onClick={() => upgradeGroundHandling(hub.iata)}
                    >
                      {!hubMgmtUnlocked ? <Lock size={12} /> : <ArrowUpCircle size={12} />} Upgrade Handling ({hubMgmtUnlocked ? formatCurrency(upgradeCost, 'USD', true) : 'Lv.15'})
                    </Button>
                  )}
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>

      {/* Filter + Region + Search */}
      <div className="flex gap-3 flex-wrap items-center">
        <div className="flex gap-1 bg-[#111827] border border-[#1e293b] p-1 rounded-lg">
          {([
            { id: 'all', label: `All (${AIRPORTS.length.toLocaleString()})` },
            { id: 'active', label: `Operated (${operatedIatas.size})` },
            { id: 'hubs', label: `Hubs (${hubs.length})` },
          ] as const).map(f => (
            <button
              key={f.id}
              onClick={() => { setFilter(f.id); setVisibleLimit(60); }}
              className={cn(
                'px-3 py-1.5 rounded text-xs font-medium transition-all',
                filter === f.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={continent}
          onChange={e => { setContinent(e.target.value); setVisibleLimit(60); }}
          className="bg-[#111827] border border-[#1e293b] rounded-lg px-3 py-2 text-xs text-slate-200"
        >
          {CONTINENTS.map(c => (
            <option key={c} value={c}>{c === 'All' ? 'All Regions' : c}</option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Search any airport by IATA/ICAO, name, city, or country..."
          value={search}
          onChange={e => { setSearch(e.target.value); setVisibleLimit(60); }}
          className="flex-1 min-w-56 bg-[#111827] border border-[#1e293b] rounded-lg px-4 py-2 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm"
        />
      </div>

      <p className="text-xs text-slate-500">
        Showing {visibleAirports.length} of {filtered.length.toLocaleString()} matching airports
      </p>

      {/* Airport Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleAirports.map(airport => {
          const isHub = hubs.some(h => h.iata === airport.iata);
          const isOperated = operatedIatas.has(airport.iata);
          const airportRoutes = enrichedRoutes.filter(r => r.originIata === airport.iata || r.destIata === airport.iata);
          const hubSetupCost = airport.size === 'mega' ? 12_000_000 : airport.size === 'large' ? 6_000_000 : 2_500_000;
          const canOpenHub = !isHub && hubs.length < maxHubs && cash >= hubSetupCost;
          const distFromHome = homeAirport
            ? Math.round(calculateDistance(homeAirport.lat, homeAirport.lng, airport.lat, airport.lng))
            : 0;
          const routeLock = homeAirport
            ? getRouteLockReason(homeAirport, airport, distFromHome, false, playerLevel, isSandboxMode)
            : { locked: false, requiredLevel: 1 };

          return (
            <Card key={airport.iata} hover glow={isHub ? 'blue' : 'none'}>
              <CardBody className="p-4 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-blue-400 text-lg">{airport.iata}</span>
                        <span className="font-mono text-[11px] text-slate-500">{airport.icao}</span>
                        {isHub && <Badge variant="info" dot>{airline?.hubIata === airport.iata ? 'Primary Hub' : 'Hub'}</Badge>}
                        {isOperated && !isHub && <Badge variant="active" dot>Operated</Badge>}
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">{airport.name}</p>
                    </div>
                    <span className="text-xl">{getCountryFlag(airport.countryCode)}</span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500"><MapPin className="w-3 h-3 inline mr-1" />{airport.city}, {airport.country}</span>
                      <span className="text-slate-400 capitalize">{airport.size}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500"><DollarSign className="w-3 h-3 inline" />Landing / Handling</span>
                      <span className="text-slate-200 font-mono">
                        {formatCurrency(airport.fees.landing)} / {formatCurrency(airport.fees.handling)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Hourly Slots / Runways</span>
                      <span className="text-slate-300">{airport.slots}/hr · {airport.runways} RWY</span>
                    </div>
                    {isOperated && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Your Routes</span>
                        <span className="text-blue-400 font-semibold">{airportRoutes.length}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#1e293b] flex gap-2">
                  <Button
                    size="xs"
                    variant="outline"
                    className="flex-1"
                    disabled={routeLock.locked}
                    title={routeLock.locked ? `Buka di Player Level ${routeLock.requiredLevel}` : ''}
                    onClick={() => startOpenRouteFrom(airport.iata)}
                  >
                    {routeLock.locked ? <Lock size={12} /> : <Plane size={12} />}
                    {routeLock.locked ? `Lv.${routeLock.requiredLevel}` : t('openRouteShort')}
                  </Button>
                  {!isHub && (
                    <Button
                      size="xs"
                      variant="primary"
                      disabled={!hubMgmtUnlocked || !canOpenHub}
                      title={!hubMgmtUnlocked ? 'Hub Management unlocks at Level 15' : hubs.length >= maxHubs ? `Reach next stage to unlock more than ${maxHubs} hub(s)` : ''}
                      onClick={() => openSecondaryHub(airport.iata)}
                    >
                      {!hubMgmtUnlocked ? <Lock size={12} /> : <Plus size={12} />} Hub ({hubMgmtUnlocked ? formatCurrency(hubSetupCost, 'USD', true) : 'Lv.15'})
                    </Button>
                  )}
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>

      {filtered.length > visibleLimit && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" onClick={() => setVisibleLimit(l => l + 60)}>
            {t('loadMoreAirports')} ({(filtered.length - visibleLimit).toLocaleString()} remaining)
          </Button>
        </div>
      )}

      <ConfirmModal
        isOpen={!!confirmCloseHubIata}
        onClose={() => setConfirmCloseHubIata(null)}
        onConfirm={() => {
          if (confirmCloseHubIata) closeSecondaryHub(confirmCloseHubIata);
        }}
        title={`Tutup Secondary Hub ${confirmCloseHubIata ?? ''}?`}
        description="Menutup hub sekunder akan menghapus seluruh slot sewaan dan upgrade ground handling di bandara tersebut."
        confirmLabel="Ya, Tutup Hub"
        impacts={[
          { label: 'Bandara Hub', value: confirmCloseHubIata ?? '—', tone: 'warning' },
          { label: 'Slot & Handling', value: 'Dihapus permanen', tone: 'loss' },
        ]}
      />
    </div>
  );
}

export default AirportScreen;
