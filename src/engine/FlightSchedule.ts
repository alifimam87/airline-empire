// src/engine/FlightSchedule.ts
import type { Aircraft, Route } from '../types';
import { calculateDistance } from '../lib/utils';

export interface RouteLegSpec {
  legIndex: number;
  fromIata: string;
  toIata: string;
  direction: 'outbound' | 'return';
}

export interface RouteItineraryResolution {
  rawWaypoints: string[];
  resolvedWaypoints: string[];
  endsAtHub: boolean;
  isRawTerminalValid: boolean;
  isOneWay: boolean;
  autoCompletedPP: boolean;
  terminalError?: string;
}

/** Return the ordered airport sequence of a route (falls back to A -> B -> A for legacy saves). */
export function getRouteWaypoints(
  route: Pick<Route, 'originIata' | 'destIata' | 'waypoints' | 'isOneWay'>
): string[] {
  if (route.waypoints && route.waypoints.length >= 2) {
    return route.waypoints;
  }
  if (route.isOneWay) {
    return [route.originIata, route.destIata];
  }
  return [route.originIata, route.destIata, route.originIata];
}

/** Convert an explicit waypoint array into ordered one-way flight legs. */
export function getLegsFromWaypoints(wp: string[]): RouteLegSpec[] {
  const legs: RouteLegSpec[] = [];
  const midpoint = Math.ceil((wp.length - 1) / 2);
  for (let i = 0; i < wp.length - 1; i++) {
    if (wp[i] === wp[i + 1]) continue;
    const isFinalReturnToStart = i > 0 && wp[i + 1] === wp[0];
    const direction: 'outbound' | 'return' =
      wp.length === 2 ? 'outbound' : (isFinalReturnToStart || i >= midpoint ? 'return' : 'outbound');
    legs.push({
      legIndex: legs.length,
      fromIata: wp[i],
      toIata: wp[i + 1],
      direction,
    });
  }
  return legs;
}

/** Convert a route's waypoints into ordered flight legs (e.g. CGK-DPS, DPS-LOP, LOP-CGK). */
export function getRouteLegs(
  route: Pick<Route, 'originIata' | 'destIata' | 'waypoints' | 'isOneWay'>
): RouteLegSpec[] {
  return getLegsFromWaypoints(getRouteWaypoints(route));
}

/**
 * Resolve the effective displayed waypoints for a route, incorporating multi-leg aircraft rotations
 * assigned to the route (e.g. CGK -> SUB -> LOP -> CGK) so every intermediate leg stays visible.
 */
export function getEffectiveRouteWaypoints(
  route: Pick<Route, 'originIata' | 'destIata' | 'waypoints' | 'isOneWay'>,
  assignedAircraftList?: Pick<Aircraft, 'rotation'>[]
): string[] {
  if (route.waypoints && route.waypoints.length >= 4) {
    return route.waypoints;
  }
  if (assignedAircraftList && assignedAircraftList.length > 0) {
    let bestRotation: string[] | null = null;
    for (const ac of assignedAircraftList) {
      const wp = ac.rotation?.waypoints;
      if (wp && wp.length >= 3 && (!bestRotation || wp.length > bestRotation.length)) {
        bestRotation = wp;
      }
    }
    if (bestRotation) return bestRotation;
  }
  return getRouteWaypoints(route);
}

export function getEffectiveRouteLegs(
  route: Pick<Route, 'originIata' | 'destIata' | 'waypoints' | 'isOneWay'>,
  assignedAircraftList?: Pick<Aircraft, 'rotation'>[]
): RouteLegSpec[] {
  return getLegsFromWaypoints(getEffectiveRouteWaypoints(route, assignedAircraftList));
}

/**
 * Validate and resolve multi-leg or point-to-point route chains under the Hub Termination Rule:
 * - If the final stop is a Hub (primary or secondary hub), one-way / open-jaw termination at that Hub is valid.
 * - If the final stop is NOT a Hub (e.g. CGK-LOP or CGK-DPS-LOP-PNK), ending there is invalid
 *   and must either be rejected or auto-completed PP / direct back to Hub.
 */
export function resolveRouteItinerary(
  rawStops: string[],
  hubIatas: string[],
  options: {
    allowOneWayToHub?: boolean;
    autoCompleteNonHub?: boolean;
    returnStrategy?: 'direct_hub' | 'backtrack_pp';
  } = {}
): RouteItineraryResolution {
  const {
    allowOneWayToHub = false,
    autoCompleteNonHub = true,
    returnStrategy = 'direct_hub',
  } = options;

  const clean: string[] = [];
  for (const code of rawStops) {
    if (!code) continue;
    if (clean[clean.length - 1] !== code) clean.push(code);
  }

  if (clean.length < 2) {
    return {
      rawWaypoints: clean,
      resolvedWaypoints: clean,
      endsAtHub: false,
      isRawTerminalValid: false,
      isOneWay: false,
      autoCompletedPP: false,
      terminalError: 'Pilih minimal bandara asal dan tujuan.',
    };
  }

  const startIata = clean[0];
  const lastIata = clean[clean.length - 1];
  const hubSet = new Set(hubIatas.length > 0 ? hubIatas : [startIata]);
  const returnHub = hubSet.has(startIata) ? startIata : (hubIatas[0] ?? startIata);
  const lastIsHub = hubSet.has(lastIata);

  // Case A: Simple 2-city pair A -> B
  if (clean.length === 2) {
    if (lastIsHub && allowOneWayToHub) {
      return {
        rawWaypoints: clean,
        resolvedWaypoints: clean,
        endsAtHub: true,
        isRawTerminalValid: true,
        isOneWay: lastIata !== startIata,
        autoCompletedPP: false,
      };
    }
    return {
      rawWaypoints: clean,
      resolvedWaypoints: [clean[0], clean[1], returnHub],
      endsAtHub: hubSet.has(returnHub),
      isRawTerminalValid: lastIsHub,
      isOneWay: false,
      autoCompletedPP: !lastIsHub,
      terminalError: !lastIsHub
        ? `${lastIata} bukan Hub — tidak bisa 1 arah, otomatis menjadi PP (${clean[0]} → ${clean[1]} → ${returnHub}).`
        : undefined,
    };
  }

  // Case B: Multi-stop chain already closing at a Hub (e.g. CGK-DPS-LOP-CGK or CGK-DPS-LOP-DPS-CGK)
  if (lastIsHub) {
    return {
      rawWaypoints: clean,
      resolvedWaypoints: clean,
      endsAtHub: true,
      isRawTerminalValid: true,
      isOneWay: lastIata !== startIata,
      autoCompletedPP: false,
    };
  }

  // Case C: Multi-stop chain ending at NON-HUB (e.g. CGK-DPS-LOP-PNK)
  const completed =
    returnStrategy === 'backtrack_pp'
      ? [...clean, ...clean.slice(1, -1).reverse(), returnHub]
      : [...clean, returnHub];

  return {
    rawWaypoints: clean,
    resolvedWaypoints: autoCompleteNonHub ? completed : clean,
    endsAtHub: autoCompleteNonHub,
    isRawTerminalValid: false,
    isOneWay: false,
    autoCompletedPP: autoCompleteNonHub,
    terminalError: `Tujuan akhir ${lastIata} bukan Hub — rute tidak bisa berakhir di ${lastIata}. Harus kembali ke Hub (${returnHub}).`,
  };
}

export interface ScheduledFlightLeg {
  legId: string;
  flightNumber: string;
  direction: 'outbound' | 'return';
  fromIata: string;
  toIata: string;
  departHour: number;  // 0..24+ (fractional hours)
  arriveHour: number;  // 0..24+
  durationHours: number;
  runwayNumber?: number;
  atcDelayMinutes?: number;
}

export interface ScheduledRoundTrip {
  tripIndex: number;
  waveNumber: number;
  aircraftId: string | null;
  aircraftReg: string;
  aircraftModel: string;
  aircraftSeats: number;
  aircraftCondition: number;
  aircraftTotalRev: number;
  turnaroundHours: number;
  legs: ScheduledFlightLeg[];
  outbound: ScheduledFlightLeg;
  returnLeg: ScheduledFlightLeg;
}

export interface RouteDailySchedule {
  frequencyPerWeek: number;
  roundTripsPerDayAvg: number;
  operatingDaysIndices: number[]; // 0=Sun..6=Sat
  tripsToday: number;
  totalLegsToday: number;
  roundTrips: ScheduledRoundTrip[];
}

export type LivePlanePhase = 'outbound' | 'turnaround_dest' | 'return' | 'turnaround_origin';

export interface LivePlaneTelemetry {
  trip: ScheduledRoundTrip;
  phase: LivePlanePhase;
  legProgress: number; // 0..1 when airborne
  activeFlightNumber: string;
  fromIata: string;
  toIata: string;
  departFormatted: string;
  arriveFormatted: string;
  isAirborne: boolean;
  activeRunway?: number;
  atcDelayMinutes?: number;
}

/** Generate 15-minute departure time options matching runway slots (plus any exact custom hour). */
export function getDepartureTimeOptions(currentValue?: number): { value: number; label: string }[] {
  const values = new Set<number>();
  for (let i = 0; i < 96; i++) {
    values.add(i * 0.25);
  }
  if (typeof currentValue === 'number' && !Number.isNaN(currentValue)) {
    const clamped = Math.max(0, Math.min(23.75, Math.round(currentValue * 4) / 4));
    values.add(clamped);
  }
  return Array.from(values)
    .sort((a, b) => a - b)
    .map((value) => ({ value, label: formatHourHHMM(value).time }));
}

export function formatHourHHMM(hourFloat: number): { time: string; nextDay: boolean } {
  const nextDay = hourFloat >= 24;
  const wrapped = ((hourFloat % 24) + 24) % 24;
  const totalMins = Math.round(wrapped * 60) % (24 * 60);
  const hh = Math.floor(totalMins / 60);
  const mm = totalMins % 60;
  return {
    time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
    nextDay,
  };
}

export function getTurnaroundHours(aircraft?: Aircraft): number {
  if (!aircraft) return 0.75;
  if (aircraft.category === 'regional') return 0.5;
  if (aircraft.category === 'narrow-body') return 0.75;
  return 1.0;
}

/** Deterministic operating days of week (0=Sun..6=Sat) for frequencies < 7x/wk. */
export function getOperatingDays(frequencyPerWeek: number): number[] {
  if (frequencyPerWeek >= 7) return [0, 1, 2, 3, 4, 5, 6];
  const count = Math.max(1, Math.min(6, Math.round(frequencyPerWeek)));
  const days: number[] = [];
  for (let i = 0; i < count; i++) {
    days.push(Math.floor((i * 7) / count));
  }
  return days;
}

/** How many PP trips an aircraft flies on a given dayOfWeek (0..6). */
export function getRoundTripsOnDay(frequencyPerWeek: number, dayOfWeek: number): number {
  const freq = Math.max(1, Math.min(28, Math.round(frequencyPerWeek)));
  const base = Math.floor(freq / 7);
  const rem = freq % 7;
  if (rem === 0) return base;
  const opDays = getOperatingDays(rem);
  return base + (opDays.includes(((dayOfWeek % 7) + 7) % 7) ? 1 : 0);
}

/**
 * Build deterministic PP flight timetable for a route & its assigned fleet on a given day.
 * When `forcePreview = true` (used in Schedule UI when frequency < 7), shows at least 1 operating day's schedule.
 */
export function generateRouteSchedule(
  route: Route,
  assignedAircraftList: Aircraft[],
  dayOfWeek = 1,
  forcePreview = false,
  airportsByIata?: Record<string, { lat?: number; lng?: number; runways?: number } | undefined>
): RouteDailySchedule {
  const freq = Math.max(1, Math.min(28, Math.round(route.frequencyPerWeek)));
  const operatingDaysIndices = getOperatingDays(freq);
  const rawTripsPerAc = getRoundTripsOnDay(freq, dayOfWeek);
  const tripsPerAc = forcePreview && rawTripsPerAc === 0 ? 1 : rawTripsPerAc;

  const baseDeparture = Math.max(0, Math.min(23.75, route.departureHour ?? 7));
  const units = assignedAircraftList.length > 0 ? assignedAircraftList : [null];
  const defaultRouteSpecs = getRouteLegs(route);
  const roundTrips: ScheduledRoundTrip[] = [];

  units.forEach((ac, acIdx) => {
    const cycleSpecs =
      ac?.rotation?.waypoints && ac.rotation.waypoints.length >= 2
        ? getRouteLegs({
            originIata: ac.rotation.waypoints[0],
            destIata: ac.rotation.waypoints[1],
            waypoints: ac.rotation.waypoints,
            isOneWay: ac.rotation.waypoints[0] !== ac.rotation.waypoints[ac.rotation.waypoints.length - 1],
          })
        : defaultRouteSpecs;
    const cruiseSpeed = ac ? Math.max(300, ac.cruiseSpeed) : 840;
    const legDurations = cycleSpecs.map((spec) => {
      if (airportsByIata) {
        const a = airportsByIata[spec.fromIata];
        const b = airportsByIata[spec.toIata];
        if (a?.lat != null && a?.lng != null && b?.lat != null && b?.lng != null) {
          const dist = calculateDistance(a.lat, a.lng, b.lat, b.lng);
          return Math.max(0.65, Math.round(((dist / cruiseSpeed) + 0.45) * 100) / 100);
        }
      }
      return ac
        ? Math.max(0.65, Math.round(((route.distanceKm / cruiseSpeed) + 0.45) * 100) / 100)
        : Math.max(0.75, route.flightDurationHours);
    });

    const turnaround = getTurnaroundHours(ac ?? undefined);
    const totalCycleHours = legDurations.reduce((s, d) => s + d, 0) + turnaround * cycleSpecs.length;
    const minWaveSpacing = Math.max(totalCycleHours, tripsPerAc > 1 ? 18 / tripsPerAc : totalCycleHours);
    const usesCustomAcSchedule = !!(ac?.customSchedule && ac.preferredDepartureHour != null);
    const acBaseDeparture = usesCustomAcSchedule
      ? Math.max(0, Math.min(23.75, ac!.preferredDepartureHour!))
      : baseDeparture;
    const staggerHours = !usesCustomAcSchedule && units.length > 1
      ? (acIdx * Math.min(3, Math.max(0.5, minWaveSpacing / units.length)))
      : 0;
    const targetReturnHour = usesCustomAcSchedule
      ? (ac!.preferredReturnHour ?? null)
      : (route.returnDepartureHour ?? ac?.preferredReturnHour ?? null);
    const firstReturnLegIdx = cycleSpecs.findIndex(s => s.direction === 'return');
    const flightOverrides = route.flightOverrides ?? {};
    let prevTripEndHour = -Infinity;
    let prevWaveDepartHour = (acBaseDeparture + staggerHours) % 24;

    for (let w = 0; w < tripsPerAc; w++) {
      let cursorHour = w === 0
        ? prevWaveDepartHour
        : Math.max(prevTripEndHour + turnaround, prevWaveDepartHour + minWaveSpacing);
      const suffix = units.length > 1 ? `-${acIdx + 1}` : '';
      const waveTag = tripsPerAc > 1 ? `${w + 1}` : '';

      const builtLegs: ScheduledFlightLeg[] = cycleSpecs.map((spec, idx) => {
        const legDur = legDurations[idx];
        const legLetter = String.fromCharCode(65 + idx);
        const flightNumber = `${route.flightNumber}${waveTag}${suffix}${legLetter}`;
        const perFlightOverride = flightOverrides[flightNumber];

        let departHour = cursorHour;
        if (perFlightOverride != null) {
          const cleanOver = Math.max(0, Math.min(23.75, perFlightOverride));
          if (idx === 0 && w === 0) {
            departHour = cleanOver;
          } else {
            const minAllowed = idx === 0 ? prevTripEndHour + turnaround : cursorHour;
            let cand = Math.floor(Math.max(0, minAllowed) / 24) * 24 + cleanOver;
            if (minAllowed > -Infinity && cand + 1e-6 < minAllowed) {
              cand += 24;
            }
            departHour = cand;
          }
        } else if (w === 0 && targetReturnHour != null && firstReturnLegIdx > 0 && idx === firstReturnLegIdx) {
          const earliestAllowed = cursorHour;
          let cand = Math.floor(earliestAllowed / 24) * 24 + Math.max(0, Math.min(23.75, targetReturnHour));
          if (cand + 1e-6 < earliestAllowed) {
            cand += 24;
          }
          departHour = cand;
        }

        const arriveHour = departHour + legDur;
        cursorHour = arriveHour + turnaround;
        return {
          legId: `${route.id}-leg-${idx}-${acIdx}-${w}`,
          flightNumber,
          direction: spec.direction,
          fromIata: spec.fromIata,
          toIata: spec.toIata,
          departHour,
          arriveHour,
          durationHours: legDur,
        };
      });

      const firstLeg = builtLegs[0];
      const lastLeg = builtLegs[builtLegs.length - 1];
      prevWaveDepartHour = firstLeg.departHour;
      prevTripEndHour = lastLeg.arriveHour;
      const effectiveTurnaround = firstReturnLegIdx > 0
        ? Math.max(turnaround, Math.round((builtLegs[firstReturnLegIdx].departHour - builtLegs[firstReturnLegIdx - 1].arriveHour) * 100) / 100)
        : turnaround;

      roundTrips.push({
        tripIndex: roundTrips.length + 1,
        waveNumber: w + 1,
        aircraftId: ac?.id ?? null,
        aircraftReg: ac?.registration ?? 'Unassigned',
        aircraftModel: ac?.modelName ?? 'Pending Aircraft',
        aircraftSeats: ac?.totalSeats ?? 0,
        aircraftCondition: ac?.condition ?? 1,
        aircraftTotalRev: ac?.totalRevenueGenerated ?? 0,
        turnaroundHours: effectiveTurnaround,
        legs: builtLegs,
        outbound: firstLeg,
        returnLeg: lastLeg,
      });
    }
  });

  roundTrips.sort((a, b) => a.outbound.departHour - b.outbound.departHour);

  const totalLegsToday = roundTrips.reduce((s, t) => s + t.legs.length, 0);

  return {
    frequencyPerWeek: freq,
    roundTripsPerDayAvg: Math.round(((freq * Math.max(1, units.length)) / 7) * 10) / 10,
    operatingDaysIndices,
    tripsToday: roundTrips.length,
    totalLegsToday,
    roundTrips,
  };
}

export const MOVEMENTS_PER_HOUR_PER_RUNWAY = 4;
const RUNWAY_SLOT_DURATION_HOURS = 1 / MOVEMENTS_PER_HOUR_PER_RUNWAY; // 0.25h (15 min) = 4 slots/hr/runway
const SLOTS_PER_DAY = 24 * MOVEMENTS_PER_HOUR_PER_RUNWAY; // 96

function toSlotIndex(hourFloat: number): number {
  const wrapped = ((hourFloat % 24) + 24) % 24;
  return Math.floor(wrapped / RUNWAY_SLOT_DURATION_HOURS) % SLOTS_PER_DAY;
}

export function getAirportHourlyCapacity(runways = 1): number {
  return Math.max(1, runways) * MOVEMENTS_PER_HOUR_PER_RUNWAY;
}

/**
 * Resolve airport runway capacity across all active player routes:
 * - Each physical runway supports at most 4 movements (takeoffs + landings combined) per hour
 *   (e.g. 1 runway = max 4/hr; CGK 3 runways = max 12/hr).
 * - Movements are spaced in 15-minute runway waves so aircraft do not all lift off simultaneously.
 */
export function resolveRunwaySchedules(
  routes: Route[],
  fleet: Aircraft[],
  airportsByIata: Record<string, { lat?: number; lng?: number; runways?: number } | undefined>,
  dayOfWeek = 1,
  forcePreview = false
): Map<string, RouteDailySchedule> {
  const fleetMap = new Map(fleet.map(a => [a.id, a]));
  const result = new Map<string, RouteDailySchedule>();

  for (const route of routes) {
    const acIds = route.assignedAircraftIds?.length
      ? route.assignedAircraftIds
      : route.assignedAircraftId ? [route.assignedAircraftId] : [];
    const assigned = acIds
      .map(id => fleetMap.get(id))
      .filter((a): a is Aircraft => !!a);
    result.set(route.id, generateRouteSchedule(route, assigned, dayOfWeek, forcePreview, airportsByIata));
  }

  // Chain multi-route assignments for the same aircraft sequentially on the same day
  // (Lower-frequency routes e.g. 2x/wk fly first; higher-frequency routes fill remaining hours)
  const orderedRoutes = [...routes]
    .filter(r => r.status === 'active')
    .sort((a, b) => a.frequencyPerWeek - b.frequencyPerWeek || (a.departureHour ?? 7) - (b.departureHour ?? 7));
  const aircraftBusyUntil = new Map<string, number>();

  for (const route of orderedRoutes) {
    const sched = result.get(route.id);
    if (!sched) continue;
    for (const trip of sched.roundTrips) {
      if (!trip.aircraftId || trip.legs.length === 0) continue;
      const ac = fleetMap.get(trip.aircraftId);
      const turnaround = getTurnaroundHours(ac);
      const busyEnd = aircraftBusyUntil.get(trip.aircraftId);
      if (busyEnd !== undefined) {
        const minStart = busyEnd + turnaround;
        const firstDep = trip.legs[0].departHour;
        if (firstDep < minStart - 0.01) {
          const shift = minStart - firstDep;
          for (const leg of trip.legs) {
            leg.departHour += shift;
            leg.arriveHour += shift;
          }
        }
      }
      const lastArr = trip.legs[trip.legs.length - 1].arriveHour;
      aircraftBusyUntil.set(trip.aircraftId, Math.max(aircraftBusyUntil.get(trip.aircraftId) ?? -Infinity, lastArr));
    }
  }

  // Track occupancy per airport: 15-min micro-slots (cap = runways) AND hourly totals (cap = 4 * runways)
  const airportMicroSlots = new Map<string, Map<number, number>>();
  const airportHourTotals = new Map<string, Map<number, number>>();

  const getMap = (outer: Map<string, Map<number, number>>, iata: string) => {
    let m = outer.get(iata);
    if (!m) {
      m = new Map<number, number>();
      outer.set(iata, m);
    }
    return m;
  };

  const reserveMovementPair = (
    fromIata: string,
    toIata: string,
    baseDepHour: number,
    durationHours: number
  ): { runwayNumber: number; delayHours: number } => {
    const depRunways = Math.max(1, airportsByIata[fromIata]?.runways ?? 1);
    const arrRunways = Math.max(1, airportsByIata[toIata]?.runways ?? 1);
    const depHourCap = depRunways * MOVEMENTS_PER_HOUR_PER_RUNWAY;
    const arrHourCap = arrRunways * MOVEMENTS_PER_HOUR_PER_RUNWAY;

    const depMicro = getMap(airportMicroSlots, fromIata);
    const depHour = getMap(airportHourTotals, fromIata);
    const arrMicro = getMap(airportMicroSlots, toIata);
    const arrHour = getMap(airportHourTotals, toIata);

    const baseDepSlot = toSlotIndex(baseDepHour);

    for (let step = 0; step < SLOTS_PER_DAY; step++) {
      const candDepSlot = (baseDepSlot + step) % SLOTS_PER_DAY;
      const candDepHr = Math.floor(candDepSlot / MOVEMENTS_PER_HOUR_PER_RUNWAY);

      const candArrHourFloat = baseDepHour + step * RUNWAY_SLOT_DURATION_HOURS + durationHours;
      const candArrSlot = toSlotIndex(candArrHourFloat);
      const candArrHr = Math.floor(candArrSlot / MOVEMENTS_PER_HOUR_PER_RUNWAY);

      const depMicroUsed = depMicro.get(candDepSlot) ?? 0;
      const depHrUsed = depHour.get(candDepHr) ?? 0;
      const arrMicroUsed = arrMicro.get(candArrSlot) ?? 0;
      const arrHrUsed = arrHour.get(candArrHr) ?? 0;

      if (
        depMicroUsed < depRunways &&
        depHrUsed < depHourCap &&
        arrMicroUsed < arrRunways &&
        arrHrUsed < arrHourCap
      ) {
        depMicro.set(candDepSlot, depMicroUsed + 1);
        depHour.set(candDepHr, depHrUsed + 1);
        arrMicro.set(candArrSlot, arrMicroUsed + 1);
        arrHour.set(candArrHr, arrHrUsed + 1);
        return {
          runwayNumber: depMicroUsed + 1,
          delayHours: step * RUNWAY_SLOT_DURATION_HOURS,
        };
      }
    }

    return { runwayNumber: 1, delayHours: 0 };
  };

  interface LegStepRef {
    trip: ScheduledRoundTrip;
    legIndex: number;
    leg: ScheduledFlightLeg;
  }

  const maxLegs = Math.max(
    0,
    ...routes
      .filter(r => r.status === 'active')
      .flatMap(r => (result.get(r.id)?.roundTrips ?? []).map(t => t.legs.length))
  );

  // Process wave-by-wave (leg 0 across routes, then leg 1, etc.) so delays cascade causally down each trip chain
  for (let idx = 0; idx < maxLegs; idx++) {
    const refs: LegStepRef[] = [];
    for (const route of routes) {
      if (route.status !== 'active') continue;
      const sched = result.get(route.id);
      if (!sched) continue;
      for (const trip of sched.roundTrips) {
        if (idx < trip.legs.length) {
          refs.push({ trip, legIndex: idx, leg: trip.legs[idx] });
        }
      }
    }

    refs.sort((a, b) => {
      if (a.leg.departHour !== b.leg.departHour) {
        return a.leg.departHour - b.leg.departHour;
      }
      return a.leg.legId.localeCompare(b.leg.legId);
    });

    for (const { trip, legIndex, leg } of refs) {
      const tripAc = trip.aircraftId ? fleetMap.get(trip.aircraftId) : undefined;
      if (tripAc && (tripAc.status === 'maintenance' || tripAc.status === 'grounded')) {
        continue;
      }
      const { runwayNumber, delayHours } = reserveMovementPair(
        leg.fromIata,
        leg.toIata,
        leg.departHour,
        leg.durationHours
      );
      leg.runwayNumber = runwayNumber;
      if (delayHours > 0) {
        leg.atcDelayMinutes = Math.round(delayHours * 60);
        for (let j = legIndex; j < trip.legs.length; j++) {
          trip.legs[j].departHour = j === 0
            ? (trip.legs[j].departHour + delayHours) % 24
            : trip.legs[j].departHour + delayHours;
          trip.legs[j].arriveHour += delayHours;
        }
      }
    }
  }

  return result;
}

export interface AirportRunwaySlotSummary {
  iata: string;
  runways: number;
  hourlyCapacity: number;
  usedInHour: number;
  usedInSlot: number;
  isFull: boolean;
  nextSuggestedHour: number;
}

/**
 * Inspect how busy an airport's runways are during the target hour & 15-min slot
 * (counting BOTH departures and arrivals vs `runways * 4` movements/hr).
 */
export function getAirportRunwaySlotSummary(
  iata: string,
  desiredHour: number,
  routes: Route[],
  fleet: Aircraft[],
  airportsByIata: Record<string, { runways?: number } | undefined>,
  excludeRouteId?: string
): AirportRunwaySlotSummary {
  const runways = Math.max(1, airportsByIata[iata]?.runways ?? 1);
  const hourlyCapacity = runways * MOVEMENTS_PER_HOUR_PER_RUNWAY;
  const filteredRoutes = excludeRouteId ? routes.filter(r => r.id !== excludeRouteId) : routes;
  const resolved = resolveRunwaySchedules(filteredRoutes, fleet, airportsByIata, 1, true);

  const slotCounts = new Map<number, number>();
  const hourCounts = new Map<number, number>();

  for (const route of filteredRoutes) {
    if (route.status !== 'active') continue;
    const sched = resolved.get(route.id);
    if (!sched) continue;
    for (const trip of sched.roundTrips) {
      for (const leg of trip.legs) {
        if (leg.fromIata === iata) {
          const s = toSlotIndex(leg.departHour);
          const h = Math.floor(s / MOVEMENTS_PER_HOUR_PER_RUNWAY);
          slotCounts.set(s, (slotCounts.get(s) ?? 0) + 1);
          hourCounts.set(h, (hourCounts.get(h) ?? 0) + 1);
        }
        if (leg.toIata === iata) {
          const s = toSlotIndex(leg.arriveHour);
          const h = Math.floor(s / MOVEMENTS_PER_HOUR_PER_RUNWAY);
          slotCounts.set(s, (slotCounts.get(s) ?? 0) + 1);
          hourCounts.set(h, (hourCounts.get(h) ?? 0) + 1);
        }
      }
    }
  }

  const desiredSlot = toSlotIndex(desiredHour);
  const desiredHr = Math.floor(desiredSlot / MOVEMENTS_PER_HOUR_PER_RUNWAY);
  const usedInSlot = slotCounts.get(desiredSlot) ?? 0;
  const usedInHour = hourCounts.get(desiredHr) ?? 0;

  let nextSuggestedHour = desiredHour;
  for (let step = 0; step < SLOTS_PER_DAY; step++) {
    const candidateSlot = (desiredSlot + step) % SLOTS_PER_DAY;
    const candidateHr = Math.floor(candidateSlot / MOVEMENTS_PER_HOUR_PER_RUNWAY);
    if ((slotCounts.get(candidateSlot) ?? 0) < runways && (hourCounts.get(candidateHr) ?? 0) < hourlyCapacity) {
      nextSuggestedHour = Math.round(((candidateSlot * RUNWAY_SLOT_DURATION_HOURS) % 24) * 100) / 100;
      break;
    }
  }

  return {
    iata,
    runways,
    hourlyCapacity,
    usedInHour,
    usedInSlot,
    isFull: usedInSlot >= runways || usedInHour >= hourlyCapacity,
    nextSuggestedHour,
  };
}

/** Check if hour `h` lies in [start, end], supporting overnight wrap past 24:00. */
function progressInWindow(h: number, start: number, end: number): number | null {
  const dur = end - start;
  if (dur <= 0) return null;
  for (const candidate of [h, h + 24]) {
    if (candidate >= start && candidate < end) {
      return (candidate - start) / dur;
    }
  }
  return null;
}

/**
 * Evaluate exact real-time status & progress of an aircraft's scheduled trips at `currentHour` (0..24).
 */
export function evaluateAircraftLiveState(
  tripsForAircraft: ScheduledRoundTrip[],
  currentHour: number,
  yesterdayTripsForAircraft: ScheduledRoundTrip[] = [],
  fallbackTrip?: ScheduledRoundTrip
): LivePlaneTelemetry | null {
  // 1. Check yesterday's overnight carry-over legs that cross past 24:00 into today [0..arriveHour-24)
  for (const trip of yesterdayTripsForAircraft) {
    const legs = trip.legs?.length ? trip.legs : [trip.outbound, trip.returnLeg];
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      if (leg.arriveHour > 24) {
        const shiftedStart = leg.departHour - 24;
        const shiftedEnd = leg.arriveHour - 24;
        if (currentHour >= Math.max(0, shiftedStart) && currentHour < shiftedEnd) {
          const totalDur = Math.max(0.01, shiftedEnd - shiftedStart);
          const legProgress = Math.max(0, Math.min(1, (currentHour - shiftedStart) / totalDur));
          return {
            trip,
            phase: leg.direction === 'return' ? 'return' : 'outbound',
            legProgress,
            activeFlightNumber: leg.flightNumber,
            fromIata: leg.fromIata,
            toIata: leg.toIata,
            departFormatted: formatHourHHMM(leg.departHour).time,
            arriveFormatted: formatHourHHMM(leg.arriveHour).time,
            isAirborne: true,
            activeRunway: leg.runwayNumber,
            atcDelayMinutes: leg.atcDelayMinutes,
          };
        }
      }

      if (i < legs.length - 1) {
        const nextLeg = legs[i + 1];
        if (nextLeg.departHour > 24) {
          const turnStart = leg.arriveHour - 24;
          const turnEnd = nextLeg.departHour - 24;
          if (currentHour >= Math.max(0, turnStart) && currentHour < turnEnd) {
            const turnDur = Math.max(0.01, turnEnd - turnStart);
            return {
              trip,
              phase: 'turnaround_dest',
              legProgress: Math.max(0, Math.min(1, (currentHour - turnStart) / turnDur)),
              activeFlightNumber: nextLeg.flightNumber,
              fromIata: nextLeg.fromIata,
              toIata: nextLeg.toIata,
              departFormatted: formatHourHHMM(nextLeg.departHour).time,
              arriveFormatted: formatHourHHMM(nextLeg.arriveHour).time,
              isAirborne: false,
              activeRunway: nextLeg.runwayNumber,
              atcDelayMinutes: nextLeg.atcDelayMinutes,
            };
          }
        }
      }
    }
  }

  const activeList = tripsForAircraft.length > 0 ? tripsForAircraft : [];

  for (const trip of activeList) {
    const legs = trip.legs?.length ? trip.legs : [trip.outbound, trip.returnLeg];
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const airP = progressInWindow(currentHour, leg.departHour, leg.arriveHour);
      if (airP !== null) {
        return {
          trip,
          phase: leg.direction === 'return' ? 'return' : 'outbound',
          legProgress: airP,
          activeFlightNumber: leg.flightNumber,
          fromIata: leg.fromIata,
          toIata: leg.toIata,
          departFormatted: formatHourHHMM(leg.departHour).time,
          arriveFormatted: formatHourHHMM(leg.arriveHour).time,
          isAirborne: true,
          activeRunway: leg.runwayNumber,
          atcDelayMinutes: leg.atcDelayMinutes,
        };
      }

      if (i < legs.length - 1) {
        const nextLeg = legs[i + 1];
        const turnP = progressInWindow(currentHour, leg.arriveHour, nextLeg.departHour);
        if (turnP !== null) {
          return {
            trip,
            phase: 'turnaround_dest',
            legProgress: turnP,
            activeFlightNumber: nextLeg.flightNumber,
            fromIata: nextLeg.fromIata,
            toIata: nextLeg.toIata,
            departFormatted: formatHourHHMM(nextLeg.departHour).time,
            arriveFormatted: formatHourHHMM(nextLeg.arriveHour).time,
            isAirborne: false,
            activeRunway: nextLeg.runwayNumber,
            atcDelayMinutes: nextLeg.atcDelayMinutes,
          };
        }
      }
    }
  }

  // Parked / awaiting next departure at Origin hub
  const parkPool = activeList.length > 0 ? activeList : (fallbackTrip ? [fallbackTrip] : []);
  if (parkPool.length === 0) return null;
  const sorted = [...parkPool].sort((a, b) => a.outbound.departHour - b.outbound.departHour);
  const nextTrip = sorted.find((t) => t.outbound.departHour > currentHour) ?? sorted[0];
  return {
    trip: nextTrip,
    phase: 'turnaround_origin',
    legProgress: 0,
    activeFlightNumber: nextTrip.outbound.flightNumber,
    fromIata: nextTrip.outbound.fromIata,
    toIata: nextTrip.outbound.toIata,
    departFormatted: formatHourHHMM(nextTrip.outbound.departHour).time,
    arriveFormatted: formatHourHHMM(nextTrip.outbound.arriveHour).time,
    isAirborne: false,
    activeRunway: nextTrip.outbound.runwayNumber,
    atcDelayMinutes: nextTrip.outbound.atcDelayMinutes,
  };
}

// ---------------------------------------------------------------------------
// 24-Hour Gantt Chart & Conflict Validation Engine
// ---------------------------------------------------------------------------

export type ScheduleConflictSeverity = 'error' | 'warning' | 'info';

export type ScheduleConflictType =
  | 'aircraft_overlap'
  | 'turnaround_short'
  | 'overnight_wrap_conflict'
  | 'overrun_24h'
  | 'runway_delay'
  | 'high_utilization'
  | 'aircraft_unavailable';

export interface ScheduleConflict {
  id: string;
  severity: ScheduleConflictSeverity;
  type: ScheduleConflictType;
  routeId: string;
  aircraftId: string | null;
  aircraftReg: string;
  flightNumber: string;
  relatedFlightNumber?: string;
  airportIata?: string;
  messageId: string;
  messageEn: string;
  suggestedHour?: number;
}

export interface GanttSegment {
  startHour: number; // 0..24
  endHour: number;   // 0..24
  isWrappedNextDay: boolean;
}

export interface GanttFlightBlock {
  routeId: string;
  routeFlightPrefix: string;
  leg: ScheduledFlightLeg;
  trip: ScheduledRoundTrip;
  isCustomOverride: boolean;
  hasConflict: boolean;
  conflictSeverity?: ScheduleConflictSeverity;
  segments: GanttSegment[];
}

export interface GanttAircraftRow {
  rowKey: string;
  aircraftId: string | null;
  aircraftReg: string;
  aircraftModel: string;
  aircraftStatus: string;
  baseIata: string;
  routeIds: string[];
  airborneHours: number;
  utilizationPct: number;
  minTurnaroundHours: number;
  blocks: GanttFlightBlock[];
  conflicts: ScheduleConflict[];
}

export interface AirportHourOccupancy {
  hour: number;
  departures: number;
  arrivals: number;
  totalMovements: number;
  capacity: number;
  utilizationPct: number;
  isFull: boolean;
}

export interface ScheduleValidationReport {
  conflicts: ScheduleConflict[];
  rows: GanttAircraftRow[];
  errorCount: number;
  warningCount: number;
  totalFlights: number;
  avgUtilizationPct: number;
  airportHourlyLoad: Record<string, AirportHourOccupancy[]>;
}

function build24hSegments(departHour: number, arriveHour: number): GanttSegment[] {
  const segs: GanttSegment[] = [];
  if (arriveHour <= departHour) return segs;

  const pushSlice = (rawStart: number, rawEnd: number, isWrappedNextDay: boolean) => {
    const start = Math.max(0, Math.min(24, rawStart));
    const end = Math.max(0, Math.min(24, rawEnd));
    if (end - start > 0.01) {
      segs.push({ startHour: start, endHour: end, isWrappedNextDay });
    }
  };

  if (departHour < 24) {
    pushSlice(departHour, Math.min(24, arriveHour), false);
    if (arriveHour > 24) {
      pushSlice(0, arriveHour - 24, true);
    }
  } else {
    const wrapStart = departHour % 24;
    const dur = Math.min(24, arriveHour - departHour);
    const wrapEnd = wrapStart + dur;
    pushSlice(wrapStart, Math.min(24, wrapEnd), true);
    if (wrapEnd > 24) {
      pushSlice(0, wrapEnd - 24, true);
    }
  }
  return segs;
}

function roundToQuarterHour(hourFloat: number): number {
  const normalized = ((hourFloat % 24) + 24) % 24;
  return (Math.ceil(normalized * 4) / 4) % 24;
}

/**
 * Inspect resolved daily schedules across the entire fleet & airport network
 * to produce 24-hour Gantt rows, runway hourly loads, and actionable conflict warnings.
 */
export function validateResolvedSchedules(
  routes: Route[],
  fleet: Aircraft[],
  resolvedSchedules: Map<string, RouteDailySchedule>,
  airportsByIata: Record<string, { runways?: number } | undefined>
): ScheduleValidationReport {
  const fleetMap = new Map(fleet.map(a => [a.id, a]));
  const rowMap = new Map<string, GanttAircraftRow>();
  const airportCounters = new Map<string, { deps: number[]; arrs: number[] }>();

  const ensureAirportCounter = (iata: string) => {
    let entry = airportCounters.get(iata);
    if (!entry) {
      entry = { deps: new Array(24).fill(0), arrs: new Array(24).fill(0) };
      airportCounters.set(iata, entry);
    }
    return entry;
  };

  let totalFlights = 0;

  for (const route of routes) {
    const sched = resolvedSchedules.get(route.id);
    if (!sched) continue;
    const overrides = route.flightOverrides ?? {};

    for (const trip of sched.roundTrips) {
      const ac = trip.aircraftId ? fleetMap.get(trip.aircraftId) ?? null : null;
      const rowKey = ac ? ac.id : `unassigned-${route.id}`;
      let row = rowMap.get(rowKey);
      if (!row) {
        row = {
          rowKey,
          aircraftId: ac?.id ?? null,
          aircraftReg: ac?.registration ?? trip.aircraftReg,
          aircraftModel: ac?.modelName ?? trip.aircraftModel,
          aircraftStatus: ac?.status ?? (ac ? 'active' : 'unassigned'),
          baseIata: ac?.rotation?.waypoints?.[0] ?? route.originIata,
          routeIds: [],
          airborneHours: 0,
          utilizationPct: 0,
          minTurnaroundHours: getTurnaroundHours(ac ?? undefined),
          blocks: [],
          conflicts: [],
        };
        rowMap.set(rowKey, row);
      }
      if (!row.routeIds.includes(route.id)) {
        row.routeIds.push(route.id);
      }

      const legs = trip.legs?.length ? trip.legs : [trip.outbound, trip.returnLeg];
      for (const leg of legs) {
        totalFlights += 1;
        row.airborneHours += leg.durationHours;
        row.blocks.push({
          routeId: route.id,
          routeFlightPrefix: route.flightNumber,
          leg,
          trip,
          isCustomOverride: overrides[leg.flightNumber] != null,
          hasConflict: false,
          segments: build24hSegments(leg.departHour, leg.arriveHour),
        });

        if (route.status === 'active') {
          const depHr = ((Math.floor(leg.departHour) % 24) + 24) % 24;
          const arrHr = ((Math.floor(leg.arriveHour) % 24) + 24) % 24;
          ensureAirportCounter(leg.fromIata).deps[depHr] += 1;
          ensureAirportCounter(leg.toIata).arrs[arrHr] += 1;
        }
      }
    }
  }

  const allConflicts: ScheduleConflict[] = [];
  const pushConflict = (
    row: GanttAircraftRow,
    conflict: ScheduleConflict,
    affectedBlocks: GanttFlightBlock[]
  ) => {
    row.conflicts.push(conflict);
    allConflicts.push(conflict);
    for (const blk of affectedBlocks) {
      blk.hasConflict = true;
      if (!blk.conflictSeverity || conflict.severity === 'error') {
        blk.conflictSeverity = conflict.severity;
      }
    }
  };

  for (const row of rowMap.values()) {
    row.blocks.sort((a, b) => a.leg.departHour - b.leg.departHour);
    row.airborneHours = Math.round(row.airborneHours * 100) / 100;
    row.utilizationPct = Math.min(100, Math.round((row.airborneHours / 16) * 100));

    // Check unavailable aircraft on active route
    if (row.aircraftStatus === 'maintenance' || row.aircraftStatus === 'grounded') {
      const firstBlk = row.blocks[0];
      if (firstBlk) {
        pushConflict(
          row,
          {
            id: `unavail-${row.rowKey}`,
            severity: 'warning',
            type: 'aircraft_unavailable',
            routeId: firstBlk.routeId,
            aircraftId: row.aircraftId,
            aircraftReg: row.aircraftReg,
            flightNumber: firstBlk.leg.flightNumber,
            airportIata: row.baseIata,
            messageId: `${row.aircraftReg} sedang ${row.aircraftStatus === 'maintenance' ? 'perawatan (maintenance)' : 'grounded'}, jadwal rute tertunda sementara.`,
            messageEn: `${row.aircraftReg} is currently ${row.aircraftStatus}; scheduled flights are temporarily paused.`,
          },
          row.blocks
        );
      }
    }

    // 1. Sequential overlap & tight turnaround checks
    for (let i = 1; i < row.blocks.length; i++) {
      const prev = row.blocks[i - 1];
      const curr = row.blocks[i];
      const gap = curr.leg.departHour - prev.leg.arriveHour;
      const minTurn = row.minTurnaroundHours;

      if (gap < -0.01) {
        const sug = roundToQuarterHour(prev.leg.arriveHour + minTurn);
        pushConflict(
          row,
          {
            id: `overlap-${curr.leg.legId}`,
            severity: 'error',
            type: 'aircraft_overlap',
            routeId: curr.routeId,
            aircraftId: row.aircraftId,
            aircraftReg: row.aircraftReg,
            flightNumber: curr.leg.flightNumber,
            relatedFlightNumber: prev.leg.flightNumber,
            airportIata: curr.leg.fromIata,
            suggestedHour: sug,
            messageId: `${curr.leg.flightNumber} (${formatHourHHMM(curr.leg.departHour).time}) bentrok dengan ${prev.leg.flightNumber} (tiba ${formatHourHHMM(prev.leg.arriveHour).time}) pada pesawat ${row.aircraftReg}.`,
            messageEn: `${curr.leg.flightNumber} (${formatHourHHMM(curr.leg.departHour).time}) overlaps ${prev.leg.flightNumber} (arrives ${formatHourHHMM(prev.leg.arriveHour).time}) on ${row.aircraftReg}.`,
          },
          [prev, curr]
        );
      } else if (gap < minTurn - 0.02) {
        const sug = roundToQuarterHour(prev.leg.arriveHour + minTurn);
        const gapMins = Math.max(0, Math.round(gap * 60));
        const minMins = Math.round(minTurn * 60);
        pushConflict(
          row,
          {
            id: `turn-${curr.leg.legId}`,
            severity: gap < 0.25 ? 'error' : 'warning',
            type: 'turnaround_short',
            routeId: curr.routeId,
            aircraftId: row.aircraftId,
            aircraftReg: row.aircraftReg,
            flightNumber: curr.leg.flightNumber,
            relatedFlightNumber: prev.leg.flightNumber,
            airportIata: curr.leg.fromIata,
            suggestedHour: sug,
            messageId: `Jeda turnaround ${row.aircraftReg} sebelum ${curr.leg.flightNumber} hanya ${gapMins}m (minimal ${minMins}m di ${curr.leg.fromIata}).`,
            messageEn: `Turnaround for ${row.aircraftReg} before ${curr.leg.flightNumber} is only ${gapMins}m (min ${minMins}m at ${curr.leg.fromIata}).`,
          },
          [curr]
        );
      }
    }

    // 2. Overnight wrap conflicts (flights crossing >=24:00 colliding with next day's early departures)
    const wrappedBlocks = row.blocks.filter(b => b.leg.arriveHour > 24.01);
    const earlyBlocks = row.blocks.filter(b => b.leg.departHour < 24);
    for (const late of wrappedBlocks) {
      const wrapStart = Math.max(0, late.leg.departHour - 24);
      const wrapEnd = late.leg.arriveHour - 24;
      for (const early of earlyBlocks) {
        if (early.leg.legId === late.leg.legId) continue;
        const collides = wrapStart < early.leg.arriveHour - 0.01 && wrapEnd > early.leg.departHour + 0.01;
        if (collides) {
          const sug = roundToQuarterHour(wrapEnd + row.minTurnaroundHours);
          pushConflict(
            row,
            {
              id: `wrap-${late.leg.legId}-${early.leg.legId}`,
              severity: 'error',
              type: 'overnight_wrap_conflict',
              routeId: late.routeId,
              aircraftId: row.aircraftId,
              aircraftReg: row.aircraftReg,
              flightNumber: late.leg.flightNumber,
              relatedFlightNumber: early.leg.flightNumber,
              airportIata: early.leg.fromIata,
              suggestedHour: sug,
              messageId: `${late.leg.flightNumber} melewati tengah malam (tiba ${formatHourHHMM(late.leg.arriveHour).time}+1) dan menabrak jadwal ${early.leg.flightNumber} (${formatHourHHMM(early.leg.departHour).time}) hari berikutnya.`,
              messageEn: `${late.leg.flightNumber} wraps overnight (arrives ${formatHourHHMM(late.leg.arriveHour).time}+1) and collides with ${early.leg.flightNumber} (${formatHourHHMM(early.leg.departHour).time}) next day.`,
            },
            [late, early]
          );
          break;
        }
      }
    }

    // 3. 24-hour cycle overrun check
    if (row.blocks.length >= 2) {
      const firstDep = row.blocks[0].leg.departHour;
      const lastArr = row.blocks[row.blocks.length - 1].leg.arriveHour;
      if (lastArr - firstDep > 24.05) {
        const lastBlk = row.blocks[row.blocks.length - 1];
        pushConflict(
          row,
          {
            id: `overrun-${row.rowKey}`,
            severity: 'error',
            type: 'overrun_24h',
            routeId: lastBlk.routeId,
            aircraftId: row.aircraftId,
            aircraftReg: row.aircraftReg,
            flightNumber: lastBlk.leg.flightNumber,
            messageId: `Total siklus harian ${row.aircraftReg} mencapai ${(lastArr - firstDep).toFixed(1)} jam (>24 jam), berpotensi menggeser jadwal hari berikutnya.`,
            messageEn: `Daily duty span on ${row.aircraftReg} reaches ${(lastArr - firstDep).toFixed(1)}h (>24h), drifting into the next day.`,
          },
          [lastBlk]
        );
      }
    }

    // 4. High utilization (>18h airborne/day)
    if (row.airborneHours > 18) {
      const lastBlk = row.blocks[row.blocks.length - 1];
      pushConflict(
        row,
        {
          id: `util-${row.rowKey}`,
          severity: 'warning',
          type: 'high_utilization',
          routeId: lastBlk.routeId,
          aircraftId: row.aircraftId,
          aircraftReg: row.aircraftReg,
          flightNumber: lastBlk.leg.flightNumber,
          messageId: `${row.aircraftReg} terbang ${row.airborneHours} jam/hari (sangat padat, risiko delay berantai & cepat aus).`,
          messageEn: `${row.aircraftReg} flies ${row.airborneHours}h/day (ultra-high utilization, increases cascading delay risk).`,
        },
        []
      );
    }

    // 5. Runway congestion / ATC delay alerts with free slot suggestion
    for (const blk of row.blocks) {
      if (blk.leg.atcDelayMinutes && blk.leg.atcDelayMinutes > 0) {
        const slotSummary = getAirportRunwaySlotSummary(
          blk.leg.fromIata,
          blk.leg.departHour,
          routes,
          fleet,
          airportsByIata,
          blk.routeId
        );
        pushConflict(
          row,
          {
            id: `rwy-${blk.leg.legId}`,
            severity: 'warning',
            type: 'runway_delay',
            routeId: blk.routeId,
            aircraftId: row.aircraftId,
            aircraftReg: row.aircraftReg,
            flightNumber: blk.leg.flightNumber,
            airportIata: blk.leg.fromIata,
            suggestedHour: slotSummary.nextSuggestedHour,
            messageId: `${blk.leg.flightNumber} kena antrean runway di ${blk.leg.fromIata} (+${blk.leg.atcDelayMinutes}m ATC, RWY ${blk.leg.runwayNumber ?? 1}). Slot lebih lega sekitar ${formatHourHHMM(slotSummary.nextSuggestedHour).time}.`,
            messageEn: `${blk.leg.flightNumber} hit runway queue at ${blk.leg.fromIata} (+${blk.leg.atcDelayMinutes}m ATC, RWY ${blk.leg.runwayNumber ?? 1}). Clearer slot near ${formatHourHHMM(slotSummary.nextSuggestedHour).time}.`,
          },
          [blk]
        );
      }
    }
  }

  const airportHourlyLoad: Record<string, AirportHourOccupancy[]> = {};
  for (const [iata, counts] of airportCounters.entries()) {
    const runways = Math.max(1, airportsByIata[iata]?.runways ?? 1);
    const capacity = runways * MOVEMENTS_PER_HOUR_PER_RUNWAY;
    airportHourlyLoad[iata] = Array.from({ length: 24 }, (_, hour) => {
      const departures = counts.deps[hour];
      const arrivals = counts.arrs[hour];
      const totalMovements = departures + arrivals;
      return {
        hour,
        departures,
        arrivals,
        totalMovements,
        capacity,
        utilizationPct: Math.min(100, Math.round((totalMovements / capacity) * 100)),
        isFull: totalMovements >= capacity,
      };
    });
  }

  const rows = Array.from(rowMap.values()).sort((a, b) => a.aircraftReg.localeCompare(b.aircraftReg));
  const errorCount = allConflicts.filter(c => c.severity === 'error').length;
  const warningCount = allConflicts.filter(c => c.severity === 'warning').length;
  const avgUtilizationPct = rows.length > 0
    ? Math.round(rows.reduce((s, r) => s + r.utilizationPct, 0) / rows.length)
    : 0;

  return {
    conflicts: allConflicts,
    rows,
    errorCount,
    warningCount,
    totalFlights,
    avgUtilizationPct,
    airportHourlyLoad,
  };
}

/**
 * Convenience wrapper that resolves daily schedules for the fleet and validates
 * aircraft overlaps, tight turnarounds, and runway capacities in one call.
 */
export function validateFleetSchedule(
  routes: Route[],
  fleet: Aircraft[],
  airportsByIata: Record<string, { runways?: number; lat?: number; lng?: number } | undefined>,
  dayOfWeek = 0
): ScheduleValidationReport {
  const resolved = resolveRunwaySchedules(routes, fleet, airportsByIata as Record<string, any>, dayOfWeek, false);
  return validateResolvedSchedules(routes, fleet, resolved, airportsByIata);
}
