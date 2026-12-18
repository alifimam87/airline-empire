// src/store/gameStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type {
  Airline,
  AirlineSetup,
  Aircraft,
  CabinConfig,
  GameNotification,
  GameSpeed,
  GameState,
  Loan,
  PlayerHub,
  Route,
  RoutePricingStrategy,
  RouteSettings,
  TicketPrices,
  Transaction,
} from '../types';
import { AIRPORTS, AIRPORTS_BY_IATA } from '../data/airports';
import { AIRCRAFT_MODELS_BY_ID } from '../data/aircraft';
import { createInitialCompetitors } from '../data/competitors';
import { ACHIEVEMENT_DEFINITIONS, GAME_CONFIG } from '../data/gameConfig';
import { XP_REWARDS } from '../data/levelConfig';
import { simulationEngine } from '../engine/SimulationEngine';
import { generateCharterContracts } from '../engine/CharterGenerator';
import { validateFleetSchedule } from '../engine/FlightSchedule';
import { aircraftManager } from '../engine/AircraftManager';
import { routeSimulator } from '../engine/RouteSimulator';
import { financialEngine } from '../engine/FinancialEngine';
import { marketSimulator } from '../engine/MarketSimulator';
import { getRouteLegs, resolveRouteItinerary } from '../engine/FlightSchedule';
import {
  createEmptyXpProgress,
  evaluateFleetExpansionXp,
  evaluateRouteOpeningXp,
  getRouteLockReason,
  grantUniqueObjectiveXp,
  isAircraftCategoryUnlocked,
  isFeatureUnlocked,
} from '../engine/LevelSystem';
import { addDays, generateId, getMonthYear } from '../lib/utils';

export interface GameStore extends GameState {
  // Airline & Profile
  createAirline: (setup: AirlineSetup) => void;
  updateAirlineProfile: (updates: Partial<Pick<Airline, 'name' | 'slogan' | 'logoColor' | 'logoUrl' | 'marketingBudgetMonthly'>>) => void;

  // Staff & Operations
  updateServiceQuality: (level: 1 | 2 | 3 | 4 | 5) => void;
  updateSalaryMultiplier: (multiplier: number) => void;

  // Game Control
  startGame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  setSpeed: (speed: GameSpeed) => void;
  advanceDay: () => void;
  resetGame: () => void;
  loadSaveState: (saved: GameState) => void;

  // Fleet
  purchaseAircraft: (modelId: string, ownership: 'owned' | 'leased', isUsed?: boolean, quantity?: number, preferredDepartureHour?: number) => boolean;
  sellAircraft: (aircraftId: string) => boolean;
  returnLeasedAircraft: (aircraftId: string) => boolean;
  assignAircraftToRoute: (aircraftId: string, routeId: string, options?: { keepExisting?: boolean; isTemporarySubstitute?: boolean }) => void;
  assignAircraftRotation: (aircraftId: string, waypoints: string[], routeIds: string[]) => boolean;
  unassignAircraft: (aircraftId: string) => void;
  unassignAircraftFromRoute: (aircraftId: string, routeId: string) => void;
  updateCabinConfig: (aircraftId: string, config: CabinConfig[]) => void;
  updateRouteModelCabinConfig: (routeId: string, modelId: string, config: CabinConfig[]) => void;
  updateAircraftDepartureHour: (aircraftId: string, departureHour: number) => void;
  updateAircraftSchedule: (aircraftId: string, departureHour: number, returnHour?: number | null) => void;
  updateAllAircraftSchedules: (departureHour: number, returnHour?: number | null) => void;
  scheduleMaintenance: (aircraftId: string) => boolean;
  setAutoMaintenance: (enabled: boolean) => void;
  setAutoMaintenanceThreshold: (threshold: number) => void;

  // Routes
  openRoute: (originIata: string, destIata: string, settings: RouteSettings) => boolean;
  closeRoute: (routeId: string) => void;
  suspendRoute: (routeId: string) => void;
  resumeRoute: (routeId: string) => void;
  updateTicketPrices: (routeId: string, prices: TicketPrices) => void;
  updateFlightFrequency: (routeId: string, frequencyPerWeek: number) => void;
  updateDepartureHour: (routeId: string, departureHour: number) => void;
  updateReturnDepartureHour: (routeId: string, returnHour: number | null) => void;
  updateFlightNumberTime: (routeId: string, flightNumber: string, departureHour: number | null) => void;
  clearFlightOverrides: (routeId: string) => void;

  // Airports & Hubs
  openSecondaryHub: (iata: string) => boolean;
  closeSecondaryHub: (iata: string) => void;
  upgradeGroundHandling: (iata: string) => boolean;
  buyHubSlots: (iata: string, count: number) => boolean;

  // Progression Unlocks: Codeshare, Alliance & Subsidiaries
  signCodeshare: (competitorId: string) => boolean;
  cancelCodeshare: (competitorId: string) => void;
  joinAlliance: (allianceName: string) => boolean;
  leaveAlliance: () => void;
  foundSubsidiary: (name: string, focus: 'regional' | 'low_cost' | 'cargo') => boolean;
  dismissLevelUp: (id: string) => void;
  dismissRouteCoverageAlerts: () => void;
  dismissScenarioPopup: () => void;

  // Finance
  takeLoan: (amount: number, interestRate: number, termMonths: number) => void;
  repayLoan: (loanId: string, amount: number) => boolean;
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  purchaseFuelHedge: (days: 30 | 60 | 90, coveragePct: 0.5 | 0.8) => boolean;

  // Charters, Loyalty, Cabin Retrofit & Route Promo
  acceptCharterContract: (contractId: string, aircraftId: string) => boolean;
  refreshCharterOffers: () => void;
  upgradeFfpTier: () => boolean;
  buildVipLounge: (hubIata: string) => boolean;
  upgradeAircraftWifiIfe: (aircraftId: string) => boolean;
  renameAircraftNickname: (aircraftId: string, nickname: string) => void;
  toggleAircraftStandbyReserve: (aircraftId: string) => void;
  setAllIdleAsStandbyReserve: (enable: boolean) => void;
  launchRoutePromo: (routeId: string) => boolean;
  setRoutePricingStrategy: (routeId: string, strategy: RoutePricingStrategy) => void;
  hireCrew: (role: 'pilots' | 'cabinCrew', count: number) => boolean;
  upgradeCrewTraining: () => boolean;
  reconfigureAircraftCabin: (aircraftId: string, economy: number, business: number, first: number) => boolean;
  updateAirlineLivery: (primaryColor: string, accentColor: string, pattern: 'classic' | 'modern' | 'retro' | 'gradient') => void;

  // Notifications
  addNotification: (n: Omit<GameNotification, 'id' | 'timestamp' | 'read'>) => void;
  dismissNotification: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Computed
  getCompanyValue: () => number;
  getFleetUtilization: () => number;
}

function applyCabinToAircraft(ac: Aircraft, config: CabinConfig[]): void {
  const cloned = config.map(c => ({ ...c }));
  ac.cabinConfig = cloned;
  ac.economySeats = cloned.find(c => c.class === 'economy')?.seats ?? 0;
  ac.businessSeats = cloned.find(c => c.class === 'business')?.seats ?? 0;
  ac.firstSeats = cloned.find(c => c.class === 'first')?.seats ?? 0;
  ac.totalSeats = ac.economySeats + ac.businessSeats + ac.firstSeats;
}

const START_ISO = new Date('2024-01-01T00:00:00.000Z').toISOString();

function makeInitialState(): GameState {
  return {
    airline: null,
    difficulty: 'normal',
    fleet: [],
    routes: [],
    hubs: [],
    airports: [],
    competitors: createInitialCompetitors(),
    gameDate: START_ISO,
    startDate: START_ISO,
    gameSpeed: 1,
    isPaused: false,
    isRunning: false,
    isBankrupt: false,
    gameStage: 'startup',
    currentLevel: 1,
    completedLevels: [],
    playerLevel: 1,
    playerXp: 0,
    totalXpEarned: 0,
    xpProgress: createEmptyXpProgress(),
    pendingLevelUps: [],
    isSandboxMode: false,
    codesharePartners: [],
    allianceName: null,
    subsidiaries: [],
    cash: 0,
    loans: [],
    transactions: [],
    monthlyReports: [],
    currentMonthAccumulator: {
      monthKey: getMonthYear(new Date(START_ISO)),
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
    fuelPrice: GAME_CONFIG.baseFuelPricePerLiter,
    economyIndex: 1.0,
    autoMaintenance: true,
    autoMaintenanceThreshold: 0.75,
    marketDemands: {},
    achievements: ACHIEVEMENT_DEFINITIONS.map(a => ({
      ...a,
      unlocked: false,
      progress: 0,
    })),
    totalPassengersAllTime: 0,
    totalFlightsAllTime: 0,
  };
}

export const useGameStore = create<GameStore>()(
  persist(
    immer((set, get) => ({
      ...makeInitialState(),

      createAirline(setup) {
        set((state) => {
          const base = makeInitialState();
          Object.assign(state, base);

          const hubAirport = AIRPORTS_BY_IATA[setup.hubIata] ?? AIRPORTS[0];
          const today = new Date(START_ISO);

          const initialStaff = {
            pilots: 4,
            cabinCrew: 6,
            engineers: 2,
            groundStaff: 4,
            admin: 3,
            serviceQualityLevel: 2 as const,
            salaryMultiplier: 1.0,
            morale: 82,
            monthlyPayroll: 0,
          };
          initialStaff.monthlyPayroll = financialEngine.calculateMonthlyPayroll(initialStaff);

          state.difficulty = setup.difficulty;
          state.isSandboxMode = setup.difficulty === 'sandbox';
          state.cash = setup.startingCapital;
          state.airline = {
            id: generateId(),
            name: setup.name,
            iataCode: setup.iataCode.toUpperCase().slice(0, 3),
            slogan: setup.slogan?.trim() || 'Connecting Worlds, Elevating Journeys',
            logoColor: setup.logoColor || '#3b82f6',
            logoUrl: setup.logoUrl,
            hubIata: hubAirport.iata,
            country: hubAirport.country,
            countryCode: hubAirport.countryCode,
            foundedDate: START_ISO,
            reputation: 64,
            reputationBreakdown: {
              safety: 78,
              service: 64,
              punctuality: 72,
              value: 66,
            },
            safetyRating: 4,
            loyaltyScore: 55,
            marketingBudgetMonthly: 25_000,
            staff: initialStaff,
          };

          const primaryHub: PlayerHub = {
            iata: hubAirport.iata,
            isPrimary: true,
            establishedAt: START_ISO,
            leasedSlots: 20,
            monthlyHubCost: Math.round(hubAirport.fees.terminal * 18),
            groundHandlingLevel: 2,
            transitPassengersMonthly: 0,
          };
          state.hubs = [primaryHub];

          // Optional starting leased/purchased aircraft
          if (setup.startingAircraftModelId) {
            const model = AIRCRAFT_MODELS_BY_ID[setup.startingAircraftModelId];
            if (model) {
              const canBuy = state.cash >= model.price * 1.15;
              const ownership = canBuy ? 'owned' : 'leased';
              const ac = aircraftManager.createAircraftInstance(
                model,
                ownership,
                false,
                today,
                hubAirport.countryCode
              );
              if (ownership === 'owned') {
                state.cash -= model.price;
                state.transactions.push({
                  id: generateId(),
                  date: START_ISO,
                  type: 'purchase_aircraft',
                  amount: -model.price,
                  description: `Initial fleet acquisition: ${model.fullName}`,
                  aircraftId: ac.id,
                });
              } else {
                // 1 month deposit
                state.cash -= model.monthlyLease;
                state.transactions.push({
                  id: generateId(),
                  date: START_ISO,
                  type: 'expense_leasing',
                  amount: -model.monthlyLease,
                  description: `Lease deposit: ${model.fullName}`,
                  aircraftId: ac.id,
                });
              }
              state.fleet.push(ac);
            }
          }

          state.xpProgress.peakFleetCount = state.fleet.length;
          state.xpProgress.peakSeatCapacity = state.fleet.reduce((s, a) => s + a.totalSeats, 0);

          state.isRunning = true;
          state.isPaused = false;
          state.notifications.unshift({
            id: generateId(),
            timestamp: START_ISO,
            type: 'success',
            title: `${setup.name} Founded!`,
            message: `Headquarters established at ${hubAirport.name} (${hubAirport.iata}). Earn XP from flights and route expansion to unlock Level 1–50 milestones!`,
            read: false,
            category: 'stage',
          });
          simulationEngine.evaluateLevels(state);
        });
      },

      updateAirlineProfile(updates) {
        set((state) => {
          if (!state.airline) return;
          if (updates.name !== undefined) state.airline.name = updates.name;
          if (updates.slogan !== undefined) state.airline.slogan = updates.slogan;
          if (updates.logoColor !== undefined) state.airline.logoColor = updates.logoColor;
          if (updates.logoUrl !== undefined) state.airline.logoUrl = updates.logoUrl || undefined;
          if (updates.marketingBudgetMonthly !== undefined) {
            state.airline.marketingBudgetMonthly = Math.max(0, updates.marketingBudgetMonthly);
          }
        });
      },

      updateServiceQuality(level) {
        set((state) => {
          if (!state.airline) return;
          state.airline.staff.serviceQualityLevel = level;
          // Higher service requires better pay and raises service reputation target
          state.airline.staff.salaryMultiplier = Math.round((0.88 + level * 0.08) * 100) / 100;
          state.airline.staff.monthlyPayroll = financialEngine.calculateMonthlyPayroll(state.airline.staff);
        });
      },

      updateSalaryMultiplier(multiplier) {
        set((state) => {
          if (!state.airline) return;
          const clamped = Math.min(1.4, Math.max(0.8, multiplier));
          state.airline.staff.salaryMultiplier = clamped;
          state.airline.staff.morale = Math.round(Math.min(100, Math.max(40, 50 + (clamped - 0.8) * 90)));
          state.airline.staff.monthlyPayroll = financialEngine.calculateMonthlyPayroll(state.airline.staff);
        });
      },

      startGame() {
        set((state) => {
          state.isRunning = true;
          state.isPaused = false;
        });
      },

      pauseGame() {
        set((state) => {
          state.isPaused = true;
        });
      },

      resumeGame() {
        set((state) => {
          if (!state.isBankrupt) {
            const schedReport = validateFleetSchedule(
              state.routes,
              state.fleet,
              AIRPORTS_BY_IATA,
              new Date(state.gameDate).getDay()
            );
            if (schedReport.errorCount > 0) {
              state.isPaused = true;
              return;
            }
            state.isRunning = true;
            state.isPaused = false;
          }
        });
      },

      setSpeed(speed) {
        set((state) => {
          state.gameSpeed = speed;
          if (!state.isBankrupt) {
            state.isRunning = true;
            state.isPaused = false;
          }
        });
      },

      advanceDay() {
        set((state) => {
          simulationEngine.processDay(state);
        });
      },

      resetGame() {
        set(() => makeInitialState());
      },

      loadSaveState(saved) {
        const freshPresets = createInitialCompetitors();
        const presetById = new Map(freshPresets.map(c => [c.id, c]));
        const upgradedCompetitors = (saved.competitors ?? freshPresets).map(c => {
          const preset = presetById.get(c.id);
          if (preset && c.routes.length <= 8) {
            return {
              ...c,
              routes: Array.from(new Set([...preset.routes, ...c.routes])),
              secondaryHubs: Array.from(new Set([...(preset.secondaryHubs ?? []), ...(c.secondaryHubs ?? [])])),
              monthlyRevenue: Math.max(c.monthlyRevenue, preset.monthlyRevenue),
              monthlyExpenses: Math.max(c.monthlyExpenses, preset.monthlyExpenses),
            };
          }
          return c;
        });

        set(() => ({
          ...makeInitialState(),
          ...saved,
          competitors: upgradedCompetitors,
          playerLevel: saved.playerLevel ?? 1,
          playerXp: saved.playerXp ?? 0,
          totalXpEarned: saved.totalXpEarned ?? 0,
          xpProgress: saved.xpProgress ?? createEmptyXpProgress(),
          pendingLevelUps: saved.pendingLevelUps ?? [],
          isSandboxMode: saved.isSandboxMode ?? (saved.difficulty === 'sandbox'),
          codesharePartners: saved.codesharePartners ?? [],
          allianceName: saved.allianceName ?? null,
          subsidiaries: saved.subsidiaries ?? [],
          airports: [],
        }));
      },

      purchaseAircraft(modelId, ownership, isUsed = false, quantity = 1, preferredDepartureHour = 7) {
        const model = AIRCRAFT_MODELS_BY_ID[modelId];
        const qty = Math.max(1, Math.min(50, Math.floor(quantity)));
        if (!model) return false;

        const { cash, airline, gameDate, playerLevel, isSandboxMode } = get();
        if (!isAircraftCategoryUnlocked(model.category, playerLevel, isSandboxMode)) {
          return false;
        }
        const unitPrice = isUsed ? model.usedPrice : model.price;
        const unitDeposit = ownership === 'leased'
          ? (isUsed ? Math.round(model.monthlyLease * 0.72) : model.monthlyLease)
          : unitPrice;
        const bulkDiscount = ownership === 'owned' ? (qty >= 5 ? 0.10 : qty >= 2 ? 0.05 : 0) : 0;
        const totalUpfront = Math.round(unitDeposit * qty * (1 - bulkDiscount));
        if (cash < totalUpfront) return false;

        const cleanHour = Math.max(0, Math.min(23.75, Math.round(preferredDepartureHour * 4) / 4));

        set((state) => {
          const today = new Date(state.gameDate);
          const created: Aircraft[] = [];
          for (let i = 0; i < qty; i++) {
            const ac = aircraftManager.createAircraftInstance(
              model,
              ownership,
              isUsed,
              today,
              airline?.countryCode ?? 'US',
              cleanHour
            );
            state.fleet.push(ac);
            created.push(ac);
          }

          state.cash -= totalUpfront;
          const regs = created.length === 1
            ? created[0].registration
            : `${created.length} units (${created[0].registration}…)`;

          state.transactions.unshift({
            id: generateId(),
            date: gameDate,
            type: ownership === 'owned' ? 'purchase_aircraft' : 'expense_leasing',
            amount: -totalUpfront,
            description: ownership === 'owned'
              ? `Purchased ${qty}x ${isUsed ? 'used ' : ''}${model.fullName} (${regs})`
              : `Leased ${qty}x ${model.fullName} (${regs}) — 1st month deposit`,
            aircraftId: created[0]?.id,
          });

          state.notifications.unshift({
            id: generateId(),
            timestamp: gameDate,
            type: 'success',
            title: ownership === 'owned'
              ? (qty > 1 ? `${qty} Aircraft Purchased` : 'Aircraft Purchased')
              : (qty > 1 ? `${qty} Aircraft Leased` : 'Aircraft Leased'),
            message: `${qty}x ${model.fullName} (${regs}) delivered to your fleet.`,
            read: false,
            category: 'fleet',
          });
          simulationEngine.evaluateLevels(state);
          evaluateFleetExpansionXp(state);
        });

        return true;
      },

      sellAircraft(aircraftId) {
        const ac = get().fleet.find(a => a.id === aircraftId);
        if (!ac || ac.ownership === 'leased') return false;

        set((state) => {
          const idx = state.fleet.findIndex(a => a.id === aircraftId);
          if (idx === -1) return;
          const target = state.fleet[idx];
          const salePrice = aircraftManager.calculateSaleValue(target);

          if (target.assignedRouteId) {
            const route = state.routes.find(r => r.id === target.assignedRouteId);
            if (route) {
              const nextIds = (route.assignedAircraftIds ?? (route.assignedAircraftId ? [route.assignedAircraftId] : []))
                .filter(id => id !== aircraftId);
              route.assignedAircraftIds = nextIds;
              route.assignedAircraftId = nextIds[0] ?? null;
              if (nextIds.length === 0) route.status = 'suspended';
            }
          }

          state.cash += salePrice;
          state.fleet.splice(idx, 1);
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'sale_aircraft',
            amount: salePrice,
            description: `Sold ${target.modelName} (${target.registration})`,
            aircraftId,
          });
          state.notifications.unshift({
            id: generateId(),
            timestamp: state.gameDate,
            type: 'info',
            title: 'Aircraft Sold',
            message: `${target.registration} sold for $${(salePrice / 1e6).toFixed(2)}M.`,
            read: false,
            category: 'fleet',
          });
        });
        return true;
      },

      returnLeasedAircraft(aircraftId) {
        const ac = get().fleet.find(a => a.id === aircraftId);
        if (!ac || ac.ownership !== 'leased') return false;
        const earlyTerminationFee = Math.round(ac.monthlyLeaseCost * 1.5);

        set((state) => {
          const idx = state.fleet.findIndex(a => a.id === aircraftId);
          if (idx === -1) return;
          const target = state.fleet[idx];
          if (target.assignedRouteId) {
            const route = state.routes.find(r => r.id === target.assignedRouteId);
            if (route) {
              const nextIds = (route.assignedAircraftIds ?? (route.assignedAircraftId ? [route.assignedAircraftId] : []))
                .filter(id => id !== aircraftId);
              route.assignedAircraftIds = nextIds;
              route.assignedAircraftId = nextIds[0] ?? null;
              if (nextIds.length === 0) route.status = 'suspended';
            }
          }
          state.cash -= earlyTerminationFee;
          state.fleet.splice(idx, 1);
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'expense_leasing',
            amount: -earlyTerminationFee,
            description: `Returned leased ${target.modelName} (${target.registration})`,
            aircraftId,
          });
        });
        return true;
      },

      assignAircraftToRoute(aircraftId, routeId, options) {
        set((state) => {
          const ac = state.fleet.find(a => a.id === aircraftId);
          const route = state.routes.find(r => r.id === routeId);
          if (!ac || !route) return;
          if (ac.range < route.distanceKm) return;

          const keepExisting = options?.keepExisting ?? false;

          // Remove from previous routes only when replacing (keepExisting === false)
          if (!keepExisting) {
            for (const prevRoute of state.routes) {
              if (prevRoute.id === routeId) continue;
              const prevIds = prevRoute.assignedAircraftIds ?? (prevRoute.assignedAircraftId ? [prevRoute.assignedAircraftId] : []);
              if (prevIds.includes(aircraftId)) {
                const filtered = prevIds.filter(id => id !== aircraftId);
                prevRoute.assignedAircraftIds = filtered;
                prevRoute.assignedAircraftId = filtered[0] ?? null;
                if (filtered.length === 0) prevRoute.status = 'suspended';
              }
            }
          }

          // Add aircraft to target route's assignedAircraftIds (multi-aircraft support!)
          const currentIds = route.assignedAircraftIds ?? (route.assignedAircraftId ? [route.assignedAircraftId] : []);
          if (!currentIds.includes(ac.id)) {
            route.assignedAircraftIds = [...currentIds, ac.id];
          }
          route.assignedAircraftId = route.assignedAircraftIds[0] ?? null;

          // Sync all assigned routes onto aircraft
          const matchingRoutes = state.routes.filter(r =>
            (r.assignedAircraftIds ?? (r.assignedAircraftId ? [r.assignedAircraftId] : [])).includes(ac.id)
          );
          ac.assignedRouteIds = matchingRoutes.map(r => r.id);
          ac.assignedRouteId = matchingRoutes[0]?.id ?? route.id;
          ac.routeId = ac.assignedRouteId;
          ac.rotation = undefined;
          ac.assignedRouteLabel = matchingRoutes.map(r => `${r.originIata}→${r.destIata}`).join(' · ');
          if (options?.isTemporarySubstitute) {
            const tempSet = new Set(ac.temporarySubstituteRouteIds ?? []);
            tempSet.add(route.id);
            ac.temporarySubstituteRouteIds = Array.from(tempSet);
          } else if (ac.temporarySubstituteRouteIds?.includes(route.id)) {
            ac.temporarySubstituteRouteIds = ac.temporarySubstituteRouteIds.filter(id => id !== route.id);
          }
          if (route.cabinOverrides?.[ac.modelId]) {
            applyCabinToAircraft(ac, route.cabinOverrides[ac.modelId]);
          }
          if (ac.status === 'idle') ac.status = 'active';
          if (ac.status === 'active') {
            route.status = 'active';
            state.routeCoverageAlerts = (state.routeCoverageAlerts ?? []).filter(a => a.routeId !== route.id);
          }
          ac.utilizationRate = aircraftManager.calculateUtilizationRate(ac, state.routes);
          simulationEngine.evaluateLevels(state);
        });
      },

      assignAircraftRotation(aircraftId, waypoints, routeIds) {
        const snap = get();
        const ac = snap.fleet.find(a => a.id === aircraftId);
        if (!ac || waypoints.length < 2) return false;
        const hubIatas = snap.hubs.map(h => h.iata);
        const isTwoCity = waypoints.length === 2;
        const res = resolveRouteItinerary(waypoints, hubIatas, {
          allowOneWayToHub: true,
          autoCompleteNonHub: isTwoCity,
        });
        if (!res.endsAtHub || res.resolvedWaypoints.length < 2) return false;

        // Check max leg distance <= aircraft.range
        for (let i = 0; i < res.resolvedWaypoints.length - 1; i++) {
          const a = AIRPORTS_BY_IATA[res.resolvedWaypoints[i]];
          const b = AIRPORTS_BY_IATA[res.resolvedWaypoints[i + 1]];
          if (!a || !b) return false;
          const dist = Math.round(routeSimulator.calculateDistance(a.lat, a.lng, b.lat, b.lng));
          if (ac.range < dist) return false;
        }

        const anchorRouteId = routeIds[0] ?? snap.routes.find(
          r => (r.originIata === res.resolvedWaypoints[0] && r.destIata === res.resolvedWaypoints[1]) ||
               (r.originIata === res.resolvedWaypoints[1] && r.destIata === res.resolvedWaypoints[0])
        )?.id;
        if (!anchorRouteId) return false;

        set((state) => {
          const targetAc = state.fleet.find(a => a.id === aircraftId);
          const anchorRoute = state.routes.find(r => r.id === anchorRouteId);
          if (!targetAc || !anchorRoute) return;

          if (targetAc.assignedRouteId && targetAc.assignedRouteId !== anchorRouteId) {
            const prevRoute = state.routes.find(r => r.id === targetAc.assignedRouteId);
            if (prevRoute) {
              const prevIds = (prevRoute.assignedAircraftIds ?? (prevRoute.assignedAircraftId ? [prevRoute.assignedAircraftId] : []))
                .filter(id => id !== aircraftId);
              prevRoute.assignedAircraftIds = prevIds;
              prevRoute.assignedAircraftId = prevIds[0] ?? null;
              if (prevIds.length === 0) prevRoute.status = 'suspended';
            }
          }

          const curIds = anchorRoute.assignedAircraftIds ?? (anchorRoute.assignedAircraftId ? [anchorRoute.assignedAircraftId] : []);
          if (!curIds.includes(targetAc.id)) {
            anchorRoute.assignedAircraftIds = [...curIds, targetAc.id];
          }
          anchorRoute.assignedAircraftId = anchorRoute.assignedAircraftIds[0] ?? null;

          targetAc.assignedRouteId = anchorRoute.id;
          targetAc.routeId = anchorRoute.id;
          targetAc.rotation = {
            waypoints: res.resolvedWaypoints,
            routeIds: routeIds.length > 0 ? routeIds : [anchorRoute.id],
          };
          targetAc.assignedRouteLabel = res.resolvedWaypoints.join(' → ');
          if (anchorRoute.cabinOverrides?.[targetAc.modelId]) {
            applyCabinToAircraft(targetAc, anchorRoute.cabinOverrides[targetAc.modelId]);
          }
          if (targetAc.status === 'idle') targetAc.status = 'active';
          if (targetAc.status === 'active') anchorRoute.status = 'active';
          targetAc.utilizationRate = aircraftManager.calculateUtilizationRate(targetAc, state.routes);
          simulationEngine.evaluateLevels(state);
        });
        return true;
      },

      unassignAircraft(aircraftId) {
        set((state) => {
          const ac = state.fleet.find(a => a.id === aircraftId);
          if (!ac) return;
          for (const route of state.routes) {
            const ids = route.assignedAircraftIds ?? (route.assignedAircraftId ? [route.assignedAircraftId] : []);
            if (ids.includes(aircraftId)) {
              const nextIds = ids.filter(id => id !== aircraftId);
              route.assignedAircraftIds = nextIds;
              route.assignedAircraftId = nextIds[0] ?? null;
              if (nextIds.length === 0) route.status = 'suspended';
            }
          }
          ac.assignedRouteIds = [];
          ac.temporarySubstituteRouteIds = [];
          ac.assignedRouteId = null;
          ac.routeId = null;
          ac.rotation = undefined;
          ac.assignedRouteLabel = undefined;
          ac.utilizationRate = 0;
          if (ac.status === 'active') ac.status = 'idle';
        });
      },

      unassignAircraftFromRoute(aircraftId, routeId) {
        set((state) => {
          const ac = state.fleet.find(a => a.id === aircraftId);
          const route = state.routes.find(r => r.id === routeId);
          if (route) {
            const ids = route.assignedAircraftIds ?? (route.assignedAircraftId ? [route.assignedAircraftId] : []);
            const nextIds = ids.filter(id => id !== aircraftId);
            route.assignedAircraftIds = nextIds;
            route.assignedAircraftId = nextIds[0] ?? null;
            if (nextIds.length === 0) route.status = 'suspended';
          }
          if (ac) {
            const remaining = state.routes.filter(r =>
              (r.assignedAircraftIds ?? (r.assignedAircraftId ? [r.assignedAircraftId] : [])).includes(ac.id)
            );
            ac.assignedRouteIds = remaining.map(r => r.id);
            ac.temporarySubstituteRouteIds = (ac.temporarySubstituteRouteIds ?? []).filter(id => id !== routeId);
            ac.assignedRouteId = remaining[0]?.id ?? null;
            ac.routeId = ac.assignedRouteId;
            if (remaining.length === 0) {
              ac.rotation = undefined;
              ac.assignedRouteLabel = undefined;
              ac.utilizationRate = 0;
              if (ac.status === 'active') ac.status = 'idle';
            } else {
              ac.assignedRouteLabel = remaining.map(r => `${r.originIata}→${r.destIata}`).join(' · ');
              ac.utilizationRate = aircraftManager.calculateUtilizationRate(ac, state.routes);
            }
          }
        });
      },

      updateCabinConfig(aircraftId, config) {
        set((state) => {
          const ac = state.fleet.find(a => a.id === aircraftId);
          if (!ac) return;
          applyCabinToAircraft(ac, config);
        });
      },

      updateRouteModelCabinConfig(routeId, modelId, config) {
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (!route) return;
          if (!route.cabinOverrides) route.cabinOverrides = {};
          route.cabinOverrides[modelId] = config.map(c => ({ ...c }));

          const routeAcIds = route.assignedAircraftIds?.length
            ? route.assignedAircraftIds
            : route.assignedAircraftId ? [route.assignedAircraftId] : [];
          for (const ac of state.fleet) {
            if (routeAcIds.includes(ac.id) && ac.modelId === modelId) {
              applyCabinToAircraft(ac, config);
            }
          }
        });
      },

      scheduleMaintenance(aircraftId) {
        const ac = get().fleet.find(a => a.id === aircraftId);
        if (!ac || ac.status === 'maintenance') return false;
        const cost = aircraftManager.calculateMaintenanceCost(ac);
        if (get().cash < cost) return false;

        set((state) => {
          const target = state.fleet.find(a => a.id === aircraftId);
          if (!target) return;
          state.cash -= cost;
          target.status = 'maintenance';
          target.maintenanceDaysRemaining = target.condition < 0.4 ? 5 : 3;
          target.totalMaintenanceCost += cost;
          target.maintenanceHistory.unshift({
            id: generateId(),
            date: state.gameDate,
            type: target.condition < 0.4 ? 'heavy' : 'line',
            cost,
            description: `${target.condition < 0.4 ? 'Heavy C-Check' : 'Scheduled A-Check'} overhaul`,
          });
          state.currentMonthAccumulator.maintenanceExpense += cost;
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'expense_maintenance',
            amount: -cost,
            description: `Scheduled maintenance for ${target.registration}`,
            aircraftId,
          });
          state.notifications.unshift({
            id: generateId(),
            timestamp: state.gameDate,
            type: 'info',
            title: 'Maintenance Started',
            message: `${target.registration} entered hangar for ${target.maintenanceDaysRemaining}-day check ($${cost.toLocaleString()}).`,
            read: false,
            category: 'fleet',
          });
        });
        return true;
      },

      setAutoMaintenance(enabled) {
        set((state) => {
          state.autoMaintenance = enabled;
          if (!enabled) return;

          const threshold = state.autoMaintenanceThreshold ?? 0.75;
          for (const ac of state.fleet) {
            if (ac.status !== 'maintenance' && ac.condition <= threshold) {
              const cost = aircraftManager.calculateMaintenanceCost(ac);
              if (state.cash >= cost) {
                state.cash -= cost;
                ac.status = 'maintenance';
                ac.maintenanceDaysRemaining = ac.condition < 0.4 ? 4 : 2;
                ac.totalMaintenanceCost += cost;
                ac.maintenanceHistory.unshift({
                  id: generateId(),
                  date: state.gameDate,
                  type: ac.condition < 0.4 ? 'heavy' : 'line',
                  cost,
                  description: `Auto-maintenance (${Math.round(ac.condition * 100)}% condition)`,
                });
                state.currentMonthAccumulator.maintenanceExpense += cost;
                state.transactions.unshift({
                  id: generateId(),
                  date: state.gameDate,
                  type: 'expense_maintenance',
                  amount: -cost,
                  description: `Auto-maintenance for ${ac.registration}`,
                  aircraftId: ac.id,
                });
              }
            }
          }
        });
      },

      setAutoMaintenanceThreshold(threshold) {
        set((state) => {
          state.autoMaintenanceThreshold = Math.min(0.90, Math.max(0.40, threshold));
        });
      },

      openRoute(originIata, destIata, settings) {
        const stateSnap = get();
        const origin = AIRPORTS_BY_IATA[originIata];
        const dest = AIRPORTS_BY_IATA[destIata];
        if (!origin || !dest || originIata === destIata) return false;

        const hubIatas = stateSnap.hubs.map(h => h.iata);
        const rawStops = settings.waypoints?.length && settings.waypoints.length >= 2
          ? settings.waypoints
          : [originIata, destIata];
        const itinerary = resolveRouteItinerary(rawStops, hubIatas, {
          allowOneWayToHub: !!settings.isOneWay,
          autoCompleteNonHub: true,
        });
        if (!itinerary.endsAtHub || itinerary.resolvedWaypoints.length < 2) return false;

        const finalWaypoints = itinerary.resolvedWaypoints;
        const legs = getRouteLegs({ originIata, destIata, waypoints: finalWaypoints, isOneWay: itinerary.isOneWay });
        if (legs.length === 0) return false;

        const sig = finalWaypoints.join('-');
        const reverseTwoCitySig = finalWaypoints.length === 3 && finalWaypoints[0] === finalWaypoints[2]
          ? `${finalWaypoints[1]}-${finalWaypoints[0]}-${finalWaypoints[1]}`
          : '';
        const duplicate = stateSnap.routes.find(r => {
          const existingWp = r.waypoints?.length ? r.waypoints : (r.isOneWay ? [r.originIata, r.destIata] : [r.originIata, r.destIata, r.originIata]);
          const existingSig = existingWp.join('-');
          return existingSig === sig || (reverseTwoCitySig && existingSig === reverseTwoCitySig);
        });
        if (duplicate) return false;

        const legDistances = legs.map(l => {
          const a = AIRPORTS_BY_IATA[l.fromIata];
          const b = AIRPORTS_BY_IATA[l.toIata];
          return a && b ? Math.round(routeSimulator.calculateDistance(a.lat, a.lng, b.lat, b.lng)) : 0;
        });
        const maxLegDistanceKm = Math.max(...legDistances);
        const avgDistanceKm = Math.round(legDistances.reduce((s, d) => s + d, 0) / legDistances.length);

        const requestedIds = settings.aircraftIds?.length
          ? settings.aircraftIds
          : settings.aircraftId
            ? [settings.aircraftId]
            : [];
        const assignedList = requestedIds
          .map(id => stateSnap.fleet.find(a => a.id === id))
          .filter((a): a is Aircraft => !!a);

        if (assignedList.some(a => a.range < maxLegDistanceKm)) return false;

        const avgCruise = assignedList.length > 0
          ? assignedList.reduce((s, a) => s + a.cruiseSpeed, 0) / assignedList.length
          : 840;
        const flightDurationHours = routeSimulator.calculateFlightDuration(avgDistanceKm, avgCruise);
        const refPrice = marketSimulator.calculateReferencePrice(avgDistanceKm, 'economy');
        const isInternational = finalWaypoints.some(code => {
          const ap = AIRPORTS_BY_IATA[code];
          return ap && ap.countryCode !== origin.countryCode;
        });
        const allCargo = assignedList.length > 0 && assignedList.every(a => a.category === 'cargo');
        const lockCheck = getRouteLockReason(
          origin,
          dest,
          maxLegDistanceKm,
          allCargo,
          stateSnap.playerLevel,
          stateSnap.isSandboxMode
        );
        if (lockCheck.locked) return false;

        const distanceKm = avgDistanceKm;
        const routeType = allCargo
          ? 'cargo'
          : isInternational ? 'international' : 'domestic';

        set((state) => {
          const routeId = generateId();
          const flightNumber = `${state.airline?.iataCode ?? 'AE'}${100 + state.routes.length * 2 + 1}`;
          const validIds = assignedList.map(a => a.id);
          const hasOperationalAc = assignedList.some(a => a.status !== 'maintenance' && a.status !== 'grounded');

          const newRoute: Route = {
            id: routeId,
            flightNumber,
            originIata,
            destIata,
            waypoints: finalWaypoints,
            isOneWay: itinerary.isOneWay,
            type: routeType,
            distanceKm,
            flightDurationHours,
            status: hasOperationalAc ? 'active' : 'suspended',
            assignedAircraftId: validIds[0] ?? null,
            assignedAircraftIds: validIds,
            frequencyPerWeek: settings.frequencyPerWeek,
            departureHour: Math.max(
              0,
              Math.min(23.75, Math.round(((settings.departureHour ?? assignedList[0]?.preferredDepartureHour ?? 7)) * 4) / 4)
            ),
            returnDepartureHour: settings.returnDepartureHour != null
              ? Math.max(0, Math.min(23.75, Math.round(settings.returnDepartureHour * 4) / 4))
              : (assignedList[0]?.preferredReturnHour ?? null),
            prices: settings.prices,
            referencePrice: refPrice,
            openedDate: state.gameDate,
            loadFactor: 0.70,
            economyLoadFactor: 0.72,
            businessLoadFactor: 0.60,
            firstLoadFactor: 0.50,
            dailyDemand: 250,
            monthlyRevenue: 0,
            monthlyExpenses: 0,
            monthlyProfit: 0,
            monthlyFuelCost: 0,
            monthlyAirportFees: 0,
            monthlyPassengers: 0,
            connectingPassengers: 0,
            competitorCount: state.competitors.filter(
              c => c.isActive && (c.routes.includes(`${originIata}-${destIata}`) || c.routes.includes(`${destIata}-${originIata}`))
            ).length,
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

          for (const acId of validIds) {
            const targetAc = state.fleet.find(a => a.id === acId);
            if (targetAc) {
              const existingIds = targetAc.assignedRouteIds?.length
                ? targetAc.assignedRouteIds
                : targetAc.assignedRouteId
                  ? [targetAc.assignedRouteId]
                  : [];
              const allRoutes = [...state.routes, newRoute];
              const nextIds = Array.from(new Set([...existingIds, routeId]));
              targetAc.assignedRouteIds = nextIds;
              targetAc.assignedRouteId = nextIds[0];
              targetAc.routeId = nextIds[0];
              targetAc.assignedRouteLabel = nextIds
                .map(id => {
                  const found = allRoutes.find(r => r.id === id);
                  return found ? `${found.originIata}→${found.destIata}` : '';
                })
                .filter(Boolean)
                .join(' · ');
              if (targetAc.status === 'idle') targetAc.status = 'active';
              targetAc.utilizationRate = aircraftManager.calculateUtilizationRate(targetAc, allRoutes);
            }
          }

          state.routes.push(newRoute);
          state.notifications.unshift({
            id: generateId(),
            timestamp: state.gameDate,
            type: 'info',
            title: 'New Route Launched',
            message: `${flightNumber}: ${finalWaypoints.join(' → ')} (${distanceKm.toLocaleString()} km avg leg, ${validIds.length} aircraft, ${settings.frequencyPerWeek}x/wk).`,
            read: false,
            category: 'route',
          });
          simulationEngine.evaluateLevels(state);
          evaluateRouteOpeningXp(state, origin, dest);
        });

        return true;
      },

      closeRoute(routeId) {
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (!route) return;
          const acIds = route.assignedAircraftIds?.length
            ? route.assignedAircraftIds
            : route.assignedAircraftId ? [route.assignedAircraftId] : [];
          state.routes = state.routes.filter(r => r.id !== routeId);
          for (const acId of acIds) {
            const ac = state.fleet.find(a => a.id === acId);
            if (ac) {
              const remaining = state.routes.filter(r =>
                (r.assignedAircraftIds ?? (r.assignedAircraftId ? [r.assignedAircraftId] : [])).includes(ac.id)
              );
              ac.assignedRouteIds = remaining.map(r => r.id);
              ac.assignedRouteId = remaining[0]?.id ?? null;
              ac.routeId = ac.assignedRouteId;
              if (remaining.length === 0) {
                ac.assignedRouteLabel = undefined;
                ac.utilizationRate = 0;
                if (ac.status === 'active') ac.status = 'idle';
              } else {
                ac.assignedRouteLabel = remaining.map(r => `${r.originIata}→${r.destIata}`).join(' · ');
                ac.utilizationRate = aircraftManager.calculateUtilizationRate(ac, state.routes);
              }
            }
          }
        });
      },

      suspendRoute(routeId) {
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (route) route.status = 'suspended';
        });
      },

      resumeRoute(routeId) {
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (!route) return;
          const acIds = route.assignedAircraftIds?.length
            ? route.assignedAircraftIds
            : route.assignedAircraftId ? [route.assignedAircraftId] : [];
          if (acIds.length === 0) return;

          let anyOperational = false;
          for (const acId of acIds) {
            const ac = state.fleet.find(a => a.id === acId);
            if (ac && ac.status !== 'maintenance' && ac.status !== 'grounded') {
              ac.status = 'active';
              anyOperational = true;
            }
          }
          if (anyOperational) route.status = 'active';
        });
      },

      updateTicketPrices(routeId, prices) {
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (route) {
            route.prices = prices;
          }
        });
      },

      updateFlightFrequency(routeId, frequencyPerWeek) {
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (!route) return;
          route.frequencyPerWeek = Math.max(1, Math.min(28, frequencyPerWeek));
          const acIds = route.assignedAircraftIds?.length
            ? route.assignedAircraftIds
            : route.assignedAircraftId ? [route.assignedAircraftId] : [];
          for (const acId of acIds) {
            const ac = state.fleet.find(a => a.id === acId);
            if (ac) {
              ac.utilizationRate = aircraftManager.calculateUtilizationRate(ac, state.routes);
            }
          }
        });
      },

      updateAircraftDepartureHour(aircraftId, departureHour) {
        get().updateAircraftSchedule(aircraftId, departureHour, undefined);
      },

      updateAircraftSchedule(aircraftId, departureHour, returnHour) {
        const cleanDep = Math.max(0, Math.min(23.75, Math.round(departureHour * 4) / 4));
        const cleanRet = returnHour === undefined
          ? undefined
          : returnHour === null
            ? null
            : Math.max(0, Math.min(23.75, Math.round(returnHour * 4) / 4));
        set((state) => {
          const ac = state.fleet.find(a => a.id === aircraftId);
          if (!ac) return;
          ac.preferredDepartureHour = cleanDep;
          if (cleanRet !== undefined) {
            ac.preferredReturnHour = cleanRet;
          }
          ac.customSchedule = true;
          if (ac.assignedRouteId) {
            const route = state.routes.find(r => r.id === ac.assignedRouteId);
            if (route) {
              const assignedIds = route.assignedAircraftIds ?? (route.assignedAircraftId ? [route.assignedAircraftId] : []);
              if (assignedIds.length <= 1) {
                route.departureHour = cleanDep;
                if (cleanRet !== undefined) route.returnDepartureHour = cleanRet;
              }
            }
          }
        });
      },

      updateAllAircraftSchedules(departureHour, returnHour) {
        const cleanDep = Math.max(0, Math.min(23.75, Math.round(departureHour * 4) / 4));
        const cleanRet = returnHour === undefined
          ? undefined
          : returnHour === null
            ? null
            : Math.max(0, Math.min(23.75, Math.round(returnHour * 4) / 4));
        set((state) => {
          for (const ac of state.fleet) {
            ac.preferredDepartureHour = cleanDep;
            if (cleanRet !== undefined) ac.preferredReturnHour = cleanRet;
            ac.customSchedule = false;
          }
          for (const r of state.routes) {
            r.departureHour = cleanDep;
            if (cleanRet !== undefined) r.returnDepartureHour = cleanRet;
          }
        });
      },

      updateDepartureHour(routeId, departureHour) {
        const cleanHour = Math.max(0, Math.min(23.75, Math.round(departureHour * 4) / 4));
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (route) {
            route.departureHour = cleanHour;
            const assignedIds = route.assignedAircraftIds ?? (route.assignedAircraftId ? [route.assignedAircraftId] : []);
            for (const acId of assignedIds) {
              const ac = state.fleet.find(a => a.id === acId);
              if (ac && !ac.customSchedule) ac.preferredDepartureHour = cleanHour;
            }
          }
        });
      },

      updateReturnDepartureHour(routeId, returnHour) {
        const cleanRet = returnHour === null
          ? null
          : Math.max(0, Math.min(23.75, Math.round(returnHour * 4) / 4));
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (route) {
            route.returnDepartureHour = cleanRet;
            const assignedIds = route.assignedAircraftIds ?? (route.assignedAircraftId ? [route.assignedAircraftId] : []);
            for (const acId of assignedIds) {
              const ac = state.fleet.find(a => a.id === acId);
              if (ac && !ac.customSchedule) ac.preferredReturnHour = cleanRet;
            }
          }
        });
      },

      updateFlightNumberTime(routeId, flightNumber, departureHour) {
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (!route) return;
          if (!route.flightOverrides) route.flightOverrides = {};
          if (departureHour === null) {
            delete route.flightOverrides[flightNumber];
          } else {
            const cleanHour = Math.max(0, Math.min(23.75, Math.round(departureHour * 4) / 4));
            route.flightOverrides[flightNumber] = cleanHour;
          }
        });
      },

      clearFlightOverrides(routeId) {
        set((state) => {
          const route = state.routes.find(r => r.id === routeId);
          if (route) route.flightOverrides = {};
        });
      },

      openSecondaryHub(iata) {
        const snap = get();
        if (!isFeatureUnlocked('hub_management', snap.playerLevel, snap.isSandboxMode)) return false;
        const airport = AIRPORTS_BY_IATA[iata];
        if (!airport || snap.hubs.some(h => h.iata === iata)) return false;

        const maxHubsMap = {
          startup: GAME_CONFIG.maxHubsStartup,
          regional: GAME_CONFIG.maxHubsRegional,
          national: GAME_CONFIG.maxHubsNational,
          international: GAME_CONFIG.maxHubsInternational,
          global: GAME_CONFIG.maxHubsGlobal,
        };
        if (snap.hubs.length >= maxHubsMap[snap.gameStage]) return false;

        const setupFee = airport.size === 'mega' ? 12_000_000 : airport.size === 'large' ? 6_000_000 : 2_500_000;
        if (snap.cash < setupFee) return false;

        set((state) => {
          state.cash -= setupFee;
          state.hubs.push({
            iata,
            isPrimary: false,
            establishedAt: state.gameDate,
            leasedSlots: 12,
            monthlyHubCost: Math.round(airport.fees.terminal * 12),
            groundHandlingLevel: 1,
            transitPassengersMonthly: 0,
          });
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'hub_expansion',
            amount: -setupFee,
            description: `Opened secondary hub at ${airport.name} (${iata})`,
          });
          state.notifications.unshift({
            id: generateId(),
            timestamp: state.gameDate,
            type: 'success',
            title: `Secondary Hub Opened: ${iata}`,
            message: `${airport.city} is now a secondary hub, lowering handling fees and boosting transit traffic!`,
            read: false,
            category: 'route',
          });
          simulationEngine.evaluateLevels(state);
          grantUniqueObjectiveXp(state, `hub:open:${iata}`, XP_REWARDS.hubExpansion, `Opened hub ${iata}`);
        });
        return true;
      },

      closeSecondaryHub(iata) {
        set((state) => {
          const target = state.hubs.find(h => h.iata === iata);
          if (!target || target.isPrimary) return;
          state.hubs = state.hubs.filter(h => h.iata !== iata);
        });
      },

      upgradeGroundHandling(iata) {
        const snap = get();
        if (!isFeatureUnlocked('hub_management', snap.playerLevel, snap.isSandboxMode)) return false;
        const hub = snap.hubs.find(h => h.iata === iata);
        if (!hub || hub.groundHandlingLevel >= 3) return false;
        const cost = hub.groundHandlingLevel === 1 ? 1_500_000 : 3_500_000;
        if (snap.cash < cost) return false;

        set((state) => {
          const target = state.hubs.find(h => h.iata === iata);
          if (!target) return;
          state.cash -= cost;
          target.groundHandlingLevel = (target.groundHandlingLevel + 1) as 1 | 2 | 3;
          target.monthlyHubCost = Math.round(target.monthlyHubCost * 1.25);
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'hub_expansion',
            amount: -cost,
            description: `Upgraded ground handling at ${iata} to Level ${target.groundHandlingLevel}`,
          });
          grantUniqueObjectiveXp(
            state,
            `hub:gh:${iata}:${target.groundHandlingLevel}`,
            XP_REWARDS.hubExpansion,
            `Upgraded hub handling at ${iata}`
          );
        });
        return true;
      },

      buyHubSlots(iata, count) {
        const snap = get();
        if (!isFeatureUnlocked('hub_management', snap.playerLevel, snap.isSandboxMode)) return false;
        const airport = AIRPORTS_BY_IATA[iata];
        const hub = snap.hubs.find(h => h.iata === iata);
        if (!airport || !hub) return false;
        const costPerSlot = airport.size === 'mega' ? 450_000 : 200_000;
        const totalCost = costPerSlot * count;
        if (snap.cash < totalCost) return false;

        set((state) => {
          const target = state.hubs.find(h => h.iata === iata);
          if (!target) return;
          state.cash -= totalCost;
          target.leasedSlots += count;
          target.monthlyHubCost += count * 8_000;
        });
        return true;
      },

      signCodeshare(competitorId) {
        const snap = get();
        if (!isFeatureUnlocked('codeshare', snap.playerLevel, snap.isSandboxMode)) return false;
        if (snap.codesharePartners.includes(competitorId)) return false;
        const comp = snap.competitors.find(c => c.id === competitorId && c.isActive);
        if (!comp) return false;

        set((state) => {
          state.codesharePartners.push(competitorId);
          state.notifications.unshift({
            id: generateId(),
            timestamp: state.gameDate,
            type: 'success',
            title: `Codeshare Signed: ${comp.name}`,
            message: `Connecting passenger demand boosted across your network.`,
            read: false,
            category: 'competitor',
          });
          grantUniqueObjectiveXp(
            state,
            `codeshare:${competitorId}`,
            XP_REWARDS.codeshareSigned,
            `Codeshare with ${comp.name}`
          );
        });
        return true;
      },

      cancelCodeshare(competitorId) {
        set((state) => {
          state.codesharePartners = state.codesharePartners.filter(id => id !== competitorId);
        });
      },

      joinAlliance(allianceName) {
        const snap = get();
        if (!isFeatureUnlocked('alliance', snap.playerLevel, snap.isSandboxMode)) return false;
        set((state) => {
          state.allianceName = allianceName;
          state.notifications.unshift({
            id: generateId(),
            timestamp: state.gameDate,
            type: 'success',
            title: `Joined ${allianceName}`,
            message: `International route demand and alliance feeder traffic increased by +5%.`,
            read: false,
            category: 'competitor',
          });
          grantUniqueObjectiveXp(state, 'alliance:joined', XP_REWARDS.allianceJoined, `Joined ${allianceName}`);
        });
        return true;
      },

      leaveAlliance() {
        set((state) => {
          state.allianceName = null;
        });
      },

      foundSubsidiary(name, focus) {
        const snap = get();
        if (!isFeatureUnlocked('subsidiaries', snap.playerLevel, snap.isSandboxMode)) return false;
        const cleanName = name.trim();
        if (cleanName.length < 3) return false;
        const setupCost = 25_000_000;
        if (snap.cash < setupCost) return false;

        const monthlyContribution = focus === 'cargo' ? 2_400_000 : focus === 'low_cost' ? 1_900_000 : 1_400_000;
        set((state) => {
          state.cash -= setupCost;
          const subId = generateId();
          state.subsidiaries.push({
            id: subId,
            name: cleanName,
            focus,
            foundedDate: state.gameDate,
            monthlyContribution,
          });
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'hub_expansion',
            amount: -setupCost,
            description: `Founded subsidiary: ${cleanName} (${focus})`,
          });
          grantUniqueObjectiveXp(
            state,
            `sub:${state.subsidiaries.length}`,
            XP_REWARDS.subsidiaryFounded,
            `Founded subsidiary ${cleanName}`
          );
        });
        return true;
      },

      dismissLevelUp(id) {
        set((state) => {
          state.pendingLevelUps = state.pendingLevelUps.filter(ev => ev.id !== id);
        });
      },

      dismissRouteCoverageAlerts() {
        set((state) => {
          state.routeCoverageAlerts = [];
        });
      },

      dismissScenarioPopup() {
        set((state) => {
          state.pendingScenarioPopup = null;
        });
      },

      takeLoan(amount, interestRate, termMonths) {
        set((state) => {
          const monthlyPayment = financialEngine.calculateLoanPayment(amount, interestRate, termMonths);
          const loan: Loan = {
            id: generateId(),
            lender: amount >= 50_000_000 ? 'Global Aviation Capital' : 'SkyBank Commercial',
            originalAmount: amount,
            remainingBalance: amount,
            interestRate,
            termMonths,
            remainingMonths: termMonths,
            monthlyPayment,
            startDate: state.gameDate,
          };
          state.loans.push(loan);
          state.cash += amount;
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'loan_received',
            amount,
            description: `Loan approved: $${(amount / 1e6).toFixed(1)}M @ ${(interestRate * 100).toFixed(1)}% (${termMonths}m)`,
          });
          state.notifications.unshift({
            id: generateId(),
            timestamp: state.gameDate,
            type: 'info',
            title: 'Financing Secured',
            message: `Received $${(amount / 1e6).toFixed(2)}M loan. Monthly payment: $${Math.round(monthlyPayment).toLocaleString()}.`,
            read: false,
            category: 'finance',
          });
        });
      },

      purchaseFuelHedge(days, coveragePct) {
        const snap = get();
        if (snap.fuelHedge) return false;
        const fee = Math.round((days === 30 ? 350_000 : days === 60 ? 620_000 : 880_000) * (coveragePct === 0.8 ? 1.35 : 1));
        if (snap.cash < fee) return false;
        const lockedPrice = Math.round(snap.fuelPrice * 1000) / 1000;

        set((state) => {
          state.cash -= fee;
          state.fuelHedge = {
            id: generateId(),
            lockedPricePerLiter: lockedPrice,
            coveragePct,
            daysRemaining: days,
            totalDays: days,
            totalSaved: 0,
          };
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'other',
            amount: -fee,
            description: `Fuel Hedge Contract (${days}d · ${Math.round(coveragePct * 100)}% @ $${lockedPrice.toFixed(2)}/L)`,
          });
          state.notifications.unshift({
            id: generateId(),
            timestamp: state.gameDate,
            type: 'success',
            title: 'Fuel Hedging Aktif',
            message: `Harga avtur dikunci di $${lockedPrice.toFixed(2)}/L untuk ${Math.round(coveragePct * 100)}% konsumsi selama ${days} hari.`,
            read: false,
            category: 'finance',
          });
        });
        return true;
      },

      acceptCharterContract(contractId, aircraftId) {
        const snap = get();
        const contract = (snap.charterOffers ?? []).find(c => c.id === contractId);
        const ac = snap.fleet.find(a => a.id === aircraftId);
        if (!contract || !ac) return false;
        if (ac.status !== 'idle' || ac.assignedRouteId || (ac.assignedRouteIds?.length ?? 0) > 0) return false;
        if (ac.range < contract.distanceKm || ac.totalSeats < contract.minSeats) return false;

        set((state) => {
          state.charterOffers = (state.charterOffers ?? []).filter(c => c.id !== contractId);
          if (!state.activeCharters) state.activeCharters = [];
          state.activeCharters.push({
            contract,
            aircraftId: ac.id,
            aircraftReg: ac.registration,
            daysRemaining: contract.durationDays,
          });
          const targetAc = state.fleet.find(a => a.id === ac.id);
          if (targetAc) {
            targetAc.status = 'active';
            targetAc.assignedRouteLabel = `CHARTER: ${contract.originIata}↔${contract.destIata}`;
          }
          state.notifications.unshift({
            id: generateId(),
            timestamp: state.gameDate,
            type: 'info',
            title: 'Kontrak Charter Dimulai',
            message: `${ac.registration} bertugas menjalankan ${contract.titleId} selama ${contract.durationDays} hari.`,
            read: false,
            category: 'route',
          });
        });
        return true;
      },

      refreshCharterOffers() {
        set((state) => {
          state.charterOffers = generateCharterContracts(state.hubs, state.playerLevel, state.isSandboxMode, 3);
        });
      },

      upgradeFfpTier() {
        const snap = get();
        if (!snap.airline) return false;
        const cur = snap.airline.ffpTier ?? 0;
        if (cur >= 3) return false;
        const cost = cur === 0 ? 1_200_000 : cur === 1 ? 3_500_000 : 8_000_000;
        if (snap.cash < cost) return false;

        set((state) => {
          if (!state.airline) return;
          const next = ((state.airline.ffpTier ?? 0) + 1) as 0 | 1 | 2 | 3;
          state.cash -= cost;
          state.airline.ffpTier = next;
          state.airline.loyaltyScore = Math.min(100, state.airline.loyaltyScore + 8);
          state.airline.reputation = Math.min(100, state.airline.reputation + 2);
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'other',
            amount: -cost,
            description: `Frequent Flyer Program Upgrade (Tier ${next})`,
          });
        });
        return true;
      },

      buildVipLounge(hubIata) {
        const snap = get();
        if (!snap.airline) return false;
        if (snap.airline.vipLoungeHubs?.includes(hubIata)) return false;
        const cost = 2_800_000;
        if (snap.cash < cost) return false;

        set((state) => {
          if (!state.airline) return;
          state.cash -= cost;
          state.airline.vipLoungeHubs = [...(state.airline.vipLoungeHubs ?? []), hubIata];
          state.airline.reputation = Math.min(100, state.airline.reputation + 3);
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'other',
            amount: -cost,
            description: `Build VIP Passenger Lounge @ ${hubIata}`,
          });
        });
        return true;
      },

      upgradeAircraftWifiIfe(aircraftId) {
        const snap = get();
        const ac = snap.fleet.find(a => a.id === aircraftId);
        if (!ac || ac.hasWifiAndIfe) return false;
        const cost = Math.max(180_000, Math.round(ac.totalSeats * 1_800));
        if (snap.cash < cost) return false;

        set((state) => {
          const target = state.fleet.find(a => a.id === aircraftId);
          if (!target) return;
          state.cash -= cost;
          target.hasWifiAndIfe = true;
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'other',
            amount: -cost,
            description: `Cabin Wi-Fi & IFE Retrofit (${target.registration})`,
          });
        });
        return true;
      },

      renameAircraftNickname(aircraftId, nickname) {
        set((state) => {
          const target = state.fleet.find(a => a.id === aircraftId);
          if (target) target.nickname = nickname.trim().slice(0, 32) || undefined;
        });
      },

      toggleAircraftStandbyReserve(aircraftId) {
        set((state) => {
          const target = state.fleet.find(a => a.id === aircraftId);
          if (target) target.isStandbyReserve = !target.isStandbyReserve;
        });
      },

      setAllIdleAsStandbyReserve(enable) {
        set((state) => {
          for (const ac of state.fleet) {
            if (ac.status === 'idle' && !ac.assignedRouteId && !(ac.assignedRouteIds?.length)) {
              ac.isStandbyReserve = enable;
            }
          }
        });
      },

      launchRoutePromo(routeId) {
        const snap = get();
        const route = snap.routes.find(r => r.id === routeId);
        if (!route || (route.promoDaysRemaining ?? 0) > 0) return false;
        const cost = route.type === 'international' ? 350_000 : 150_000;
        if (snap.cash < cost) return false;

        set((state) => {
          const target = state.routes.find(r => r.id === routeId);
          if (!target) return;
          state.cash -= cost;
          target.promoDaysRemaining = 14;
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'other',
            amount: -cost,
            description: `14-Day Route Flash Promo (${target.originIata}↔${target.destIata})`,
          });
        });
        return true;
      },

      setRoutePricingStrategy(routeId, strategy) {
        set((state) => {
          const target = state.routes.find(r => r.id === routeId);
          if (target) target.pricingStrategy = strategy;
        });
      },

      hireCrew(role, count) {
        const snap = get();
        if (!snap.airline || count <= 0) return false;
        const hiringCost = role === 'pilots' ? count * 28_000 : count * 9_500;
        if (snap.cash < hiringCost) return false;

        set((state) => {
          if (!state.airline) return;
          state.cash -= hiringCost;
          state.airline.staff[role] += count;
          state.airline.staff.monthlyPayroll += role === 'pilots' ? count * 9_500 : count * 3_400;
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'other',
            amount: -hiringCost,
            description: `Recruited ${count} ${role === 'pilots' ? 'Pilots' : 'Cabin Crew'}`,
          });
        });
        return true;
      },

      upgradeCrewTraining() {
        const snap = get();
        if (!snap.airline) return false;
        const cur = snap.airline.staff.crewTrainingLevel ?? 0;
        if (cur >= 3) return false;
        const cost = cur === 0 ? 450_000 : cur === 1 ? 1_200_000 : 2_800_000;
        if (snap.cash < cost) return false;

        set((state) => {
          if (!state.airline) return;
          const next = ((state.airline.staff.crewTrainingLevel ?? 0) + 1) as 0 | 1 | 2 | 3;
          state.cash -= cost;
          state.airline.staff.crewTrainingLevel = next;
          state.airline.reputation = Math.min(100, state.airline.reputation + 2);
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'other',
            amount: -cost,
            description: `Crew & Simulator Training Upgrade (Tier ${next})`,
          });
        });
        return true;
      },

      reconfigureAircraftCabin(aircraftId, economy, business, first) {
        const snap = get();
        const ac = snap.fleet.find(a => a.id === aircraftId);
        if (!ac || ac.category === 'cargo') return false;
        const model = AIRCRAFT_MODELS_BY_ID[ac.modelId];
        const maxSeats = model?.maxSeats ?? ac.totalSeats;
        const weightedEquiv = economy + business * 2 + first * 3.5;
        if (economy < 0 || business < 0 || first < 0 || weightedEquiv > maxSeats * 1.15) return false;
        const total = economy + business + first;
        if (total <= 0) return false;
        const cost = 65_000;
        if (snap.cash < cost) return false;

        set((state) => {
          const target = state.fleet.find(a => a.id === aircraftId);
          if (!target) return;
          state.cash -= cost;
          applyCabinToAircraft(target, [
            { class: 'economy', seats: economy, priceMultiplier: 1 },
            { class: 'business', seats: business, priceMultiplier: 2.5 },
            { class: 'first', seats: first, priceMultiplier: 5 },
          ]);
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'other',
            amount: -cost,
            description: `Cabin Seat Reconfiguration (${target.registration}: ${economy}Y/${business}J/${first}F)`,
          });
        });
        return true;
      },

      updateAirlineLivery(primaryColor, accentColor, pattern) {
        set((state) => {
          if (!state.airline) return;
          state.airline.logoColor = primaryColor;
          state.airline.liveryAccentColor = accentColor;
          state.airline.liveryPattern = pattern;
        });
      },

      repayLoan(loanId, amount) {
        const snap = get();
        const loan = snap.loans.find(l => l.id === loanId);
        if (!loan || snap.cash < amount || amount <= 0) return false;

        set((state) => {
          const target = state.loans.find(l => l.id === loanId);
          if (!target) return;
          const pay = Math.min(amount, target.remainingBalance);
          state.cash -= pay;
          target.remainingBalance -= pay;
          state.transactions.unshift({
            id: generateId(),
            date: state.gameDate,
            type: 'loan_repayment',
            amount: -pay,
            description: `Loan principal repayment (${target.lender})`,
          });
          if (target.remainingBalance <= 1) {
            state.loans = state.loans.filter(l => l.id !== loanId);
            if (state.loans.length === 0) {
              const debtAch = state.achievements.find(a => a.id === 'debt_free');
              if (debtAch && !debtAch.unlocked) {
                debtAch.unlocked = true;
                debtAch.progress = 1;
                debtAch.unlockedAt = state.gameDate;
              }
            }
            state.notifications.unshift({
              id: generateId(),
              timestamp: state.gameDate,
              type: 'success',
              title: 'Loan Paid Off!',
              message: `Your loan with ${target.lender} has been fully repaid.`,
              read: false,
              category: 'finance',
            });
          }
        });
        return true;
      },

      addTransaction(tx) {
        set((state) => {
          state.transactions.unshift({ ...tx, id: generateId() });
        });
      },

      addNotification(n) {
        set((state) => {
          state.notifications.unshift({
            ...n,
            id: generateId(),
            timestamp: state.gameDate,
            read: false,
          });
        });
      },

      dismissNotification(id) {
        set((state) => {
          state.notifications = state.notifications.filter(n => n.id !== id);
        });
      },

      markNotificationRead(id) {
        set((state) => {
          const n = state.notifications.find(item => item.id === id);
          if (n) n.read = true;
        });
      },

      markAllNotificationsRead() {
        set((state) => {
          state.notifications.forEach(n => { n.read = true; });
        });
      },

      getCompanyValue() {
        const s = get();
        return financialEngine.calculateCompanyValuation(
          s.cash,
          s.fleet,
          s.routes,
          s.loans,
          s.monthlyReports
        );
      },

      getFleetUtilization() {
        const { fleet } = get();
        if (fleet.length === 0) return 0;
        return fleet.reduce((sum, a) => sum + a.utilizationRate, 0) / fleet.length / 100;
      },
    })),
    {
      name: 'airline-empire-game',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        airline: state.airline,
        difficulty: state.difficulty,
        fleet: state.fleet,
        routes: state.routes,
        hubs: state.hubs,
        competitors: state.competitors,
        gameDate: state.gameDate,
        startDate: state.startDate,
        gameSpeed: state.gameSpeed,
        isBankrupt: state.isBankrupt,
        gameStage: state.gameStage,
        currentLevel: state.currentLevel,
        completedLevels: state.completedLevels,
        playerLevel: state.playerLevel,
        playerXp: state.playerXp,
        totalXpEarned: state.totalXpEarned,
        xpProgress: state.xpProgress,
        isSandboxMode: state.isSandboxMode,
        codesharePartners: state.codesharePartners,
        allianceName: state.allianceName,
        subsidiaries: state.subsidiaries,
        cash: state.cash,
        loans: state.loans,
        transactions: state.transactions.slice(0, 120),
        monthlyReports: state.monthlyReports,
        currentMonthAccumulator: state.currentMonthAccumulator,
        notifications: state.notifications.slice(0, 50),
        events: state.events.slice(-40),
        fuelPrice: state.fuelPrice,
        economyIndex: state.economyIndex,
        autoMaintenance: state.autoMaintenance,
        autoMaintenanceThreshold: state.autoMaintenanceThreshold,
        achievements: state.achievements,
        totalPassengersAllTime: state.totalPassengersAllTime,
        totalFlightsAllTime: state.totalFlightsAllTime,
      }),
    }
  )
);
