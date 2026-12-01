// src/engine/FlightSchedule.ts
import type { Aircraft, Route } from '../types';

export interface ScheduledFlightLeg {
  legId: string;
  flightNumber: string;
  direction: 'outbound' | 'return';
  fromIata: string;
  toIata: string;
  departHour: number;  // 0..24+ (fractional hours)
  arriveHour: number;  // 0..24+
  durationHours: number;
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
  forcePreview = false
): RouteDailySchedule {
  const freq = Math.max(1, Math.min(28, Math.round(route.frequencyPerWeek)));
  const operatingDaysIndices = getOperatingDays(freq);
  const rawTripsPerAc = getRoundTripsOnDay(freq, dayOfWeek);
  const tripsPerAc = forcePreview && rawTripsPerAc === 0 ? 1 : rawTripsPerAc;

  const baseDeparture = Math.max(0, Math.min(23, route.departureHour ?? 7));
  const units = assignedAircraftList.length > 0 ? assignedAircraftList : [null];
  const roundTrips: ScheduledRoundTrip[] = [];

  units.forEach((ac, acIdx) => {
    const duration = ac
      ? Math.round(((route.distanceKm / Math.max(300, ac.cruiseSpeed)) + 0.45) * 100) / 100
      : Math.max(0.75, route.flightDurationHours);
    const turnaround = getTurnaroundHours(ac ?? undefined);
    const cycleHours = duration * 2 + turnaround * 2;
    const minWaveSpacing = Math.max(cycleHours, tripsPerAc > 1 ? 18 / tripsPerAc : cycleHours);
    const staggerHours = units.length > 1 ? (acIdx * Math.min(3, minWaveSpacing / units.length)) : 0;

    for (let w = 0; w < tripsPerAc; w++) {
      const waveOffset = w * minWaveSpacing + staggerHours;
      const outDepart = (baseDeparture + waveOffset) % 24;
      const outArrive = outDepart + duration;
      const retDepart = outArrive + turnaround;
      const retArrive = retDepart + duration;

      const suffix = units.length > 1 ? `-${acIdx + 1}` : '';
      const waveTag = tripsPerAc > 1 ? `${w + 1}` : '';

      roundTrips.push({
        tripIndex: roundTrips.length + 1,
        waveNumber: w + 1,
        aircraftId: ac?.id ?? null,
        aircraftReg: ac?.registration ?? 'Unassigned',
        aircraftModel: ac?.modelName ?? 'Pending Aircraft',
        aircraftSeats: ac?.totalSeats ?? 0,
        aircraftCondition: ac?.condition ?? 1,
        aircraftTotalRev: ac?.totalRevenueGenerated ?? 0,
        turnaroundHours: turnaround,
        outbound: {
          legId: `${route.id}-out-${acIdx}-${w}`,
          flightNumber: `${route.flightNumber}${waveTag}${suffix}A`,
          direction: 'outbound',
          fromIata: route.originIata,
          toIata: route.destIata,
          departHour: outDepart,
          arriveHour: outArrive,
          durationHours: duration,
        },
        returnLeg: {
          legId: `${route.id}-ret-${acIdx}-${w}`,
          flightNumber: `${route.flightNumber}${waveTag}${suffix}B`,
          direction: 'return',
          fromIata: route.destIata,
          toIata: route.originIata,
          departHour: retDepart,
          arriveHour: retArrive,
          durationHours: duration,
        },
      });
    }
  });

  roundTrips.sort((a, b) => a.outbound.departHour - b.outbound.departHour);

  return {
    frequencyPerWeek: freq,
    roundTripsPerDayAvg: Math.round(((freq * Math.max(1, units.length)) / 7) * 10) / 10,
    operatingDaysIndices,
    tripsToday: roundTrips.length,
    totalLegsToday: roundTrips.length * 2,
    roundTrips,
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
  currentHour: number
): LivePlaneTelemetry | null {
  if (tripsForAircraft.length === 0) return null;

  for (const trip of tripsForAircraft) {
    // 1. Outbound leg (Origin -> Dest)
    const outP = progressInWindow(currentHour, trip.outbound.departHour, trip.outbound.arriveHour);
    if (outP !== null) {
      return {
        trip,
        phase: 'outbound',
        legProgress: outP,
        activeFlightNumber: trip.outbound.flightNumber,
        fromIata: trip.outbound.fromIata,
        toIata: trip.outbound.toIata,
        departFormatted: formatHourHHMM(trip.outbound.departHour).time,
        arriveFormatted: formatHourHHMM(trip.outbound.arriveHour).time,
        isAirborne: true,
      };
    }

    // 2. Ground turnaround at Destination before Return
    const turnP = progressInWindow(currentHour, trip.outbound.arriveHour, trip.returnLeg.departHour);
    if (turnP !== null) {
      return {
        trip,
        phase: 'turnaround_dest',
        legProgress: turnP,
        activeFlightNumber: trip.returnLeg.flightNumber,
        fromIata: trip.returnLeg.fromIata,
        toIata: trip.returnLeg.toIata,
        departFormatted: formatHourHHMM(trip.returnLeg.departHour).time,
        arriveFormatted: formatHourHHMM(trip.returnLeg.arriveHour).time,
        isAirborne: false,
      };
    }

    // 3. Return leg (Dest -> Origin)
    const retP = progressInWindow(currentHour, trip.returnLeg.departHour, trip.returnLeg.arriveHour);
    if (retP !== null) {
      return {
        trip,
        phase: 'return',
        legProgress: retP,
        activeFlightNumber: trip.returnLeg.flightNumber,
        fromIata: trip.returnLeg.fromIata,
        toIata: trip.returnLeg.toIata,
        departFormatted: formatHourHHMM(trip.returnLeg.departHour).time,
        arriveFormatted: formatHourHHMM(trip.returnLeg.arriveHour).time,
        isAirborne: true,
      };
    }
  }

  // 4. Parked / awaiting next departure at Origin hub
  const sorted = [...tripsForAircraft].sort((a, b) => a.outbound.departHour - b.outbound.departHour);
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
  };
}
