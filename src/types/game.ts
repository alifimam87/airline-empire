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
export type DifficultyLevel = 'easy' | 'normal' | 'hard';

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
  cash: number;
  loans: Loan[];
  transactions: Transaction[];
  monthlyReports: FinancialReport[];
  currentMonthAccumulator: MonthlyAccumulator;
  notifications: GameNotification[];
  events: GameEvent[];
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
