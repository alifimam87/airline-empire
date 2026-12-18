// =============================================================================
// AIRLINE EMPIRE — Unified Core TypeScript Types
// =============================================================================

export type UUID = string;
export type ISODateString = string;
export type ICAO = string;
export type IATA = string;

// ---------------------------------------------------------------------------
// Aircraft
// ---------------------------------------------------------------------------

export type AircraftCategory =
  | 'regional'
  | 'narrow-body'
  | 'wide-body'
  | 'long-haul'
  | 'cargo';

export type AircraftStatus = 'active' | 'maintenance' | 'idle' | 'grounded';
export type AircraftOwnership = 'owned' | 'leased';
export type CabinClass = 'economy' | 'business' | 'first';
export type MaintenanceLevel = 'line' | 'heavy' | 'overhaul';

export interface DefaultSeats {
  economy: number;
  business: number;
  first: number;
}

export interface AircraftModel {
  id: string;
  manufacturer: string;
  model: string;
  fullName: string;
  category: AircraftCategory;
  maxSeats: number;
  defaultSeats: DefaultSeats;
  range: number;             // km
  cruiseSpeed: number;       // km/h
  fuelBurn: number;          // kg per flight hour
  maxFuelCapacity: number;   // kg
  MTOW: number;              // tonnes
  wingspan: number;          // meters
  introduced: number;        // year
  price: number;             // USD new list price
  usedPrice: number;         // USD used (~10yr old)
  monthlyLease: number;      // USD per month
  maintenanceCost: number;   // USD per flight hour
  cargoPay: number;          // tonnes
  minRunwayLength: number;   // meters
  imageUrl?: string;
  description: string;
}

export interface CabinConfig {
  class: CabinClass;
  seats: number;
  priceMultiplier: number;
  pitch?: number;
}

export interface MaintenanceRecord {
  id: UUID;
  date: ISODateString;
  type: MaintenanceLevel | 'scheduled' | 'unscheduled';
  cost: number;
  description: string;
}

export interface Aircraft {
  id: UUID;
  modelId: string;
  modelName: string;
  manufacturer: string;
  category: AircraftCategory;
  registration: string;
  ownership: AircraftOwnership;
  status: AircraftStatus;
  isUsed?: boolean;

  // Acquisition & Lease
  purchasedAt: ISODateString;
  purchasePrice: number;
  currentValue: number;
  monthlyLeaseCost: number;
  leaseEndDate?: ISODateString;

  // Performance & Specs (cached from model)
  range: number;
  cruiseSpeed: number;
  fuelBurn: number;          // kg/hr
  maintenanceCostPerHour: number;
  cargoCapacity: number;     // tonnes
  minRunwayLength: number;

  // Cabin
  cabinConfig: CabinConfig[];
  totalSeats: number;
  economySeats: number;
  businessSeats: number;
  firstSeats: number;

  // Operations & Health
  ageYears: number;
  totalFlightHours: number;
  utilizationRate: number;   // 0 - 100 (%)
  condition: number;         // 0.0 - 1.0 (1.0 = 100%)
  maintenanceDueDate: ISODateString;
  maintenanceDaysRemaining: number;
  maintenanceHistory: MaintenanceRecord[];
  totalMaintenanceCost: number;
  totalRevenueGenerated: number;
  totalFuelCost: number;

  // Assignment & Scheduling
  routeId: UUID | null;
  assignedRouteId: UUID | null;
  assignedRouteIds?: UUID[];
  temporarySubstituteRouteIds?: UUID[];
  assignedRouteLabel?: string;
  preferredDepartureHour?: number; // 0..23.75 (default 7 = 07:00)
  preferredReturnHour?: number | null; // Optional fixed return departure hour (null = quickest turnaround)
  customSchedule?: boolean; // True when aircraft has independent departure/return schedule override
  nickname?: string;
  hasWifiAndIfe?: boolean;
  isStandbyReserve?: boolean;
  rotation?: {
    waypoints: IATA[];
    routeIds: UUID[];
  };
}

// ---------------------------------------------------------------------------
// Airport & Hubs
// ---------------------------------------------------------------------------

export type AirportSize = 'small' | 'medium' | 'large' | 'mega';
export type Continent =
  | 'North America'
  | 'Europe'
  | 'Asia'
  | 'Middle East'
  | 'Africa'
  | 'South America'
  | 'Oceania'
  | 'Southeast Asia';

export interface AirportFees {
  landing: number;
  terminal: number;
  handling: number;
}

export interface Airport {
  icao: ICAO;
  iata: IATA;
  name: string;
  city: string;
  country: string;
  countryCode: string;
  continent: Continent;
  lat: number;
  lng: number;
  elevation: number;
  timezone: string;
  runways: number;
  maxCapacity: number;
  slots: number;
  fees: AirportFees;
  hub: boolean;
  size: AirportSize;
  population: number;
  gdpPerCapita: number;
}

export interface PlayerHub {
  iata: IATA;
  isPrimary: boolean;
  establishedAt: ISODateString;
  leasedSlots: number;
  monthlyHubCost: number;
  groundHandlingLevel: 1 | 2 | 3; // 1 = basic, 2 = standard, 3 = priority
  transitPassengersMonthly: number;
}

// ---------------------------------------------------------------------------
// Routes & Flights
// ---------------------------------------------------------------------------

export type RouteStatus = 'active' | 'suspended' | 'planning';
export type RouteType = 'domestic' | 'international' | 'cargo';
export type RoutePricingStrategy = 'manual' | 'undercut' | 'match_market' | 'premium_yield';

export interface TicketPrices {
  economy: number;
  business: number;
  first: number;
}

export interface RouteSettings {
  aircraftId?: UUID | null;
  aircraftIds?: UUID[];
  frequencyPerWeek: number;
  departureHour?: number;
  returnDepartureHour?: number | null;
  prices: TicketPrices;
  waypoints?: IATA[];
  isOneWay?: boolean;
}

export interface RouteStats {
  totalFlights: number;
  totalPassengers: number;
  totalCargoTonnes: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  onTimeRate: number;
  delayedFlights: number;
  cancelledFlights: number;
  co2Tonnes: number;
}

export interface RouteHistoryPoint {
  month: string;
  loadFactor: number;
  revenue: number;
  expenses: number;
  profit: number;
}

export interface Route {
  id: UUID;
  flightNumber: string;
  originIata: IATA;
  destIata: IATA;
  waypoints?: IATA[]; // Full ordered cycle e.g. ['CGK','DPS','LOP','CGK'] or ['CGK','SUB'] (if SUB is a hub)
  isOneWay?: boolean; // True only when terminating at another player hub
  type: RouteType;
  distanceKm: number;
  flightDurationHours: number;
  status: RouteStatus;
  assignedAircraftId: UUID | null;
  assignedAircraftIds: UUID[];
  frequencyPerWeek: number;
  departureHour: number;
  returnDepartureHour?: number | null;
  promoDaysRemaining?: number;
  pricingStrategy?: RoutePricingStrategy;
  flightOverrides?: Record<string, number>; // flightNumber (e.g. 'BT1011A', 'BT1012A') -> custom departHour
  prices: TicketPrices;
  cabinOverrides?: Record<string, CabinConfig[]>; // modelId -> route-specific seat layout
  referencePrice: number;
  openedDate: ISODateString;

  // Live / Rolling 30-day metrics
  loadFactor: number;            // 0 - 1
  economyLoadFactor: number;     // 0 - 1
  businessLoadFactor: number;    // 0 - 1
  firstLoadFactor: number;       // 0 - 1
  dailyDemand: number;
  monthlyRevenue: number;
  monthlyExpenses: number;
  monthlyProfit: number;
  monthlyFuelCost: number;
  monthlyAirportFees: number;
  monthlyPassengers: number;
  connectingPassengers: number;
  competitorCount: number;

  stats: RouteStats;
  history: RouteHistoryPoint[];
}

export type FlightStatus = 'scheduled' | 'on_time' | 'delayed' | 'cancelled';

export interface Flight {
  id: UUID;
  routeId: UUID;
  aircraftId: UUID;
  originIata: IATA;
  destIata: IATA;
  distanceKm: number;
  durationHours: number;
  departureHour: number;
  status: FlightStatus;
  delayMinutes: number;
  passengers: number;
  cargoTonnes: number;
  revenue: number;
  fuelCost: number;
  airportFees: number;
  co2Kg: number;
}

// ---------------------------------------------------------------------------
// Financials
// ---------------------------------------------------------------------------

export type TransactionType =
  | 'revenue_ticket'
  | 'revenue_cargo'
  | 'revenue_ancillary'
  | 'expense_fuel'
  | 'expense_maintenance'
  | 'expense_salaries'
  | 'expense_airport'
  | 'expense_leasing'
  | 'expense_tax'
  | 'purchase_aircraft'
  | 'sale_aircraft'
  | 'loan_received'
  | 'loan_repayment'
  | 'loan_interest'
  | 'hub_expansion'
  | 'subsidy'
  | 'other';

export interface Transaction {
  id: UUID;
  date: ISODateString;
  type: TransactionType;
  amount: number; // + inflow, - outflow
  description: string;
  aircraftId?: UUID;
  routeId?: UUID;
}

export interface Expenses {
  fuel: number;
  maintenance: number;
  salaries: number;
  airport: number;
  leasing: number;
  depreciation: number;
  loanInterest: number;
  taxes: number;
  other: number;
}

export interface FinancialReport {
  id: UUID;
  date: ISODateString;
  monthLabel: string;
  passengerRevenue: number;
  cargoRevenue: number;
  ancillaryRevenue: number;
  revenue: number;
  expenses: Expenses;
  totalExpenses: number;
  ebitda: number;
  netProfit: number;
  endingCash: number;
  passengersCarried: number;
  avgLoadFactor: number;
  companyValuation: number;
}

export interface Loan {
  id: UUID;
  lender: string;
  originalAmount: number;
  remainingBalance: number;
  interestRate: number;     // decimal e.g. 0.065
  termMonths: number;
  remainingMonths: number;
  monthlyPayment: number;
  startDate: ISODateString;
}

// ---------------------------------------------------------------------------
// Staff & Operations
// ---------------------------------------------------------------------------

export interface StaffBreakdown {
  pilots: number;
  cabinCrew: number;
  engineers: number;
  groundStaff: number;
  admin: number;
  serviceQualityLevel: 1 | 2 | 3 | 4 | 5; // impacts satisfaction & salary multiplier
  crewTrainingLevel?: 0 | 1 | 2 | 3;     // pilot & cabin training tier (boosts OTP & reputation)
  salaryMultiplier: number;              // 0.85 - 1.30
  morale: number;                        // 0 - 100
  monthlyPayroll: number;
}

// ---------------------------------------------------------------------------
// Airline / Company
// ---------------------------------------------------------------------------

export type GameStage = 'startup' | 'regional' | 'national' | 'international' | 'global';

export interface ReputationBreakdown {
  safety: number;      // 0 - 100
  service: number;     // 0 - 100
  punctuality: number; // 0 - 100
  value: number;       // 0 - 100
}

export interface AirlineSetup {
  name: string;
  iataCode: string;
  slogan?: string;
  logoColor?: string;
  logoUrl?: string;
  hubIata: IATA;
  difficulty: 'easy' | 'normal' | 'hard' | 'sandbox';
  startingCapital: number;
  startingAircraftModelId?: string | null;
}

export interface Airline {
  id: UUID;
  name: string;
  iataCode: string;
  slogan: string;
  logoColor: string;
  liveryAccentColor?: string;
  liveryPattern?: 'classic' | 'modern' | 'retro' | 'gradient';
  logoUrl?: string;
  hubIata: IATA;
  country: string;
  countryCode: string;
  foundedDate: ISODateString;
  reputation: number; // 0 - 100
  reputationBreakdown: ReputationBreakdown;
  safetyRating: number; // 1 - 5
  loyaltyScore: number; // 0 - 100
  marketingBudgetMonthly: number;
  ffpTier?: 0 | 1 | 2 | 3;
  vipLoungeHubs?: IATA[];
  staff: StaffBreakdown;
}

// ---------------------------------------------------------------------------
// Market & Competitors
// ---------------------------------------------------------------------------

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export interface MarketDemand {
  routeKey: string;
  originIata: IATA;
  destIata: IATA;
  dailyPotentialPax: number;
  referencePrice: number;
  seasonMultiplier: number;
  competitionIndex: number;
  businessShare: number;
}

export interface CompetitorFleetEntry {
  modelId: string;
  count: number;
}

export interface Competitor {
  id: UUID;
  name: string;
  iataCode: string;
  hub: IATA;
  secondaryHubs?: IATA[];
  homeCountry: string;
  homeCountryCode: string;
  stage: GameStage;
  cash: number;
  fleet: CompetitorFleetEntry[];
  routes: string[]; // "IATA-IATA"
  monthlyRevenue: number;
  monthlyExpenses: number;
  aggressiveness: number; // 0 - 1
  priceModifier: number;  // 0.75 - 1.25
  reputation: number;     // 0 - 100
  isActive: boolean;
  isPlayerCompetitor: boolean;
  mergedInto?: string;
  recentAction?: string;
  color: string;
  description: string;
}

// ---------------------------------------------------------------------------
// Achievements, Notifications & Events
// ---------------------------------------------------------------------------

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt?: ISODateString;
  progress: number; // 0 - 1
}

export interface GameNotification {
  id: UUID;
  timestamp: ISODateString;
  type: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message: string;
  read: boolean;
  category?: 'finance' | 'fleet' | 'route' | 'market' | 'competitor' | 'stage' | 'achievement';
}

export interface GameEvent {
  id: UUID;
  date: ISODateString;
  type:
    | 'fuel_spike'
    | 'fuel_drop'
    | 'economic_boom'
    | 'economic_downturn'
    | 'holiday_rush'
    | 'competitor_action'
    | 'stage_up'
    | 'maintenance_alert';
  title: string;
  description: string;
  impactMultiplier?: number;
}

export type LevelDifficultyTier = 'easy' | 'medium' | 'hard';

export type LevelMetric =
  | 'fleet_count'
  | 'active_routes'
  | 'international_routes'
  | 'total_passengers'
  | 'monthly_revenue'
  | 'profitable_months'
  | 'hubs_count'
  | 'reputation'
  | 'widebody_count'
  | 'company_valuation';

export interface LevelObjective {
  metric: LevelMetric;
  target: number;
  label: string;
}

export interface LevelDefinition {
  level: number;
  title: string;
  tier: LevelDifficultyTier;
  description: string;
  objectives: LevelObjective[];
  rewardCash: number;
  rewardReputation: number;
}

export * from './game';
