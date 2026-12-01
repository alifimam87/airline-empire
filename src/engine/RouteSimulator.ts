// src/engine/RouteSimulator.ts
import type {
  Aircraft,
  Airline,
  Airport,
  Competitor,
  MarketDemand,
  PlayerHub,
  Route,
  TicketPrices,
} from '../types';
import { calculateDistance } from '../lib/utils';
import { AIRPORTS_BY_IATA } from '../data/airports';
import { getRouteLegs } from './FlightSchedule';
import { marketSimulator } from './MarketSimulator';
import { financialEngine } from './FinancialEngine';

export interface PerAircraftRouteResult {
  aircraftId: string;
  flightsFlown: number;
  flightHours: number;
  revenue: number;
  fuelCost: number;
}

export interface RouteDayResult {
  flightsFlown: number;
  delayedFlights: number;
  cancelledFlights: number;
  passengers: number;
  connectingPassengers: number;
  cargoTonnes: number;
  passengerRevenue: number;
  cargoRevenue: number;
  ancillaryRevenue: number;
  totalRevenue: number;
  fuelCost: number;
  airportFees: number;
  opsCost: number;
  totalExpenses: number;
  profit: number;
  flightHours: number;
  co2Tonnes: number;
  loadFactor: number;
  economyLF: number;
  businessLF: number;
  firstLF: number;
  dailyDemand: number;
  perAircraft: PerAircraftRouteResult[];
}

export interface RouteProjection {
  distanceKm: number;
  flightDurationHours: number;
  estimatedLoadFactor: number;
  estimatedMonthlyRevenue: number;
  estimatedMonthlyExpenses: number;
  estimatedMonthlyProfit: number;
  breakEvenLoadFactor: number;
  dailyDemand: number;
  competitionCount: number;
  recommendedEconomyPrice: number;
  totalSeatsOffered: number;
  viabilityError?: string;
}

export class RouteSimulator {
  calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    return calculateDistance(lat1, lng1, lat2, lng2);
  }

  calculateFlightDuration(distanceKm: number, cruiseSpeedKmh = 840): number {
    return Math.round(((distanceKm / Math.max(300, cruiseSpeedKmh)) + 0.45) * 100) / 100;
  }

  isAircraftViableForRoute(
    aircraft: Pick<Aircraft, 'range' | 'status' | 'condition'>,
    distanceKm: number
  ): { viable: boolean; reason?: string } {
    if (aircraft.status === 'maintenance') return { viable: false, reason: 'Aircraft is in maintenance' };
    if (aircraft.status === 'grounded' || aircraft.condition <= 0.05) {
      return { viable: false, reason: 'Aircraft is grounded due to poor condition' };
    }
    if (aircraft.range < distanceKm) {
      return {
        viable: false,
        reason: `Route (${Math.round(distanceKm)} km) exceeds aircraft range (${aircraft.range} km)`,
      };
    }
    return { viable: true };
  }

  /**
   * Simulate 1 day of operations on an active route across ALL assigned aircraft.
   * Market demand is shared realistically across the combined seat capacity of the assigned fleet.
   */
  simulateRouteDay(
    route: Route,
    aircraftInput: Aircraft | Aircraft[] | undefined,
    origin: Airport | undefined,
    dest: Airport | undefined,
    airline: Airline | null,
    competitors: Competitor[],
    hubs: PlayerHub[],
    allRoutes: Route[],
    fuelPrice: number,
    economyIndex: number,
    gameDate: Date,
    demandMultiplier = 1.0,
    fuelMultiplier = 1.0
  ): RouteDayResult {
    const empty: RouteDayResult = {
      flightsFlown: 0, delayedFlights: 0, cancelledFlights: 0,
      passengers: 0, connectingPassengers: 0, cargoTonnes: 0,
      passengerRevenue: 0, cargoRevenue: 0, ancillaryRevenue: 0,
      totalRevenue: 0, fuelCost: 0, airportFees: 0, opsCost: 0,
      totalExpenses: 0, profit: 0, flightHours: 0, co2Tonnes: 0,
      loadFactor: route.loadFactor, economyLF: route.economyLoadFactor,
      businessLF: route.businessLoadFactor, firstLF: route.firstLoadFactor,
      dailyDemand: route.dailyDemand,
      perAircraft: [],
    };

    const rawList = Array.isArray(aircraftInput)
      ? aircraftInput
      : aircraftInput
        ? [aircraftInput]
        : [];
    const viableAircraft = rawList.filter(
      ac => this.isAircraftViableForRoute(ac, route.distanceKm).viable
    );

    if (viableAircraft.length === 0 || !origin || !dest || route.status !== 'active') return empty;

    // Combined fleet seats for market demand vs supply calculation
    const combinedCapacity = viableAircraft.reduce(
      (acc, ac) => ({
        economySeats: acc.economySeats + ac.economySeats,
        businessSeats: acc.businessSeats + ac.businessSeats,
        firstSeats: acc.firstSeats + ac.firstSeats,
        totalSeats: acc.totalSeats + ac.totalSeats,
      }),
      { economySeats: 0, businessSeats: 0, firstSeats: 0, totalSeats: 0 }
    );

    // Effective frequency across the route scales with aircraft count
    const effectiveFrequency = route.frequencyPerWeek * viableAircraft.length;

    const demand: MarketDemand = marketSimulator.calculateDemand(
      origin,
      dest,
      route.distanceKm,
      gameDate,
      economyIndex,
      airline,
      competitors,
      hubs,
      allRoutes,
      effectiveFrequency
    );

    // Calculate load factors comparing total route demand against combined seat supply
    const lfResult = marketSimulator.calculateRouteLoadFactors(
      {
        originIata: route.originIata,
        destIata: route.destIata,
        distanceKm: route.distanceKm,
        frequencyPerWeek: route.frequencyPerWeek,
        prices: route.prices,
      },
      combinedCapacity,
      demand,
      airline,
      competitors,
      demandMultiplier
    );

    const isOriginHub = hubs.some(h => h.iata === origin.iata);
    const isDestHub = hubs.some(h => h.iata === dest.iata);
    const originHub = hubs.find(h => h.iata === origin.iata);
    const groundLevel = originHub?.groundHandlingLevel ?? 2;

    let flightsFlown = 0;
    let delayedFlights = 0;
    let cancelledFlights = 0;
    let totalPax = 0;
    let totalCargo = 0;
    let paxRev = 0;
    let cargoRev = 0;
    let ancRev = 0;
    let fuelCost = 0;
    let airportFees = 0;
    let opsCost = 0;
    let totalFlightHours = 0;
    let totalCo2 = 0;
    const perAircraft: PerAircraftRouteResult[] = [];

    const routeLegs = getRouteLegs(route);
    const refRouteDist = Math.max(200, route.distanceKm);

    for (const aircraft of viableAircraft) {
      const acLegs =
        aircraft.rotation?.waypoints && aircraft.rotation.waypoints.length >= 2
          ? getRouteLegs({
              originIata: aircraft.rotation.waypoints[0],
              destIata: aircraft.rotation.waypoints[1],
              waypoints: aircraft.rotation.waypoints,
              isOneWay: aircraft.rotation.waypoints[0] !== aircraft.rotation.waypoints[aircraft.rotation.waypoints.length - 1],
            })
          : routeLegs;
      const legsPerCycle = Math.max(1, acLegs.length);
      const expectedCycles = route.frequencyPerWeek / 7;
      const wholeCycles = Math.floor(expectedCycles);
      const extraCycle = Math.random() < (expectedCycles - wholeCycles) ? 1 : 0;
      const numCycles = wholeCycles + extraCycle;
      if (numCycles === 0) continue;

      const conditionPenalty = aircraft.condition < 0.7 ? (0.7 - aircraft.condition) * 0.45 : 0;
      const delayProb = 0.05 + conditionPenalty + (origin.size === 'mega' ? 0.03 : 0);
      const isCargoOnly = aircraft.category === 'cargo';

      const acEconPax = Math.round(aircraft.economySeats * lfResult.economyLF);
      const acBizPax = Math.round(aircraft.businessSeats * lfResult.businessLF);
      const acFirstPax = Math.round(aircraft.firstSeats * lfResult.firstLF);

      let acFlights = 0;
      let acHours = 0;
      let acRev = 0;
      let acFuel = 0;

      for (let c = 0; c < numCycles; c++) {
        for (let lIdx = 0; lIdx < legsPerCycle; lIdx++) {
          const spec = acLegs[lIdx];
          const legOrig = AIRPORTS_BY_IATA[spec.fromIata] ?? origin;
          const legDest = AIRPORTS_BY_IATA[spec.toIata] ?? dest;
          const legDistKm = (legOrig && legDest)
            ? Math.max(120, Math.round(this.calculateDistance(legOrig.lat, legOrig.lng, legDest.lat, legDest.lng)))
            : refRouteDist;
          const durationHours = this.calculateFlightDuration(legDistKm, aircraft.cruiseSpeed);
          const legFareFactor = Math.max(0.45, Math.min(1.85, legDistKm / refRouteDist));

          const roll = Math.random();
          if (roll < conditionPenalty * 0.35) {
            cancelledFlights++;
            opsCost += 1800;
            continue;
          }
          if (roll < delayProb) {
            delayedFlights++;
            opsCost += 650;
          }

          flightsFlown++;
          acFlights++;
          acHours += durationHours;
          const flightPax = isCargoOnly ? 0 : acEconPax + acBizPax + acFirstPax;
          totalPax += flightPax;

          let fTotalRev = 0;
          if (!isCargoOnly) {
            const fPaxRev = (
              acEconPax * route.prices.economy +
              acBizPax * route.prices.business +
              acFirstPax * route.prices.first
            ) * legFareFactor;
            const fAncRev = flightPax * (14 + (airline?.staff.serviceQualityLevel ?? 2) * 3);
            paxRev += fPaxRev;
            ancRev += fAncRev;
            fTotalRev += fPaxRev + fAncRev;
          }

          const cargoFill = isCargoOnly ? 0.72 + Math.random() * 0.2 : 0.45;
          const flightCargo = aircraft.cargoCapacity * cargoFill;
          totalCargo += flightCargo;
          const fCargoRev = flightCargo * legDistKm * 0.42;
          cargoRev += fCargoRev;
          fTotalRev += fCargoRev;
          acRev += fTotalRev;

          const fFuel = financialEngine.calculateFuelCost(
            aircraft,
            durationHours,
            fuelPrice,
            fuelMultiplier
          );
          const legOriginHub = hubs.find(h => h.iata === legOrig.iata);
          const fAirport = financialEngine.calculateAirportFees(
            legOrig,
            legDest,
            aircraft,
            flightPax,
            !!legOriginHub,
            hubs.some(h => h.iata === legDest.iata),
            legOriginHub?.groundHandlingLevel ?? groundLevel
          );
          const fOps = financialEngine.calculateFlightOpsCost(
            aircraft,
            legDistKm,
            durationHours
          );

          fuelCost += fFuel;
          acFuel += fFuel;
          airportFees += fAirport;
          opsCost += fOps;
        }
      }

      totalFlightHours += acHours;
      const kgFuel = aircraft.fuelBurn * acHours * 1.1;
      totalCo2 += (kgFuel * 3.16) / 1000;

      perAircraft.push({
        aircraftId: aircraft.id,
        flightsFlown: acFlights,
        flightHours: acHours,
        revenue: Math.round(acRev),
        fuelCost: Math.round(acFuel),
      });
    }

    const totalRevenue = Math.round(paxRev + cargoRev + ancRev);
    const totalExpenses = Math.round(fuelCost + airportFees + opsCost);

    return {
      flightsFlown,
      delayedFlights,
      cancelledFlights,
      passengers: totalPax,
      connectingPassengers: lfResult.connectingPaxPerDay,
      cargoTonnes: Math.round(totalCargo * 10) / 10,
      passengerRevenue: Math.round(paxRev),
      cargoRevenue: Math.round(cargoRev),
      ancillaryRevenue: Math.round(ancRev),
      totalRevenue,
      fuelCost: Math.round(fuelCost),
      airportFees: Math.round(airportFees),
      opsCost: Math.round(opsCost),
      totalExpenses,
      profit: totalRevenue - totalExpenses,
      flightHours: totalFlightHours,
      co2Tonnes: totalCo2,
      loadFactor: lfResult.totalLoadFactor,
      economyLF: lfResult.economyLF,
      businessLF: lfResult.businessLF,
      firstLF: lfResult.firstLF,
      dailyDemand: demand.dailyPotentialPax,
      perAircraft,
    };
  }

  /**
   * 30-day projection for Route Opening Wizard and Route Pricing analysis (supports 1 or multiple aircraft).
   */
  projectRouteMonthly(
    origin: Airport,
    dest: Airport,
    aircraftInput: Aircraft | Aircraft[],
    frequencyPerWeek: number,
    prices: TicketPrices,
    fuelPrice: number,
    economyIndex: number,
    airline: Airline | null,
    competitors: Competitor[],
    hubs: PlayerHub[],
    routes: Route[],
    gameDate: Date,
    waypoints?: string[],
    isOneWay = false
  ): RouteProjection {
    const aircraftList = Array.isArray(aircraftInput) ? aircraftInput : [aircraftInput];
    const distanceKm = Math.round(this.calculateDistance(origin.lat, origin.lng, dest.lat, dest.lng));
    const legs = getRouteLegs({ originIata: origin.iata, destIata: dest.iata, waypoints, isOneWay });
    const legDists = legs.map(l => {
      const a = AIRPORTS_BY_IATA[l.fromIata];
      const b = AIRPORTS_BY_IATA[l.toIata];
      return a && b ? Math.round(this.calculateDistance(a.lat, a.lng, b.lat, b.lng)) : distanceKm;
    });
    const maxLegDist = Math.max(distanceKm, ...legDists);
    const avgLegDist = legDists.length > 0
      ? Math.round(legDists.reduce((s, d) => s + d, 0) / legDists.length)
      : distanceKm;
    const avgCruise = aircraftList.length > 0
      ? aircraftList.reduce((s, a) => s + a.cruiseSpeed, 0) / aircraftList.length
      : 840;
    const flightDurationHours = this.calculateFlightDuration(avgLegDist, avgCruise);

    const outOfRange = aircraftList.find(ac => !this.isAircraftViableForRoute(ac, maxLegDist).viable);
    const viabilityError = outOfRange
      ? this.isAircraftViableForRoute(outOfRange, maxLegDist).reason
      : undefined;

    const combinedCapacity = aircraftList.reduce(
      (acc, ac) => ({
        economySeats: acc.economySeats + ac.economySeats,
        businessSeats: acc.businessSeats + ac.businessSeats,
        firstSeats: acc.firstSeats + ac.firstSeats,
        totalSeats: acc.totalSeats + ac.totalSeats,
      }),
      { economySeats: 0, businessSeats: 0, firstSeats: 0, totalSeats: 0 }
    );

    const demand = marketSimulator.calculateDemand(
      origin, dest, avgLegDist, gameDate, economyIndex, airline, competitors, hubs, routes,
      frequencyPerWeek * Math.max(1, aircraftList.length)
    );
    const lfResult = marketSimulator.calculateRouteLoadFactors(
      { originIata: origin.iata, destIata: dest.iata, distanceKm: avgLegDist, frequencyPerWeek, prices },
      combinedCapacity,
      demand,
      airline,
      competitors
    );

    const legsPerCycle = Math.max(1, legs.length);
    const monthlyCyclesPerAc = (frequencyPerWeek / 7) * 30;
    const monthlyFlightsPerAc = monthlyCyclesPerAc * legsPerCycle;
    let estimatedMonthlyRevenue = 0;
    let estimatedMonthlyExpenses = 0;
    let maxPotentialRev = 0;

    for (const aircraft of aircraftList) {
      const isCargo = aircraft.category === 'cargo';
      const dur = this.calculateFlightDuration(avgLegDist, aircraft.cruiseSpeed);
      const econP = Math.round(aircraft.economySeats * lfResult.economyLF);
      const bizP = Math.round(aircraft.businessSeats * lfResult.businessLF);
      const firstP = Math.round(aircraft.firstSeats * lfResult.firstLF);
      const avgPax = econP + bizP + firstP;

      const revPerFlight = isCargo
        ? aircraft.cargoCapacity * 0.78 * avgLegDist * 0.42
        : (
            econP * prices.economy +
            bizP * prices.business +
            firstP * prices.first +
            avgPax * 18 +
            aircraft.cargoCapacity * 0.45 * avgLegDist * 0.42
          );

      const fuelPerFlight = financialEngine.calculateFuelCost(aircraft, dur, fuelPrice);
      const feesPerFlight = financialEngine.calculateAirportFees(
        origin, dest, aircraft, avgPax,
        hubs.some(h => h.iata === origin.iata),
        hubs.some(h => h.iata === dest.iata)
      );
      const opsPerFlight = financialEngine.calculateFlightOpsCost(aircraft, avgLegDist, dur);

      estimatedMonthlyRevenue += revPerFlight * monthlyFlightsPerAc;
      estimatedMonthlyExpenses += (fuelPerFlight + feesPerFlight + opsPerFlight) * monthlyFlightsPerAc;

      const fullAcRev = isCargo
        ? revPerFlight / 0.78
        : aircraft.economySeats * prices.economy + aircraft.businessSeats * prices.business + aircraft.firstSeats * prices.first;
      maxPotentialRev += fullAcRev * monthlyFlightsPerAc;
    }

    const breakEvenLoadFactor = maxPotentialRev > 0
      ? Math.min(0.99, estimatedMonthlyExpenses / maxPotentialRev)
      : 0.70;

    return {
      distanceKm: avgLegDist,
      flightDurationHours,
      estimatedLoadFactor: lfResult.totalLoadFactor,
      estimatedMonthlyRevenue: Math.round(estimatedMonthlyRevenue),
      estimatedMonthlyExpenses: Math.round(estimatedMonthlyExpenses),
      estimatedMonthlyProfit: Math.round(estimatedMonthlyRevenue - estimatedMonthlyExpenses),
      breakEvenLoadFactor,
      dailyDemand: demand.dailyPotentialPax,
      competitionCount: demand.competitionIndex,
      recommendedEconomyPrice: demand.referencePrice,
      totalSeatsOffered: combinedCapacity.totalSeats,
      viabilityError,
    };
  }
}

export const routeSimulator = new RouteSimulator();
