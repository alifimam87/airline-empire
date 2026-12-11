// =============================================================================
// AIRLINE EMPIRE — Game State & Simulation Types
// =============================================================================

import type {
  Airline,
  Aircraft,
  Route,
  Airport,
  PlayerHub,
  Competitor,
  Loan,
  Transaction,
  FinancialReport,
  GameNotification,
  GameEvent,
  MarketDemand,
  Achievement,
  GameStage,
  ISODateString,
} from './index';

export type GameSpeed = 1 | 2 | 4 | 8;
export type DifficultyLevel = 'easy' | 'normal' | 'hard' | 'sandbox';

export type ProgressionFeatureKey =
  | 'medium_aircraft'
  | 'international_ops'
  | 'hub_management'
  | 'widebody_aircraft'
  | 'codeshare'
  | 'alliance'
  | 'intercontinental_ops'
  | 'cargo_ops'
  | 'subsidiaries'
  | 'aviation_empire';

export interface ProgressionMilestone {
  level: number;
  feature: ProgressionFeatureKey;
  title: string;
  titleId: string;
  description: string;
  descriptionId: string;
}

export interface XpProgressTracker {
  peakFleetCount: number;
  peakSeatCapacity: number;
  rewardedRoutePairs: string[];
  rewardedDestinations: string[];
  rewardedCountries: string[];
  rewardedObjectives: string[];
}

export interface LevelUpEvent {
  id: string;
  previousLevel: number;
  newLevel: number;
  xpGained: number;
  reason: string;
  unlockedMilestones: ProgressionMilestone[];
  timestamp: string;
}

export interface DailyReportEntry {
  date: ISODateString;
  revenue: number;
  expenses: number;
  profit: number;
  passengers: number;
}

export interface ActiveWorldScenario {
  scenarioId: string;
  category: string;
  severity: 'positive' | 'warning' | 'negative';
  titleId: string;
  titleEn: string;
  descriptionId: string;
  descriptionEn: string;
  demandMultiplier: number;
  fuelMultiplier: number;
  costMultiplier: number;
  daysRemaining: number;
  totalDays: number;
  startedAt: ISODateString;
}

export interface RouteCoverageAlert {
  routeId: string;
  flightNumber: string;
  originIata: string;
  destIata: string;
  distanceKm: number;
  reason: 'maintenance' | 'grounded' | 'unassigned';
  affectedRegistrations: string[];
}

export interface FuelHedgeContract {
  id: string;
  lockedPricePerLiter: number;
  coveragePct: number; // e.g. 0.5 or 0.8
  daysRemaining: number;
  totalDays: number;
  totalSaved: number;
}

export interface CharterContract {
  id: string;
  titleId: string;
  titleEn: string;
  category: 'pilgrimage' | 'corporate' | 'cargo' | 'sports' | 'tourism';
  originIata: string;
  destIata: string;
  distanceKm: number;
  minSeats: number;
  durationDays: number;
  payout: number;
  reputationBonus: number;
  expiresInDays: number;
}

export interface ActiveCharterContract {
  contract: CharterContract;
  aircraftId: string;
  aircraftReg: string;
  daysRemaining: number;
}

export interface AirlineSubsidiary {
  id: string;
  name: string;
  focus: 'regional' | 'low_cost' | 'cargo';
  foundedDate: string;
  monthlyContribution: number;
}

export interface MonthlyAccumulator {
  monthKey: string;
  passengerRevenue: number;
  cargoRevenue: number;
  ancillaryRevenue: number;
  fuelExpense: number;
  maintenanceExpense: number;
  airportExpense: number;
  leasingExpense: number;
  salariesExpense: number;
  interestExpense: number;
  taxExpense: number;
  otherExpense: number;
  passengersCarried: number;
  flightsOperated: number;
}

export interface GameState {
  airline: Airline | null;
  difficulty: DifficultyLevel;
  fleet: Aircraft[];
  routes: Route[];
  hubs: PlayerHub[];
  airports: Airport[];
  competitors: Competitor[];
  gameDate: ISODateString;
  startDate: ISODateString;
  gameSpeed: GameSpeed;
  isPaused: boolean;
  isRunning: boolean;
  isBankrupt: boolean;
  gameStage: GameStage;
  currentLevel: number;
  completedLevels: number[];
  playerLevel: number;
  playerXp: number;
  totalXpEarned: number;
  xpProgress: XpProgressTracker;
  pendingLevelUps: LevelUpEvent[];
  isSandboxMode: boolean;
  codesharePartners: string[];
  allianceName: string | null;
  subsidiaries: AirlineSubsidiary[];
  cash: number;
  loans: Loan[];
  transactions: Transaction[];
  monthlyReports: FinancialReport[];
  dailyReports?: DailyReportEntry[];
  currentMonthAccumulator: MonthlyAccumulator;
  notifications: GameNotification[];
  events: GameEvent[];
  activeScenario?: ActiveWorldScenario | null;
  pendingScenarioPopup?: ActiveWorldScenario | null;
  daysSinceLastScenario?: number;
  routeCoverageAlerts?: RouteCoverageAlert[];
  fuelHedge?: FuelHedgeContract | null;
  charterOffers?: CharterContract[];
  activeCharters?: ActiveCharterContract[];
  fuelPrice: number;         // USD per liter
  economyIndex: number;      // 0.7 - 1.3 (1.0 = normal)
  autoMaintenance: boolean;
  autoMaintenanceThreshold: number; // 0.50 - 0.85
  marketDemands: Record<string, MarketDemand>;
  achievements: Achievement[];
  totalPassengersAllTime: number;
  totalFlightsAllTime: number;
}

export interface SimulationConfig {
  difficulty: DifficultyLevel;
  baseDemandMultiplier: number;
  competitorAggressiveness: number;
  fuelCostMultiplier: number;
  maintenanceCostMultiplier: number;
  loanInterestMultiplier: number;
}
