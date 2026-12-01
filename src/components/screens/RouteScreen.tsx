'use client';
// src/components/screens/RouteScreen.tsx
import { useState, useMemo } from 'react';
import { Map, Plus, Plane, ChevronRight, Globe, CalendarClock, ArrowRight } from 'lucide-react';
import { Card, CardBody } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ProgressBar } from '../ui/ProgressBar';
import { useRoutes } from '../../hooks/useRoutes';
import { useUIStore } from '../../store/uiStore';
import { cn, getCountryFlag, formatTicketPrice } from '../../lib/utils';
import { AIRPORTS_BY_IATA } from '../../data/airports';
import OpenRouteModal from '../routes/OpenRouteModal';
import RouteDetail from '../routes/RouteDetail';
import { formatHourHHMM, getEffectiveRouteLegs, getEffectiveRouteWaypoints } from '../../engine/FlightSchedule';
import { useTranslation } from '../../lib/i18n';

export function RouteScreen() {
  const { t } = useTranslation();
  const { routes, stats } = useRoutes();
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
  } = useUIStore();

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
    <div className="flex h-full bg-[#0a0f1e] overflow-hidden relative">
      <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-100">{t('routesTitle')}</h1>
            <p className="text-sm text-slate-500 mt-0.5">{stats.active} {t('routesSubtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Ticket currency toggle */}
            <div className="flex gap-1 bg-[#111827] border border-[#1e293b] p-1 rounded-lg">
              {(['USD', 'IDR'] as const).map(cur => (
                <button
                  key={cur}
                  onClick={() => setTicketCurrency(cur)}
                  className={cn(
                    'px-2.5 py-1 rounded text-xs font-semibold transition-all',
                    ticketCurrency === cur ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  )}
                >
                  {cur === 'USD' ? '$ USD' : 'Rp IDR'}
                </button>
              ))}
            </div>
            <Button onClick={() => openModal('openRoute')}>
              <Plus className="w-4 h-4" /> {t('openNewRouteBtn')}
            </Button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: t('activeRoutesLabel'), value: stats.active, color: 'text-emerald-400' },
            { label: t('suspendedLabel'), value: stats.suspended, color: 'text-amber-400' },
            { label: t('profitableLabel'), value: stats.profitable, color: 'text-blue-400' },
            { label: t('avgLoadFactor'), value: `${Math.round(stats.avgLoadFactor * 100)}%`, color: stats.avgLoadFactor >= 0.7 ? 'text-emerald-400' : 'text-amber-400' },
          ].map(s => (
            <Card key={s.label}>
              <CardBody className="p-4">
                <p className="text-xs text-slate-500 mb-1">{s.label}</p>
                <p className={cn('text-2xl font-bold font-mono', s.color)}>{s.value}</p>
              </CardBody>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex gap-1 bg-[#111827] border border-[#1e293b] p-1 rounded-lg">
            {(['all', 'domestic', 'international', 'cargo'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilterType(f)}
                className={cn(
                  'px-3 py-1.5 rounded text-xs font-medium capitalize transition-all',
                  filterType === f ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                {f}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Filter by IATA, city, or flight #..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 min-w-48 bg-[#111827] border border-[#1e293b] rounded-lg px-4 py-2 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm"
          />
        </div>

        {/* Route Cards */}
        {filteredRoutes.length === 0 ? (
          <Card>
            <CardBody className="text-center py-16 text-slate-600">
              <Map className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium text-slate-500 mb-2">{t('noRoutesFound')}</p>
              <p className="text-xs text-slate-600 mb-4">{t('noRoutesHint')}</p>
              <Button onClick={() => openModal('openRoute')}><Plus className="w-4 h-4" /> {t('openFirstRouteAction')}</Button>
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
                className={cn(selectedRouteId === route.id && 'border-blue-500 ring-1 ring-blue-500/30')}
              >
                <CardBody className="p-4">
                  <div className="flex flex-col lg:flex-row lg:items-center gap-3.5 lg:gap-4">
                    <div className="min-w-0 lg:min-w-[180px] lg:max-w-[280px]">
                      {isMultiLeg ? (
                        <div className="flex items-center gap-1 flex-wrap font-mono text-sm font-bold text-slate-100">
                          {wpList.map((code, idx) => (
                            <span key={`${code}-${idx}`} className="inline-flex items-center gap-1">
                              {idx > 0 && <ArrowRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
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
                          <span className="text-sm font-bold text-slate-100 font-mono inline-flex items-center gap-1.5">
                            <span>{route.originIata}</span>
                            {route.isOneWay ? (
                              <ArrowRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            ) : (
                              <span>↔</span>
                            )}
                            <span>{route.destIata}</span>
                          </span>
                          <span>{getCountryFlag(route.dest?.countryCode ?? '')}</span>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500 mt-1 truncate" title={wpList.join(' → ')}>
                        {route.flightNumber} · {route.distanceFormatted}
                        {isMultiLeg ? ` · ${legs.length} Leg` : ''}
                      </p>

                      {isMultiLeg && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {legs.map((leg) => (
                            <span
                              key={`${route.id}-${leg.legIndex}`}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0a0f1e] border border-[#1e293b] text-[10px] font-mono text-sky-300"
                            >
                              <span>{leg.fromIata}</span>
                              <ArrowRight className="w-2.5 h-2.5 text-sky-400" />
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
                        <span className="text-xs text-slate-400">
                          {route.frequencyPerWeek}x/wk ({(Math.round(((route.frequencyPerWeek * Math.max(1, route.aircraftList.length)) / 7) * 10) / 10)}× {route.isOneWay ? '1-Arah' : 'Rotasi'}/d · {formatHourHHMM(route.departureHour ?? 7).time}) · {route.aircraftList.length} ac ({route.totalSeatsPerFlight} seats)
                        </span>
                        <span className="text-xs text-slate-500 capitalize flex items-center gap-1">
                          <Globe size={11} /> {route.type}
                        </span>
                        {route.aircraftList.length > 0 && (
                          <span className="text-xs text-sky-400 font-mono truncate">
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

                    <div className="flex items-center justify-between lg:justify-end gap-3 pt-1 lg:pt-0 border-t lg:border-t-0 border-[#1e293b]/70">
                      <div className="text-left lg:text-right">
                        <p className={cn('text-sm font-bold font-mono', route.isProfitable ? 'text-emerald-400' : 'text-red-400')}>
                          {route.isProfitable ? '+' : ''}{route.profitFormatted}/mo
                        </p>
                        <p className="text-xs text-slate-500">Rev: {route.revenueFormatted}</p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          selectRoute(route.id);
                          setView('flight-schedule');
                        }}
                        title={t('navSchedule')}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0a0f1e] border border-[#1e293b] hover:border-blue-500 text-xs font-medium text-sky-400 flex items-center gap-1 shrink-0"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>{t('navSchedule')}</span>
                      </button>

                      <ChevronRight className="w-4 h-4 text-slate-600 hidden sm:block" />
                    </div>
                  </div>
                </CardBody>
              </Card>
              );
            })}
          </div>
        )}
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
