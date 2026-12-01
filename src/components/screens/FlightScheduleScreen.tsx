'use client';
// src/components/screens/FlightScheduleScreen.tsx
import { useState, useEffect, useMemo } from 'react';
import {
  Plane,
  Clock,
  Users,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  Info,
  Calendar,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { AIRPORTS_BY_IATA } from '../../data/airports';
import { GAME_CONFIG } from '../../data/gameConfig';
import {
  formatDuration,
  getCountryFlag,
  cn,
} from '../../lib/utils';
import { sampleDayFraction } from '../../lib/simClock';
import {
  formatHourHHMM,
  generateRouteSchedule,
  type ScheduledFlightLeg,
  type ScheduledRoundTrip,
} from '../../engine/FlightSchedule';
import { Card, CardBody } from '../ui/Card';
import { Button } from '../ui/Button';

const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function getUtcOffsetLabel(timezone: string | undefined, lng: number): string {
  if (timezone) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        timeZoneName: 'shortOffset',
      }).formatToParts(new Date());
      const tz = parts.find(p => p.type === 'timeZoneName')?.value;
      if (tz) return tz.replace('GMT', 'UTC');
    } catch {
      // fall through to longitude estimate
    }
  }
  const hrs = Math.round(lng / 15);
  return `UTC${hrs >= 0 ? `+${hrs}` : hrs}`;
}

function formatHourDuration(hoursFloat: number): string {
  const totalMins = Math.max(0, Math.round(hoursFloat * 60));
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${m}m`;
}

export function FlightScheduleScreen() {
  const {
    airline,
    routes,
    fleet,
    gameDate,
    isPaused,
    isRunning,
    gameSpeed,
    updateDepartureHour,
  } = useGameStore();
  const {
    selectedRouteId,
    selectRoute,
    setView,
    openModal,
    language,
  } = useUIStore();
  const isId = language === 'id';

  const activeRoute = useMemo(
    () => routes.find(r => r.id === selectedRouteId) ?? routes[0] ?? null,
    [routes, selectedRouteId]
  );

  const [dayOffset, setDayOffset] = useState<number>(0); // 0 = Today, 1 = Tomorrow, etc.
  const [selectedAircraftIdx, setSelectedAircraftIdx] = useState<number>(0);
  const [currentHour, setCurrentHour] = useState<number>(7);

  useEffect(() => {
    const sync = () => {
      const frac = sampleDayFraction(isPaused, isRunning, gameSpeed, GAME_CONFIG.realSecondsPerGameDay);
      setCurrentHour(frac * 24);
    };
    sync();
    const id = setInterval(sync, 350);
    return () => clearInterval(id);
  }, [isPaused, isRunning, gameSpeed]);

  useEffect(() => {
    setSelectedAircraftIdx(0);
  }, [activeRoute?.id]);

  if (!activeRoute) {
    return (
      <div className="p-6 h-full flex items-center justify-center">
        <Card className="max-w-md w-full">
          <CardBody className="p-8 text-center space-y-3">
            <Plane className="w-12 h-12 mx-auto text-slate-500 opacity-50" />
            <h2 className="text-lg font-bold text-slate-100">
              {isId ? 'Belum Ada Rute Penerbangan' : 'No Flight Routes Yet'}
            </h2>
            <p className="text-xs text-slate-400">
              {isId
                ? 'Buka rute terlebih dahulu untuk melihat jadwal penerbangan PP dan rotasi armada harian.'
                : 'Open a commercial route first to inspect daily round-trip schedules and aircraft rotation.'}
            </p>
            <Button
              onClick={() => {
                setView('routes');
                openModal('openRoute');
              }}
            >
              <Plus className="w-4 h-4" /> {isId ? 'Buka Rute Pertama' : 'Open First Route'}
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  const origin = AIRPORTS_BY_IATA[activeRoute.originIata];
  const dest = AIRPORTS_BY_IATA[activeRoute.destIata];

  const assignedIds = activeRoute.assignedAircraftIds?.length
    ? activeRoute.assignedAircraftIds
    : activeRoute.assignedAircraftId ? [activeRoute.assignedAircraftId] : [];
  const assignedAircraftList = assignedIds
    .map(id => fleet.find(a => a.id === id))
    .filter((a): a is NonNullable<typeof a> => !!a);

  const todayDow = new Date(gameDate).getDay();
  const targetDow = (todayDow + dayOffset) % 7;
  const schedule = generateRouteSchedule(activeRoute, assignedAircraftList, targetDow, true);

  // Flatten all outbound + return legs chronologically for the main timetable
  interface FlatFlightRow {
    leg: ScheduledFlightLeg;
    trip: ScheduledRoundTrip;
    status: 'in_flight' | 'completed' | 'turnaround' | 'on_time' | 'suspended';
  }

  const flightRows: FlatFlightRow[] = [];
  for (const trip of schedule.roundTrips) {
    for (const leg of [trip.outbound, trip.returnLeg]) {
      let status: FlatFlightRow['status'] = 'on_time';
      if (activeRoute.status !== 'active') {
        status = 'suspended';
      } else if (dayOffset === 0) {
        const inFlight =
          (currentHour >= leg.departHour && currentHour < leg.arriveHour) ||
          (currentHour + 24 >= leg.departHour && currentHour + 24 < leg.arriveHour);
        if (inFlight) {
          status = 'in_flight';
        } else if (
          leg.direction === 'return' &&
          currentHour >= trip.outbound.arriveHour &&
          currentHour < trip.returnLeg.departHour
        ) {
          status = 'turnaround';
        } else if (currentHour >= leg.arriveHour) {
          status = 'completed';
        }
      }
      flightRows.push({ leg, trip, status });
    }
  }
  flightRows.sort((a, b) => a.leg.departHour - b.leg.departHour);

  const totalAirborneHours = flightRows.reduce((s, r) => s + r.leg.durationHours, 0);
  const estDailyPax = Math.round(
    schedule.roundTrips.reduce((s, t) => s + t.aircraftSeats * 2 * activeRoute.loadFactor, 0)
  );

  // Selected aircraft rotation panel
  const rotationGroups = assignedAircraftList.length > 0 ? assignedAircraftList : [null];
  const safeAcIdx = Math.min(selectedAircraftIdx, rotationGroups.length - 1);
  const rotAircraft = rotationGroups[safeAcIdx];
  const rotTrips = schedule.roundTrips.filter(tr =>
    rotAircraft ? tr.aircraftId === rotAircraft.id : tr.aircraftId === null
  );
  const rotFlightsPerDay = rotTrips.length * 2;
  const rotAirborneHours = rotTrips.reduce(
    (s, t) => s + t.outbound.durationHours + t.returnLeg.durationHours,
    0
  );
  const rotUtilizationPct = Math.min(100, Math.round((rotAirborneHours / 16) * 100));
  const rotTurnaroundHours = rotTrips[0]?.turnaroundHours ?? 0.75;

  // Build rotation timeline stops: e.g. SIN -> CGK -> SIN -> CGK...
  const timelineStops: { iata: string; isOrigin: boolean; active: boolean }[] = [];
  if (rotTrips.length > 0) {
    timelineStops.push({ iata: activeRoute.originIata, isOrigin: true, active: false });
    rotTrips.forEach((t) => {
      const outActive = dayOffset === 0 && currentHour >= t.outbound.departHour && currentHour < t.outbound.arriveHour;
      const retActive = dayOffset === 0 && currentHour >= t.returnLeg.departHour && currentHour < t.returnLeg.arriveHour;
      timelineStops.push({ iata: activeRoute.destIata, isOrigin: false, active: outActive });
      timelineStops.push({ iata: activeRoute.originIata, isOrigin: true, active: retActive });
    });
  }

  // Schedule Alerts calculation
  const lowConditionAc = assignedAircraftList.filter(a => a.condition < 0.80);
  const activeLegNow = dayOffset === 0 ? flightRows.find(r => r.status === 'in_flight') : undefined;
  const upcomingLeg = flightRows.find(r => r.leg.departHour > (dayOffset === 0 ? currentHour : 0)) ?? flightRows[0];
  const hoursUntilNext = upcomingLeg
    ? ((upcomingLeg.leg.departHour - (dayOffset === 0 ? currentHour : 0) + 24) % 24)
    : 0;

  const dayNames = isId ? DAY_NAMES_ID : DAY_NAMES_EN;
  const originUtc = getUtcOffsetLabel(origin?.timezone, origin?.lng ?? 0);
  const destUtc = getUtcOffsetLabel(dest?.timezone, dest?.lng ?? 0);

  return (
    <div className="p-6 space-y-5 max-w-[1440px] mx-auto">
      {/* Top Header + Route & Day Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-sky-400">
            <Plane className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100">
              {isId ? 'Jadwal Penerbangan (Flight Schedule)' : 'Flight Schedule'}
            </h1>
            <p className="text-xs text-slate-400">
              {isId ? 'Kelola operasional jadwal PP harian & rotasi pesawat per rute' : 'Manage your daily flight operations and aircraft rotation per route'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Route Picker */}
          <select
            value={activeRoute.id}
            onChange={(e) => selectRoute(e.target.value)}
            className="bg-[#111827] border border-[#1e293b] rounded-lg px-3 py-2 text-xs font-semibold text-slate-100 focus:outline-none focus:border-blue-500"
          >
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.flightNumber}: {r.originIata} ↔ {r.destIata} ({r.frequencyPerWeek}x/wk)
              </option>
            ))}
          </select>

          {/* Departure Hour Quick Selector */}
          <div className="flex items-center gap-1.5 bg-[#111827] border border-[#1e293b] rounded-lg px-2.5 py-1.5 text-xs">
            <Clock className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-slate-400 hidden sm:inline">{isId ? 'Berangkat:' : 'Start:'}</span>
            <select
              value={activeRoute.departureHour ?? 7}
              onChange={(e) => updateDepartureHour(activeRoute.id, Number(e.target.value))}
              className="bg-transparent font-mono font-bold text-sky-400 focus:outline-none"
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h} className="bg-[#0d1529] text-slate-100">
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>

          {/* Day Picker */}
          <div className="flex items-center gap-1.5 bg-[#111827] border border-[#1e293b] rounded-lg px-2.5 py-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-blue-400" />
            <select
              value={dayOffset}
              onChange={(e) => setDayOffset(Number(e.target.value))}
              className="bg-transparent font-medium text-slate-100 focus:outline-none"
            >
              <option value={0} className="bg-[#0d1529]">{isId ? 'Hari Ini' : 'Today'}</option>
              <option value={1} className="bg-[#0d1529]">{isId ? 'Besok' : 'Tomorrow'}</option>
              {[2, 3, 4, 5, 6].map((offset) => (
                <option key={offset} value={offset} className="bg-[#0d1529]">
                  {dayNames[(todayDow + offset) % 7]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Hero Route Pair Banner + 3 KPI Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-[#111827] border border-[#1e293b] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          {/* Origin */}
          <div className="flex items-center gap-3 min-w-[180px]">
            <span className="text-3xl leading-none">{getCountryFlag(origin?.countryCode ?? '')}</span>
            <div>
              <p className="text-sm font-bold text-slate-100 leading-snug">
                {origin?.city ?? activeRoute.originIata} <span className="text-sky-400 font-mono">({activeRoute.originIata})</span>
              </p>
              <p className="text-[11px] text-slate-400 truncate max-w-[190px]">{origin?.name}</p>
              <p className="text-[11px] font-mono text-slate-500">{originUtc}</p>
            </div>
          </div>

          {/* Center PP Flight Path */}
          <div className="flex-1 min-w-[110px] flex items-center gap-2 px-2">
            <div className="flex-1 border-t border-dashed border-[#2d3f5e]" />
            <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-sky-400 shrink-0">
              <Plane className="w-4 h-4 rotate-90" />
            </div>
            <div className="flex-1 border-t border-dashed border-[#2d3f5e]" />
          </div>

          {/* Destination */}
          <div className="flex items-center gap-3 min-w-[180px] justify-end text-right">
            <div>
              <p className="text-sm font-bold text-slate-100 leading-snug">
                {dest?.city ?? activeRoute.destIata} <span className="text-cyan-400 font-mono">({activeRoute.destIata})</span>
              </p>
              <p className="text-[11px] text-slate-400 truncate max-w-[190px]">{dest?.name}</p>
              <p className="text-[11px] font-mono text-slate-500">{destUtc}</p>
            </div>
            <span className="text-3xl leading-none">{getCountryFlag(dest?.countryCode ?? '')}</span>
          </div>
        </div>

        {/* 3 KPI Box */}
        <div className="lg:col-span-4 bg-[#111827] border border-[#1e293b] rounded-2xl p-5 grid grid-cols-3 gap-3 items-center">
          <div className="flex items-center gap-2.5">
            <Plane className="w-5 h-5 text-sky-400 shrink-0 hidden sm:block" />
            <div>
              <p className="text-lg font-bold font-mono text-slate-100 leading-tight">{flightRows.length}</p>
              <p className="text-[11px] text-slate-400">{isId ? 'Penerbangan' : 'Flights'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-blue-400 shrink-0 hidden sm:block" />
            <div>
              <p className="text-lg font-bold font-mono text-slate-100 leading-tight">{formatHourDuration(totalAirborneHours)}</p>
              <p className="text-[11px] text-slate-400">{isId ? 'Total Terbang' : 'Total Airborne'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-emerald-400 shrink-0 hidden sm:block" />
            <div>
              <p className="text-lg font-bold font-mono text-slate-100 leading-tight">{estDailyPax.toLocaleString()}</p>
              <p className="text-[11px] text-slate-400">{isId ? 'Penumpang/hr' : 'Passengers/d'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content: Schedule Table (8 cols) + Aircraft Rotation (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Flight Schedule Table */}
        <div className="xl:col-span-8 bg-[#111827] border border-[#1e293b] rounded-2xl overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1e293b] bg-[#0d1529]/60 text-xs text-slate-400">
                  <th className="text-left font-semibold px-4 py-3.5">{isId ? 'No. Terbang' : 'Flight No.'}</th>
                  <th className="text-left font-semibold px-4 py-3.5">{isId ? 'Dari → Ke' : 'From → To'}</th>
                  <th className="text-left font-semibold px-4 py-3.5">{isId ? 'Berangkat' : 'Departure'}</th>
                  <th className="text-left font-semibold px-4 py-3.5">{isId ? 'Tiba' : 'Arrival'}</th>
                  <th className="text-left font-semibold px-4 py-3.5">{isId ? 'Pesawat' : 'Aircraft'}</th>
                  <th className="text-right font-semibold px-4 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]">
                {flightRows.map(({ leg, trip, status }) => {
                  const dep = formatHourHHMM(leg.departHour);
                  const arr = formatHourHHMM(leg.arriveHour);
                  const statusBadge = status === 'in_flight'
                    ? { label: isId ? 'Terbang' : 'In Flight', cls: 'bg-sky-600/20 border-sky-500/50 text-sky-300', dot: 'bg-sky-400 animate-pulse' }
                    : status === 'completed'
                      ? { label: isId ? 'Selesai' : 'Arrived', cls: 'bg-emerald-700/25 border-emerald-600/40 text-emerald-300', dot: 'bg-emerald-400' }
                      : status === 'turnaround'
                        ? { label: 'Turnaround', cls: 'bg-amber-600/20 border-amber-500/40 text-amber-300', dot: 'bg-amber-400' }
                        : status === 'suspended'
                          ? { label: isId ? 'Ditangguhkan' : 'Suspended', cls: 'bg-red-700/25 border-red-600/40 text-red-300', dot: 'bg-red-400' }
                          : { label: isId ? 'Tepat Waktu' : 'On Time', cls: 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300', dot: 'bg-emerald-400' };

                  return (
                    <tr
                      key={leg.legId}
                      className={cn(
                        'transition-colors hover:bg-[#1a2235]/60',
                        status === 'in_flight' && 'bg-blue-950/25'
                      )}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                            style={{ backgroundColor: airline?.logoColor ?? '#3b82f6' }}
                          >
                            {airline?.iataCode ?? 'AE'}
                          </span>
                          <span className="font-mono font-bold text-slate-100">{leg.flightNumber}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-slate-200 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {leg.fromIata}
                          <ArrowRight className="w-3.5 h-3.5 text-sky-400" />
                          {leg.toIata}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-200">
                        {dep.time}{dep.nextDay ? <span className="text-[10px] text-amber-400 ml-0.5">+1</span> : null}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-200">
                        {arr.time}{arr.nextDay ? <span className="text-[10px] text-amber-400 ml-0.5">+1</span> : null}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-mono font-semibold text-slate-100">{trip.aircraftReg}</p>
                        <p className="text-slate-400">{trip.aircraftModel}</p>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border', statusBadge.cls)}>
                          <span className={cn('w-1.5 h-1.5 rounded-full', statusBadge.dot)} />
                          {statusBadge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Aircraft Rotation Panel */}
        <div className="xl:col-span-4 bg-[#111827] border border-[#1e293b] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Plane className="w-4 h-4 text-sky-400" />
              {isId ? 'Rotasi Pesawat' : 'Aircraft Rotation'}
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-900/30 border border-emerald-600/40 text-emerald-300">
              ● {rotAircraft?.status === 'maintenance' ? 'Maintenance' : 'Active'}
            </span>
          </div>

          {rotationGroups.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {rotationGroups.map((ac, idx) => (
                <button
                  key={ac?.id ?? idx}
                  onClick={() => setSelectedAircraftIdx(idx)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-all',
                    safeAcIdx === idx
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#0a0f1e] border-[#1e293b] text-slate-400 hover:text-white'
                  )}
                >
                  {ac?.registration ?? 'Unassigned'}
                </button>
              ))}
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-200">
              <span className="font-mono text-sky-400">{rotAircraft?.registration ?? 'No Aircraft'}</span>
              {rotAircraft ? ` | ${rotAircraft.modelName}` : ''}
            </p>
          </div>

          {/* Sleek Custom Livery Aircraft Visual Card */}
          <div
            className="relative rounded-xl overflow-hidden border border-[#1e293b] h-28 flex items-center justify-center px-4"
            style={{
              background: `linear-gradient(135deg, ${airline?.logoColor ?? '#1d4ed8'}33 0%, #0a1628 55%, #0ea5e922 100%)`,
            }}
          >
            <div className="absolute top-2.5 left-3 text-[10px] font-bold uppercase tracking-widest text-slate-300/80">
              {airline?.name ?? 'Airline Empire'}
            </div>
            <div className="absolute bottom-2 right-3 font-mono text-[10px] text-sky-300/90">
              {rotAircraft ? `${rotAircraft.totalSeats} seats · ${Math.round(rotAircraft.condition * 100)}% cond` : 'Assign aircraft'}
            </div>
            <svg viewBox="0 0 260 72" className="w-56 h-20 drop-shadow-lg" aria-hidden="true">
              <path
                d="M20 42 L85 38 L138 14 L152 14 L122 38 L195 36 C222 36 242 40 245 44 C242 48 220 50 190 50 L44 50 L24 62 L14 62 L24 48 L12 45 Z"
                fill="#e2e8f0"
                stroke="#94a3b8"
                strokeWidth="1.2"
              />
              <path d="M18 42 L34 22 L46 22 L38 40 Z" fill={airline?.logoColor ?? '#3b82f6'} />
              <rect x="78" y="40" width="96" height="3" rx="1.5" fill={airline?.logoColor ?? '#3b82f6'} />
              <path d="M214 39 L228 41 L214 43 Z" fill="#0f172a" />
            </svg>
          </div>

          {/* Daily Utilization */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">{isId ? 'Utilisasi Harian' : 'Daily Utilization'}</span>
              <span className="font-mono font-bold text-slate-200">
                {formatHourDuration(rotAirborneHours)} · <span className="text-sky-400">{rotUtilizationPct}%</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#0a0f1e] border border-[#1e293b] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-300"
                style={{ width: `${rotUtilizationPct}%` }}
              />
            </div>
          </div>

          {/* Rotation Stats */}
          <div className="space-y-2 text-xs pt-1 border-t border-[#1e293b]">
            <div className="flex justify-between">
              <span className="text-slate-400">{isId ? 'Penerbangan per Hari' : 'Flights per Day'}</span>
              <span className="font-mono font-bold text-slate-100">{rotFlightsPerDay}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isId ? 'Total Pulang–Pergi (PP)' : 'Round Trips'}</span>
              <span className="font-mono font-bold text-slate-100">{rotTrips.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isId ? 'Waktu Turnaround' : 'Turnaround Time'}</span>
              <span className="font-mono font-bold text-slate-100">{formatHourDuration(rotTurnaroundHours)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isId ? 'Parkir Bermalam' : 'Overnight Parking'}</span>
              <span className="font-mono font-bold text-sky-400">{activeRoute.originIata}</span>
            </div>
          </div>

          {/* Rotation Timeline Chain */}
          {timelineStops.length > 0 && (
            <div className="pt-2 border-t border-[#1e293b] space-y-2">
              <p className="text-xs font-semibold text-slate-300">
                {isId ? 'Timeline Rotasi PP' : 'Rotation Timeline'}
              </p>
              <div className="flex items-center justify-between gap-1 overflow-x-auto pb-1">
                {timelineStops.map((stop, idx) => (
                  <div key={idx} className="flex items-center flex-1 min-w-fit">
                    <div className="flex flex-col items-center">
                      <span
                        className={cn(
                          'w-3.5 h-3.5 rounded-full border-2',
                          stop.active
                            ? 'bg-sky-400 border-white scale-110 shadow'
                            : stop.isOrigin
                              ? 'bg-blue-500 border-blue-300'
                              : 'bg-emerald-500 border-emerald-300'
                        )}
                      />
                      <span className="text-[10px] font-mono text-slate-300 mt-1">{stop.iata}</span>
                    </div>
                    {idx < timelineStops.length - 1 && (
                      <div className="h-0.5 flex-1 min-w-[14px] bg-[#2d3f5e] -mt-4 mx-0.5" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom 2-Card Row: Route Details + Schedule Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-[#111827] border border-[#1e293b] rounded-2xl p-5 flex items-center gap-4">
          <div className="w-24 h-20 rounded-xl bg-gradient-to-br from-blue-900/50 to-cyan-900/40 border border-[#1e293b] flex flex-col items-center justify-center shrink-0 text-sky-400">
            <MapPin className="w-6 h-6 mb-1" />
            <span className="font-mono text-[11px] font-bold">{activeRoute.originIata} ↔ {activeRoute.destIata}</span>
          </div>
          <div className="flex-1 min-w-0 space-y-1.5 text-xs">
            <p className="text-sm font-bold text-slate-100 truncate">
              {origin?.city ?? activeRoute.originIata} – {dest?.city ?? activeRoute.destIata}
            </p>
            <div className="flex justify-between">
              <span className="text-slate-400">{isId ? 'Jarak' : 'Distance'}</span>
              <span className="font-mono font-semibold text-slate-200">{Math.round(activeRoute.distanceKm).toLocaleString()} km</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isId ? 'Durasi Terbang' : 'Flight Time'}</span>
              <span className="font-mono font-semibold text-slate-200">{formatDuration(activeRoute.flightDurationHours)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isId ? 'Tipe Pesawat' : 'Aircraft Type'}</span>
              <span className="font-semibold text-sky-400 truncate max-w-[170px]">{rotAircraft?.modelName ?? 'Unassigned'}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#111827] border border-[#1e293b] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              {isId ? 'Peringatan Jadwal' : 'Schedule Alerts'}
            </h3>
            <button
              onClick={() => setView('routes')}
              className="text-xs text-sky-400 hover:underline font-medium"
            >
              {isId ? 'Kelola Rute →' : 'Manage Routes →'}
            </button>
          </div>

          <div className="space-y-2 text-xs">
            {lowConditionAc.length > 0 ? (
              <div className="flex items-center gap-2.5 text-amber-300 bg-amber-950/30 border border-amber-700/40 rounded-lg px-3 py-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>
                  {isId
                    ? `${lowConditionAc.map(a => a.registration).join(', ')} kondisi < 80% — berisiko mengalami delay jika tidak dirawat.`
                    : `${lowConditionAc.map(a => a.registration).join(', ')} condition below 80% — higher delay risk without maintenance.`}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-emerald-300 bg-emerald-950/25 border border-emerald-700/40 rounded-lg px-3 py-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>
                  {isId ? 'Semua jadwal berjalan sesuai rencana.' : 'All schedules are on track.'}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2.5 text-slate-300 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-2">
              <Info className="w-4 h-4 shrink-0 text-sky-400" />
              <span>
                {activeLegNow
                  ? (isId
                    ? `Penerbangan ${activeLegNow.leg.flightNumber} sedang mengudara (${activeLegNow.leg.fromIata} → ${activeLegNow.leg.toIata}).`
                    : `Flight ${activeLegNow.leg.flightNumber} is currently airborne (${activeLegNow.leg.fromIata} → ${activeLegNow.leg.toIata}).`)
                  : upcomingLeg
                    ? (isId
                      ? `Penerbangan berikutnya ${upcomingLeg.leg.flightNumber} berangkat dalam ${formatHourDuration(hoursUntilNext)} (${upcomingLeg.leg.fromIata}).`
                      : `Next flight ${upcomingLeg.leg.flightNumber} departs in ${formatHourDuration(hoursUntilNext)} (${upcomingLeg.leg.fromIata}).`)
                    : (isId ? 'Belum ada penerbangan terjadwal.' : 'No scheduled departures.')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FlightScheduleScreen;
