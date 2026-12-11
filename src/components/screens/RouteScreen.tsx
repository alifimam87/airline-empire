'use client';
// src/components/screens/RouteScreen.tsx
import { useState, useMemo } from 'react';
import { Map, Plus, ChevronRight, Globe, CalendarClock, ArrowRight, Compass, RefreshCw, Briefcase, Plane } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ProgressBar } from '../ui/ProgressBar';
import { RouteNetworkPreview } from '../dashboard/RouteNetworkPreview';
import { useRoutes } from '../../hooks/useRoutes';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { cn, getCountryFlag, formatTicketPrice, formatCurrency } from '../../lib/utils';
import { AIRPORTS_BY_IATA } from '../../data/airports';
import OpenRouteModal from '../routes/OpenRouteModal';
import RouteDetail from '../routes/RouteDetail';
import { formatHourHHMM, getEffectiveRouteLegs, getEffectiveRouteWaypoints } from '../../engine/FlightSchedule';
import { useTranslation } from '../../lib/i18n';

export function RouteScreen() {
  const { t, language } = useTranslation();
  const isId = language === 'id';
  const { routes, stats } = useRoutes();
  const fleet = useGameStore((s) => s.fleet);
  const charterOffers = useGameStore((s) => s.charterOffers ?? []);
  const activeCharters = useGameStore((s) => s.activeCharters ?? []);
  const acceptCharterContract = useGameStore((s) => s.acceptCharterContract);
  const refreshCharterOffers = useGameStore((s) => s.refreshCharterOffers);
  const idleFleet = fleet.filter(
    (ac) => ac.status === 'idle' && !ac.assignedRouteId && !(ac.assignedRouteIds?.length)
  );
  const {
    selectedRouteId,
    selectRoute,
    setView,
    modals,
    openModal,
    closeModal,
    preselectedOriginIata,
    clearPreselectedOrigin,
    ticketCurrency,
    setTicketCurrency,
    theme,
  } = useUIStore();
  const isLight = theme === 'light';

  const [filterType, setFilterType] = useState<'all' | 'domestic' | 'international' | 'cargo'>('all');
  const [search, setSearch] = useState('');

  const filteredRoutes = useMemo(() => {
    return routes.filter(r => {
      if (filterType !== 'all' && r.type !== filterType) return false;
      if (search) {
        const q = search.toLowerCase();
        const wps = getEffectiveRouteWaypoints(r, r.aircraftList);
        return (
          r.originIata.toLowerCase().includes(q) ||
          r.destIata.toLowerCase().includes(q) ||
          r.flightNumber.toLowerCase().includes(q) ||
          (r.origin?.city.toLowerCase().includes(q) ?? false) ||
          (r.dest?.city.toLowerCase().includes(q) ?? false) ||
          wps.some(code =>
            code.toLowerCase().includes(q) ||
            (AIRPORTS_BY_IATA[code]?.city.toLowerCase().includes(q) ?? false)
          )
        );
      }
      return true;
    });
  }, [routes, filterType, search]);

  const selectedRoute = routes.find(r => r.id === selectedRouteId) ?? null;

  return (
    <div className="flex h-full bg-[#081126] overflow-hidden relative">
      <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
        {/* Header Bar */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1E4ED8] to-[#2563EB] flex items-center justify-center shadow-[0_6px_18px_rgba(37,99,235,0.4)] shrink-0">
              <Compass className="text-white" size={20} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-100 tracking-tight">{t('routesTitle')}</h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">{stats.active} {t('routesSubtitle')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Ticket currency toggle */}
            <div className="flex gap-1 bg-[#0E172F] border border-[#1E2D4F] p-1 rounded-xl">
              {(['USD', 'IDR'] as const).map(cur => (
                <button
                  key={cur}
                  onClick={() => setTicketCurrency(cur)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-bold transition-all',
                    ticketCurrency === cur ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                  )}
                >
                  {cur === 'USD' ? '$ USD' : 'Rp IDR'}
                </button>
              ))}
            </div>
            <Button
              onClick={() => openModal('openRoute')}
              className="bg-gradient-to-r from-[#1E4ED8] to-[#2563EB] shadow-[0_8px_22px_rgba(37,99,235,0.4)]"
            >
              <Plus className="w-4 h-4" /> {t('openNewRouteBtn')}
            </Button>
          </div>
        </div>

        {/* Route Management Hero Split (Terminal Visual + Stats + Interactive Global Map) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 flex flex-col gap-4">
            <div
              className={`${isLight ? '' : 'photo-card-dark'} relative rounded-2xl border border-[#1E2D4F] overflow-hidden min-h-[160px] p-5 flex flex-col justify-end ${isLight ? 'shadow-[0_8px_24px_rgba(15,23,42,0.08)]' : 'shadow-[0_14px_40px_rgba(3,9,24,0.45)]'}`}
              style={{
                backgroundImage: "url('/images/airport-terminal.jpg')",
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: isLight
                    ? 'linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(241,245,249,0.90) 65%, rgba(255,255,255,0.98) 100%)'
                    : 'linear-gradient(180deg, rgba(8,17,38,0.25) 0%, rgba(8,17,38,0.88) 70%, rgba(8,17,38,0.96) 100%)',
                }}
              />
              <div className="relative z-10 flex items-end justify-between gap-3">
                <div>
                  <span className={`text-[10px] font-bold uppercase tracking-widest ${isLight ? 'text-amber-600' : 'text-[#FBBF24] photo-card-gold'}`}>
                    {isId ? 'Manajemen Jaringan Rute' : 'Route Network Command'}
                  </span>
                  <h2 className={`text-lg font-extrabold mt-0.5 ${isLight ? 'text-slate-900' : 'text-white photo-card-ink'}`}>
                    {isId ? 'Ekspansi & Konektivitas Global' : 'Global Route Expansion'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => openModal('openRoute')}
                  className="px-3.5 py-2 rounded-xl bg-[#FBBF24] hover:bg-[#F59E0B] text-slate-950 font-bold text-xs shrink-0 shadow-lg transition-all"
                >
                  + {isId ? 'Tambah Rute' : 'Add Route'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-3 flex-1">
              {[
                { label: t('activeRoutesLabel'), value: stats.active, color: 'text-emerald-400' },
                { label: t('suspendedLabel'), value: stats.suspended, color: 'text-[#FBBF24]' },
                { label: t('profitableLabel'), value: stats.profitable, color: 'text-[#60A5FA]' },
                {
                  label: t('avgLoadFactor'),
                  value: `${Math.round(stats.avgLoadFactor * 100)}%`,
                  color: stats.avgLoadFactor >= 0.7 ? 'text-emerald-400' : 'text-[#FBBF24]',
                },
              ].map(s => (
                <Card key={s.label}>
                  <CardBody className="p-3.5 sm:p-4">
                    <p className="text-[11px] font-medium text-slate-400 mb-0.5">{s.label}</p>
                    <p className={cn('text-xl sm:text-2xl font-extrabold font-mono', s.color)}>{s.value}</p>
                  </CardBody>
                </Card>
              ))}
            </div>
          </div>

          <div className="xl:col-span-7 min-h-[280px]">
            <RouteNetworkPreview />
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex gap-1 bg-[#0E172F] border border-[#1E2D4F] p-1 rounded-xl flex-wrap">
            {(['all', 'domestic', 'international', 'cargo'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilterType(f)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all',
                  filterType === f ? 'bg-[#2563EB] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                {f}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder={isId ? 'Cari kode IATA, kota persinggahan (CGK, SUB, LOP), atau no. terbang...' : 'Filter by IATA, city, stopover, or flight #...'}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 min-w-[220px] bg-[#0E172F] border border-[#1E2D4F] rounded-xl px-4 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] text-sm"
          />
        </div>

        {/* Route Cards */}
        {filteredRoutes.length === 0 ? (
          <Card>
            <CardBody className="text-center py-16 text-slate-500">
              <Map className="w-12 h-12 mx-auto mb-3 opacity-35 text-[#60A5FA]" />
              <p className="text-sm font-semibold text-slate-300 mb-2">{t('noRoutesFound')}</p>
              <p className="text-xs text-slate-500 mb-4">{t('noRoutesHint')}</p>
              <Button onClick={() => openModal('openRoute')} className="bg-gradient-to-r from-[#1E4ED8] to-[#2563EB]">
                <Plus className="w-4 h-4" /> {t('openFirstRouteAction')}
              </Button>
            </CardBody>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredRoutes.map(route => {
              const wpList = getEffectiveRouteWaypoints(route, route.aircraftList);
              const legs = getEffectiveRouteLegs(route, route.aircraftList);
              const isMultiLeg = wpList.length >= 4 || (wpList.length === 3 && wpList[0] !== wpList[2]);

              return (
                <Card
                  key={route.id}
                  hover
                  onClick={() => selectRoute(selectedRouteId === route.id ? null : route.id)}
                  className={cn(
                    selectedRouteId === route.id && 'border-[#3B82F6] ring-1 ring-[#3B82F6]/35 shadow-[0_12px_32px_rgba(37,99,235,0.2)]'
                  )}
                >
                  <CardBody className="p-4">
                    <div className="flex flex-col lg:flex-row lg:items-center gap-3.5 lg:gap-4">
                      <div className="min-w-0 lg:min-w-[190px] lg:max-w-[300px]">
                        {isMultiLeg ? (
                          <div className="flex items-center gap-1 flex-wrap font-mono text-sm font-extrabold text-slate-100">
                            {wpList.map((code, idx) => (
                              <span key={`${code}-${idx}`} className="inline-flex items-center gap-1">
                                {idx > 0 && <ArrowRight className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />}
                                <span className="inline-flex items-center gap-1">
                                  <span className="text-xs">{getCountryFlag(AIRPORTS_BY_IATA[code]?.countryCode ?? '')}</span>
                                  <span>{code}</span>
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span>{getCountryFlag(route.origin?.countryCode ?? '')}</span>
                            <span className="text-sm font-extrabold text-slate-100 font-mono inline-flex items-center gap-1.5">
                              <span>{route.originIata}</span>
                              {route.isOneWay ? (
                                <ArrowRight className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
                              ) : (
                                <span className="text-[#60A5FA]">↔</span>
                              )}
                              <span>{route.destIata}</span>
                            </span>
                            <span>{getCountryFlag(route.dest?.countryCode ?? '')}</span>
                          </div>
                        )}

                        <p className="text-[11px] text-slate-400 mt-1 truncate" title={wpList.join(' → ')}>
                          <span className="font-mono font-bold text-[#60A5FA]">{route.flightNumber}</span> · {route.distanceFormatted}
                          {isMultiLeg ? ` · ${legs.length} Leg` : ''}
                        </p>

                        {isMultiLeg && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {legs.map((leg) => (
                              <span
                                key={`${route.id}-${leg.legIndex}`}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#081126] border border-[#1E2D4F] text-[10px] font-mono text-[#60A5FA]"
                              >
                                <span>{leg.fromIata}</span>
                                <ArrowRight className="w-2.5 h-2.5 text-[#FBBF24]" />
                                <span>{leg.toIata}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant={route.status === 'active' ? 'active' : 'warning'} dot>
                            {route.status}
                          </Badge>
                          <span className="text-xs text-slate-300">
                            {route.frequencyPerWeek}x/wk ({(Math.round(((route.frequencyPerWeek * Math.max(1, route.aircraftList.length)) / 7) * 10) / 10)}× {route.isOneWay ? '1-Arah' : 'Rotasi'}/d · {formatHourHHMM(route.departureHour ?? 7).time}) · {route.aircraftList.length} ac ({route.totalSeatsPerFlight} seats)
                          </span>
                          <span className="text-xs text-slate-400 capitalize flex items-center gap-1">
                            <Globe size={11} className="text-[#60A5FA]" /> {route.type}
                          </span>
                          {route.aircraftList.length > 0 && (
                            <span className="text-xs text-[#FBBF24] font-mono truncate">
                              {route.aircraftList.slice(0, 2).map(a => a.registration).join(', ')}
                              {route.aircraftList.length > 2 ? ` +${route.aircraftList.length - 2}` : ''}
                            </span>
                          )}
                        </div>
                        <div className="mt-2">
                          <ProgressBar
                            value={Math.round(route.loadFactor * 100)}
                            size="sm"
                            color="auto"
                            label={`Load Factor: ${Math.round(route.loadFactor * 100)}% · Econ ${formatTicketPrice(route.prices.economy, ticketCurrency)} · Demand ${route.dailyDemand}/d`}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between lg:justify-end gap-3 pt-1 lg:pt-0 border-t lg:border-t-0 border-[#1E2D4F]">
                        <div className="text-left lg:text-right">
                          <p className={cn('text-sm font-extrabold font-mono', route.isProfitable ? 'text-emerald-400' : 'text-red-400')}>
                            {route.isProfitable ? '+' : ''}{route.profitFormatted}/mo
                          </p>
                          <p className="text-xs text-slate-400">Rev: {route.revenueFormatted}</p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectRoute(route.id);
                            setView('flight-schedule');
                          }}
                          title={t('navSchedule')}
                          className="px-3 py-1.5 rounded-xl bg-[#081126] border border-[#1E2D4F] hover:border-[#3B82F6] text-xs font-semibold text-[#60A5FA] flex items-center gap-1.5 shrink-0 transition-colors"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          <span>{t('navSchedule')}</span>
                        </button>

                        <ChevronRight className="w-4 h-4 text-slate-500 hidden sm:block" />
                      </div>
                    </div>
                  </CardBody>
                </Card>
              );
            })}
          </div>
        )}

        {/* Charter & Special Contracts Desk */}
        <Card className="mt-4">
          <CardHeader>
            <CardTitle icon={<Briefcase className="w-4 h-4 text-[#FBBF24]" />}>
              {isId ? 'Kontrak Charter & Penerbangan Khusus' : 'Charter & Special Contracts'}
            </CardTitle>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-400">
                {idleFleet.length} {isId ? 'pesawat idle siap' : 'idle jets ready'}
              </span>
              <Button size="xs" variant="outline" onClick={refreshCharterOffers}>
                <RefreshCw className="w-3 h-3" /> {isId ? 'Segarkan' : 'Refresh'}
              </Button>
            </div>
          </CardHeader>
          <CardBody className="space-y-4">
            {activeCharters.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  {isId ? 'Charter Sedang Berjalan' : 'Active Charters'}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {activeCharters.map((ch) => (
                    <div key={ch.contract.id} className="rounded-xl bg-emerald-950/20 border border-emerald-500/30 p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-100 truncate">{isId ? ch.contract.titleId : ch.contract.titleEn}</p>
                        <p className="text-slate-400 mt-0.5">
                          <span className="font-mono text-sky-400">{ch.aircraftReg}</span> · {ch.daysRemaining}/{ch.contract.durationDays} {isId ? 'hari lagi' : 'days left'}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-emerald-400 shrink-0">
                        +{formatCurrency(ch.contract.payout, 'USD', true)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {charterOffers.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                {isId ? 'Klik "Segarkan" untuk mencari penawaran kontrak charter baru.' : 'Click "Refresh" to generate new charter offers.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {charterOffers.map((offer) => {
                  const compatibleIdle = idleFleet.find(
                    (ac) => ac.range >= offer.distanceKm && ac.totalSeats >= offer.minSeats
                  );
                  return (
                    <div key={offer.id} className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-3.5 flex flex-col justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
                            {offer.category}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {offer.durationDays}d · exp {offer.expiresInDays}d
                          </span>
                        </div>
                        <p className="font-bold text-slate-100 leading-snug pt-1">
                          {isId ? offer.titleId : offer.titleEn}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {offer.distanceKm.toLocaleString()} km · Min {offer.minSeats} seats · +{offer.reputationBonus} Rep
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[#1E2D4F] flex items-center justify-between gap-2">
                        <span className="font-mono font-extrabold text-emerald-400 text-sm">
                          +{formatCurrency(offer.payout, 'USD', true)}
                        </span>
                        <Button
                          size="xs"
                          variant="primary"
                          disabled={!compatibleIdle}
                          title={!compatibleIdle ? `Butuh pesawat idle range ≥ ${offer.distanceKm} km & ≥ ${offer.minSeats} kursi` : ''}
                          onClick={() => compatibleIdle && acceptCharterContract(offer.id, compatibleIdle.id)}
                        >
                          <Plane className="w-3 h-3" /> {compatibleIdle ? compatibleIdle.registration : (isId ? 'Tak Ada Pesawat' : 'No Idle Jet')}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {selectedRoute && (
        <RouteDetail route={selectedRoute} onClose={() => selectRoute(null)} />
      )}

      <OpenRouteModal
        isOpen={modals.openRoute}
        initialOriginIata={preselectedOriginIata}
        onClose={() => {
          closeModal('openRoute');
          clearPreselectedOrigin();
        }}
      />
    </div>
  );
}

export default RouteScreen;
