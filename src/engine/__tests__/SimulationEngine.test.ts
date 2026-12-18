import { describe, expect, it } from 'vitest';
import { simulationEngine } from '../SimulationEngine';
import type { Aircraft, GameState, Route } from '../../types';

function makeMinimalState(overrides: Partial<GameState> = {}): GameState {
  const ac: Aircraft = {
    id: 'ac-1',
    modelId: 'a320neo',
    modelName: 'Airbus A320neo',
    manufacturer: 'Airbus',
    category: 'narrow-body',
    registration: 'PK-TST',
    ownership: 'owned',
    status: 'active',
    purchasedAt: '2024-01-01T00:00:00.000Z',
    purchasePrice: 110_000_000,
    currentValue: 110_000_000,
    monthlyLeaseCost: 0,
    range: 6300,
    cruiseSpeed: 840,
    fuelBurn: 2200,
    maintenanceCostPerHour: 1100,
    cargoCapacity: 18,
    minRunwayLength: 1950,
    cabinConfig: [
      { class: 'economy', seats: 162, priceMultiplier: 1 },
      { class: 'business', seats: 12, priceMultiplier: 2.5 },
      { class: 'first', seats: 0, priceMultiplier: 5 },
    ],
    totalSeats: 174,
    economySeats: 162,
    businessSeats: 12,
    firstSeats: 0,
    ageYears: 1,
    totalFlightHours: 100,
    utilizationRate: 70,
    condition: 0.98,
    maintenanceDueDate: '2024-06-01T00:00:00.000Z',
    maintenanceDaysRemaining: 0,
    maintenanceHistory: [],
    totalMaintenanceCost: 0,
    totalRevenueGenerated: 0,
    totalFuelCost: 0,
    routeId: 'route-1',
    assignedRouteId: 'route-1',
    assignedRouteIds: ['route-1'],
    preferredDepartureHour: 7,
    preferredReturnHour: null,
  };

  const route: Route = {
    id: 'route-1',
    flightNumber: 'TS101',
    originIata: 'CGK',
    destIata: 'DPS',
    type: 'domestic',
    distanceKm: 980,
    flightDurationHours: 1.75,
    status: 'active',
    assignedAircraftId: 'ac-1',
    assignedAircraftIds: ['ac-1'],
    frequencyPerWeek: 14,
    departureHour: 7,
    prices: { economy: 110, business: 280, first: 550 },
    referencePrice: 100,
    openedDate: '2024-01-01T00:00:00.000Z',
    loadFactor: 0.8,
    economyLoadFactor: 0.8,
    businessLoadFactor: 0.7,
    firstLoadFactor: 0,
    dailyDemand: 500,
    monthlyRevenue: 0,
    monthlyExpenses: 0,
    monthlyProfit: 0,
    monthlyFuelCost: 0,
    monthlyAirportFees: 0,
    monthlyPassengers: 0,
    connectingPassengers: 0,
    competitorCount: 0,
    stats: {
      totalFlights: 0,
      totalPassengers: 0,
      totalCargoTonnes: 0,
      totalRevenue: 0,
      totalExpenses: 0,
      netProfit: 0,
      onTimeRate: 1,
      delayedFlights: 0,
      cancelledFlights: 0,
      co2Tonnes: 0,
    },
    history: [],
  };

  return {
    airline: {
      id: 'air-1',
      name: 'Test Air',
      iataCode: 'TS',
      slogan: 'Test',
      logoColor: '#2563eb',
      hubIata: 'CGK',
      country: 'Indonesia',
      countryCode: 'ID',
      foundedDate: '2024-01-01T00:00:00.000Z',
      reputation: 75,
      reputationBreakdown: { safety: 80, service: 75, punctuality: 75, value: 70 },
      safetyRating: 5,
      loyaltyScore: 60,
      marketingBudgetMonthly: 25_000,
      staff: {
        pilots: 12,
        cabinCrew: 24,
        engineers: 10,
        groundStaff: 20,
        admin: 8,
        serviceQualityLevel: 3,
        crewTrainingLevel: 1,
        salaryMultiplier: 1.0,
        morale: 85,
        monthlyPayroll: 150_000,
      },
    },
    difficulty: 'normal',
    fleet: [ac],
    routes: [route],
    hubs: [
      {
        iata: 'CGK',
        isPrimary: true,
        establishedAt: '2024-01-01T00:00:00.000Z',
        leasedSlots: 20,
        monthlyHubCost: 100_000,
        groundHandlingLevel: 2,
        transitPassengersMonthly: 0,
      },
    ],
    airports: [],
    competitors: [],
    gameDate: '2024-01-02T00:00:00.000Z',
    startDate: '2024-01-01T00:00:00.000Z',
    gameSpeed: 1,
    isPaused: false,
    isRunning: true,
    isBankrupt: false,
    gameStage: 'regional',
    currentLevel: 1,
    completedLevels: [],
    playerLevel: 5,
    playerXp: 0,
    totalXpEarned: 0,
    xpProgress: {
      peakFleetCount: 1,
      peakSeatCapacity: 174,
      rewardedRoutePairs: [],
      rewardedDestinations: [],
      rewardedCountries: [],
      rewardedObjectives: [],
    },
    pendingLevelUps: [],
    isSandboxMode: false,
    codesharePartners: [],
    allianceName: null,
    subsidiaries: [],
    cash: 25_000_000,
    loans: [],
    transactions: [],
    monthlyReports: [],
    dailyReports: [],
    currentMonthAccumulator: {
      monthKey: '2024-01',
      passengerRevenue: 0,
      cargoRevenue: 0,
      ancillaryRevenue: 0,
      fuelExpense: 0,
      maintenanceExpense: 0,
      airportExpense: 0,
      leasingExpense: 0,
      salariesExpense: 0,
      interestExpense: 0,
      taxExpense: 0,
      otherExpense: 0,
      passengersCarried: 0,
      flightsOperated: 0,
    },
    notifications: [],
    events: [],
    fuelPrice: 0.9,
    economyIndex: 1.0,
    autoMaintenance: false,
    autoMaintenanceThreshold: 0.7,
    marketDemands: {},
    achievements: [],
    totalPassengersAllTime: 0,
    totalFlightsAllTime: 0,
    ...overrides,
  };
}

describe('SimulationEngine', () => {
  it('applies dynamic auto-pricing undercut strategy and promo countdown', () => {
    const state = makeMinimalState();
    state.routes[0].pricingStrategy = 'undercut';
    state.routes[0].promoDaysRemaining = 5;

    simulationEngine.processDay(state);

    expect(state.routes[0].prices.economy).toBe(88);
    expect(state.routes[0].promoDaysRemaining).toBe(4);
  });

  it('tracks fuel hedge savings when spot price exceeds locked price', () => {
    const state = makeMinimalState({
      fuelPrice: 1.2,
      fuelHedge: {
        id: 'hedge-1',
        lockedPricePerLiter: 0.85,
        coveragePct: 0.8,
        daysRemaining: 10,
        totalDays: 30,
        totalSaved: 0,
      },
    });

    simulationEngine.processDay(state);

    expect(state.fuelHedge?.daysRemaining).toBe(9);
    expect(state.fuelHedge?.totalSaved ?? 0).toBeGreaterThan(0);
  });

  it('completes active charter contract and pays out reward', () => {
    const state = makeMinimalState({
      routes: [],
      activeCharters: [
        {
          contract: {
            id: 'ch-1',
            titleId: 'Charter Haji',
            titleEn: 'Hajj Charter',
            category: 'pilgrimage',
            originIata: 'CGK',
            destIata: 'JED',
            distanceKm: 7900,
            minSeats: 150,
            durationDays: 3,
            payout: 1_500_000,
            reputationBonus: 2,
            expiresInDays: 5,
          },
          aircraftId: 'ac-1',
          aircraftReg: 'PK-TST',
          daysRemaining: 1,
        },
      ],
    });
    state.fleet[0].routeId = null;
    state.fleet[0].assignedRouteId = null;
    state.fleet[0].assignedRouteIds = [];

    const cashBefore = state.cash;
    simulationEngine.processDay(state);

    expect(state.activeCharters).toHaveLength(0);
    expect(state.cash).toBeGreaterThanOrEqual(cashBefore + 1_500_000);
    expect(state.fleet[0].status).toBe('idle');
  });

  it('auto-dispatches standby reserve aircraft when active route has no operational planes', () => {
    const state = makeMinimalState();
    state.fleet[0].status = 'maintenance';
    state.fleet[0].maintenanceDaysRemaining = 3;

    const reserve = {
      ...state.fleet[0],
      id: 'ac-reserve',
      registration: 'PK-RSV',
      status: 'idle' as const,
      routeId: null,
      assignedRouteId: null,
      assignedRouteIds: [],
      isStandbyReserve: true,
      maintenanceDaysRemaining: 0,
    };
    state.fleet.push(reserve);

    simulationEngine.processDay(state);

    expect(reserve.status).toBe('active');
    expect(reserve.temporarySubstituteRouteIds).toContain('route-1');
    expect(state.routes[0].assignedAircraftIds).toContain('ac-reserve');
  });

  it('blocks simulation and pauses game when aircraft schedule overlaps', () => {
    const state = makeMinimalState();
    // Force wave 2 (TS1012A) to depart at 08:00 while wave 1 (TS1011A/B) is still in flight
    state.routes[0].flightOverrides = { TS1011A: 7, TS1012A: 8 };

    const dateBefore = state.gameDate;
    simulationEngine.processDay(state);

    expect(state.isPaused).toBe(true);
    expect(state.gameDate).toBe(dateBefore);
  });
});
