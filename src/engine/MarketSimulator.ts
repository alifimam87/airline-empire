// src/engine/MarketSimulator.ts
import type {
  Airport,
  Airline,
  Aircraft,
  CabinClass,
  Competitor,
  MarketDemand,
  PlayerHub,
  Route,
  Season,
} from '../types';
import { clamp, getSeasonMultiplier } from '../lib/utils';

const PRICE_ELASTICITY = 1.45; // % demand drops as price exceeds reference

export class MarketSimulator {
  getSeason(date: Date): Season {
    const m = date.getMonth() + 1;
    if (m >= 3 && m <= 5) return 'spring';
    if (m >= 6 && m <= 8) return 'summer';
    if (m >= 9 && m <= 11) return 'autumn';
    return 'winter';
  }

  /** Realistic reference ticket price by distance & cabin class */
  calculateReferencePrice(distanceKm: number, cabinClass: CabinClass = 'economy'): number {
    // Base fare $48 + yield decaying gently with distance ($0.125 -> $0.085/km)
    const yieldPerKm = 0.085 + 0.04 * Math.exp(-distanceKm / 4000);
    const econ = Math.round(48 + distanceKm * yieldPerKm);
    if (cabinClass === 'business') return Math.round(econ * 3.1);
    if (cabinClass === 'first') return Math.round(econ * 5.8);
    return econ;
  }

  /**
   * Gravity + GDP + Seasonality + Economy + Hub Connectivity demand model.
   */
  calculateDemand(
    origin: Airport,
    dest: Airport,
    distanceKm: number,
    date: Date,
    economyIndex: number,
    airline: Airline | null,
    competitors: Competitor[],
    hubs: PlayerHub[],
    routes: Route[],
    frequencyPerWeek: number
  ): MarketDemand {
    const popA = origin.population || 2_000_000;
    const popB = dest.population || 2_000_000;

    // Gravity factor normalized around two 5M metro areas 1500 km apart
    const gravity = Math.sqrt(popA * popB) / Math.max(250, distanceKm);
    const normGravity = Math.sqrt(5_000_000 * 5_000_000) / 1500;
    const popFactor = clamp(gravity / normGravity, 0.25, 3.8);

    // GDP per capita factor (reference $35,000 avg)
    const avgGdp = ((origin.gdpPerCapita || 25000) + (dest.gdpPerCapita || 25000)) / 2;
    const gdpFactor = clamp(Math.pow(avgGdp / 35000, 0.55), 0.45, 2.2);

    // Business share is higher on short/medium haul & high-GDP city pairs
    const businessShare = clamp(
      (distanceKm < 2000 ? 0.35 : 0.22) * (avgGdp > 45000 ? 1.25 : 0.9),
      0.12,
      0.55
    );
    const isLeisureDominant = businessShare < 0.3;
    const seasonMultiplier = getSeasonMultiplier(date, isLeisureDominant);

    // Distance willingness decay
    const distanceDecay = Math.exp(-distanceKm / 18000);

    // Hub connecting / transit passenger bonus
    const isOriginHub = hubs.some(h => h.iata === origin.iata);
    const isDestHub = hubs.some(h => h.iata === dest.iata);
    const hubRoutesCount = routes.filter(
      r => r.status === 'active' && (r.originIata === origin.iata || r.destIata === origin.iata || r.originIata === dest.iata || r.destIata === dest.iata)
    ).length;
    const hubConnectivityBonus =
      (isOriginHub || isDestHub) ? 1 + Math.min(0.40, hubRoutesCount * 0.04) : 1.0;

    // Reputation & service bonus
    const rep = airline?.reputation ?? 60;
    const repBonus = 0.85 + (rep / 100) * 0.30; // 0.85x to 1.15x

    // Frequency appeal (S-curve: higher frequency attracts more travelers)
    const freqBonus = clamp(0.75 + Math.log2(Math.max(1, frequencyPerWeek)) * 0.12, 0.75, 1.35);

    // Competitor overlap on this city pair
    const pairA = `${origin.iata}-${dest.iata}`;
    const pairB = `${dest.iata}-${origin.iata}`;
    const competingAirlines = competitors.filter(
      c => c.isActive && (c.routes.includes(pairA) || c.routes.includes(pairB))
    );
    const competitionIndex = competingAirlines.length;

    // Base daily one-way O&D market demand
    const baseDailyMarket = 280 * popFactor * gdpFactor * seasonMultiplier * economyIndex * distanceDecay;
    const totalDailyPotential = Math.round(
      baseDailyMarket * hubConnectivityBonus * repBonus * freqBonus
    );

    const referencePrice = this.calculateReferencePrice(distanceKm, 'economy');

    return {
      routeKey: pairA,
      originIata: origin.iata,
      destIata: dest.iata,
      dailyPotentialPax: Math.max(30, totalDailyPotential),
      referencePrice,
      seasonMultiplier,
      competitionIndex,
      businessShare,
    };
  }

  /**
   * Compute cabin-by-cabin load factor given ticket prices, aircraft capacity, and competition.
   */
  calculateRouteLoadFactors(
    route: Pick<Route, 'originIata' | 'destIata' | 'distanceKm' | 'frequencyPerWeek' | 'prices'>,
    aircraft: Pick<Aircraft, 'economySeats' | 'businessSeats' | 'firstSeats' | 'totalSeats'>,
    demand: MarketDemand,
    airline: Airline | null,
    competitors: Competitor[],
    demandMultiplier = 1.0
  ): {
    totalLoadFactor: number;
    economyLF: number;
    businessLF: number;
    firstLF: number;
    econPaxPerFlight: number;
    bizPaxPerFlight: number;
    firstPaxPerFlight: number;
    connectingPaxPerDay: number;
  } {
    const refEcon = demand.referencePrice;
    const refBiz = this.calculateReferencePrice(route.distanceKm, 'business');
    const refFirst = this.calculateReferencePrice(route.distanceKm, 'first');

    const pairA = `${route.originIata}-${route.destIata}`;
    const pairB = `${route.destIata}-${route.originIata}`;
    const routeCompetitors = competitors.filter(
      c => c.isActive && (c.routes.includes(pairA) || c.routes.includes(pairB))
    );

    // Competitor market-share dilution (weighted by competitor price & reputation)
    const playerUtility = ((airline?.reputation ?? 60) / Math.max(20, route.prices.economy));
    let totalUtility = playerUtility;
    for (const comp of routeCompetitors) {
      const compPrice = refEcon * (comp.priceModifier || 1.0);
      totalUtility += (comp.reputation / Math.max(20, compPrice)) * 0.85;
    }
    const marketShare = totalUtility > 0 ? clamp(playerUtility / totalUtility, 0.18, 1.0) : 1.0;

    // Daily flights (round trip = 2 flights per frequency)
    const oneWayFlightsPerDay = Math.max(0.14, route.frequencyPerWeek / 7);
    const addressableDailyPax = demand.dailyPotentialPax * marketShare * demandMultiplier;

    // Price elasticity per cabin
    const econPriceRatio = refEcon / Math.max(20, route.prices.economy);
    const bizPriceRatio = refBiz / Math.max(60, route.prices.business);
    const firstPriceRatio = refFirst / Math.max(120, route.prices.first);

    const econElasticity = clamp(Math.pow(econPriceRatio, PRICE_ELASTICITY), 0.08, 1.65);
    const bizElasticity = clamp(Math.pow(bizPriceRatio, 1.05), 0.08, 1.45);
    const firstElasticity = clamp(Math.pow(firstPriceRatio, 0.85), 0.05, 1.35);

    const dailyEconDemand = addressableDailyPax * (1 - demand.businessShare * 0.45) * econElasticity;
    const dailyBizDemand = addressableDailyPax * (demand.businessShare * 0.35) * bizElasticity;
    const dailyFirstDemand = addressableDailyPax * (demand.businessShare * 0.10) * firstElasticity;

    const dailyEconSeats = aircraft.economySeats * oneWayFlightsPerDay * 2;
    const dailyBizSeats = aircraft.businessSeats * oneWayFlightsPerDay * 2;
    const dailyFirstSeats = aircraft.firstSeats * oneWayFlightsPerDay * 2;

    const economyLF = dailyEconSeats > 0 ? clamp((dailyEconDemand * 2) / dailyEconSeats, 0.05, 0.97) : 0;
    const businessLF = dailyBizSeats > 0 ? clamp((dailyBizDemand * 2) / dailyBizSeats, 0.04, 0.94) : 0;
    const firstLF = dailyFirstSeats > 0 ? clamp((dailyFirstDemand * 2) / dailyFirstSeats, 0.02, 0.90) : 0;

    const econPaxPerFlight = Math.round(aircraft.economySeats * economyLF);
    const bizPaxPerFlight = Math.round(aircraft.businessSeats * businessLF);
    const firstPaxPerFlight = Math.round(aircraft.firstSeats * firstLF);

    const totalPax = econPaxPerFlight + bizPaxPerFlight + firstPaxPerFlight;
    const totalLoadFactor = aircraft.totalSeats > 0 ? clamp(totalPax / aircraft.totalSeats, 0, 0.98) : 0;

    const connectingPaxPerDay = Math.round((econPaxPerFlight + bizPaxPerFlight) * oneWayFlightsPerDay * 2 * 0.14);

    return {
      totalLoadFactor,
      economyLF,
      businessLF,
      firstLF,
      econPaxPerFlight,
      bizPaxPerFlight,
      firstPaxPerFlight,
      connectingPaxPerDay,
    };
  }
}

export const marketSimulator = new MarketSimulator();
