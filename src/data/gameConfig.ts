// src/data/gameConfig.ts

import type { GameStage, GameState, LevelDefinition, LevelMetric } from '../types';

export interface DifficultyConfig {
  id: 'easy' | 'normal' | 'hard' | 'sandbox';
  label: string;
  description: string;
  startingCapital: number;
  loanInterestMultiplier: number;
  demandMultiplier: number;
  competitorAggressiveness: number;
  maintenanceCostMultiplier: number;
  fuelCostMultiplier: number;
}

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'easy',
    label: '🟢 Easy',
    description: 'Start with $50M capital. Forgiving economics, less competition. Good for learning the game.',
    startingCapital: 50_000_000,
    loanInterestMultiplier: 0.8,
    demandMultiplier: 1.2,
    competitorAggressiveness: 0.4,
    maintenanceCostMultiplier: 0.8,
    fuelCostMultiplier: 0.9,
  },
  {
    id: 'normal',
    label: '🟡 Normal',
    description: 'Start with $20M capital. Balanced simulation with realistic economics and active competitors.',
    startingCapital: 20_000_000,
    loanInterestMultiplier: 1.0,
    demandMultiplier: 1.0,
    competitorAggressiveness: 0.65,
    maintenanceCostMultiplier: 1.0,
    fuelCostMultiplier: 1.0,
  },
  {
    id: 'hard',
    label: '🔴 Hard',
    description: 'Start with $5M capital. Every decision counts. Aggressive AI, volatile fuel prices, and low margins.',
    startingCapital: 5_000_000,
    loanInterestMultiplier: 1.3,
    demandMultiplier: 0.85,
    competitorAggressiveness: 0.9,
    maintenanceCostMultiplier: 1.2,
    fuelCostMultiplier: 1.15,
  },
  {
    id: 'sandbox',
    label: '🟣 Sandbox',
    description: 'Start with $150M capital & all milestone features unlocked from Level 1 (XP still tracks).',
    startingCapital: 150_000_000,
    loanInterestMultiplier: 0.7,
    demandMultiplier: 1.1,
    competitorAggressiveness: 0.5,
    maintenanceCostMultiplier: 0.85,
    fuelCostMultiplier: 0.9,
  },
];

export interface StageRequirement {
  stage: GameStage;
  label: string;
  icon: string;
  description: string;
  minRoutes: number;
  minFleet: number;
  minMonthlyRevenue: number;
  minDestinationCountries: number;
  color: string;
}

export const STAGE_REQUIREMENTS: StageRequirement[] = [
  {
    stage: 'startup',
    label: 'Startup Airline',
    icon: '✈️',
    description: 'A fledgling airline just taking off. Focus on regional routes and building cash flow.',
    minRoutes: 0,
    minFleet: 0,
    minMonthlyRevenue: 0,
    minDestinationCountries: 1,
    color: 'text-slate-400',
  },
  {
    stage: 'regional',
    label: 'Regional Airline',
    icon: '🛫',
    description: 'An established regional carrier. Expand your domestic network and optimize existing routes.',
    minRoutes: 5,
    minFleet: 5,
    minMonthlyRevenue: 1_000_000,
    minDestinationCountries: 1,
    color: 'text-blue-400',
  },
  {
    stage: 'national',
    label: 'National Airline',
    icon: '🌐',
    description: 'A respected national carrier. Build hub-and-spoke networks and begin international expansion.',
    minRoutes: 15,
    minFleet: 20,
    minMonthlyRevenue: 10_000_000,
    minDestinationCountries: 2,
    color: 'text-cyan-400',
  },
  {
    stage: 'international',
    label: 'International Airline',
    icon: '🌍',
    description: 'An international powerhouse. Operate long-haul flights and compete on the global stage.',
    minRoutes: 35,
    minFleet: 50,
    minMonthlyRevenue: 50_000_000,
    minDestinationCountries: 5,
    color: 'text-purple-400',
  },
  {
    stage: 'global',
    label: 'Global Airline',
    icon: '🌎',
    description: 'A truly global mega-carrier. You have achieved airline industry dominance.',
    minRoutes: 70,
    minFleet: 100,
    minMonthlyRevenue: 200_000_000,
    minDestinationCountries: 10,
    color: 'text-amber-400',
  },
];

export const GAME_CONFIG = {
  // Fuel
  baseFuelPricePerLiter: 0.82,          // USD/liter
  fuelDensityKgPerLiter: 0.8,            // Jet-A1
  fuelVolatility: 0.03,                  // ±3% per month fluctuation chance
  fuelMaxSpike: 0.15,                    // max 15% single-month change

  // Finance
  baseInterestRate: 0.065,               // 6.5% annual
  taxRate: 0.21,                         // 21% corporate tax
  inflationPerYear: 0.02,                // 2% annual

  // Passengers
  baseLoadFactor: 0.72,                  // industry average
  priceElasticity: -1.5,                 // demand drops 1.5% per 1% price increase
  loyaltyBonusMax: 0.08,                 // max 8% demand bonus from reputation

  // Operations
  turnaroundMinutesNarrow: 45,
  turnaroundMinutesWide: 60,
  turnaroundMinutesRegional: 30,
  maxFlightsPerDayPerAircraft: 6,
  maxUtilizationHoursPerDay: 16,

  // Maintenance
  maintenanceWearPerFlightHour: 0.002,   // 0.2% per flight hour
  maintenanceWearPerDay: 0.0005,         // 0.05% per day (time-based)
  maintenanceGroundThreshold: 0.95,      // grounded if wear >= 95%
  maintenanceAlertThreshold: 0.80,       // alert at 80% wear
  maintenanceCostBase: 500,              // USD per hour min cost

  // Game timing
  realSecondsPerGameDay: 30,            // at 1x speed: 30 real seconds = 1 game day
  maxGameSpeed: 8,

  // Airport
  hubSlotBonus: 10,                      // extra slots at designated hub
  maxHubsStartup: 1,
  maxHubsRegional: 2,
  maxHubsNational: 3,
  maxHubsInternational: 5,
  maxHubsGlobal: 10,

  // Passengers per route base (before multipliers)
  baseDailyPassengersPerRouteShort: 400,
  baseDailyPassengersPerRouteMedium: 600,
  baseDailyPassengersPerRouteLong: 350,

  // Competitor behavior
  competitorMonthlyActionChance: 0.4,     // 40% chance AI acts each month
};

export const LOAN_OPTIONS = [
  { label: '12 months', months: 12, interestRate: 0.055 },
  { label: '24 months', months: 24, interestRate: 0.065 },
  { label: '36 months', months: 36, interestRate: 0.072 },
  { label: '60 months', months: 60, interestRate: 0.085 },
  { label: '120 months', months: 120, interestRate: 0.095 },
];

export const ACHIEVEMENT_DEFINITIONS = [
  { id: 'first_flight', title: 'First Flight', description: 'Open your first route', icon: '✈️' },
  { id: 'fleet_5', title: 'Small Fleet', description: 'Own 5 aircraft', icon: '🛩️' },
  { id: 'fleet_25', title: 'Growing Fleet', description: 'Own 25 aircraft', icon: '✈️' },
  { id: 'fleet_100', title: 'Mega Fleet', description: 'Own 100 aircraft', icon: '🛫' },
  { id: 'profit_first', title: 'First Profit', description: 'Achieve your first profitable month', icon: '💰' },
  { id: 'million_revenue', title: 'Million Dollar Month', description: 'Earn $1M in a single month', icon: '💵' },
  { id: 'international', title: 'Going International', description: 'Open your first international route', icon: '🌍' },
  { id: 'stage_regional', title: 'Regional Carrier', description: 'Reach Regional Airline stage', icon: '🛫' },
  { id: 'stage_national', title: 'National Carrier', description: 'Reach National Airline stage', icon: '🌐' },
  { id: 'stage_international', title: 'International Carrier', description: 'Reach International Airline stage', icon: '🌍' },
  { id: 'stage_global', title: 'Global Empire', description: 'Reach Global Airline stage', icon: '🌎' },
  { id: 'widebody_first', title: 'Wide Body', description: 'Purchase your first wide-body aircraft', icon: '🛸' },
  { id: 'load_factor_90', title: 'Full House', description: 'Achieve 90%+ load factor on any route', icon: '🎫' },
  { id: 'debt_free', title: 'Debt Free', description: 'Pay off all loans', icon: '🏆' },
  { id: 'survive_1_year', title: 'Year One', description: 'Keep your airline running for 1 year', icon: '📅' },
  { id: 'aviation_empire', title: 'Aviation Empire', description: 'Reach Player Level 50', icon: '👑' },
];

export const LEVEL_DEFINITIONS: LevelDefinition[] = [
  // ─── LEVEL 1–5: EASY (Startup Takeoff) ───────────────────────────────────────
  {
    level: 1,
    title: 'First Wings',
    tier: 'easy',
    description: 'Acquire your very first aircraft (buy or lease) to launch your fleet.',
    objectives: [{ metric: 'fleet_count', target: 1, label: 'Acquire 1 aircraft' }],
    rewardCash: 500_000,
    rewardReputation: 2,
  },
  {
    level: 2,
    title: 'Maiden Route',
    tier: 'easy',
    description: 'Open your first commercial flight route and assign an aircraft.',
    objectives: [{ metric: 'active_routes', target: 1, label: 'Operate 1 active route' }],
    rewardCash: 750_000,
    rewardReputation: 2,
  },
  {
    level: 3,
    title: 'Twin Operations',
    tier: 'easy',
    description: 'Grow to 2 aircraft and operate 2 active routes simultaneously.',
    objectives: [
      { metric: 'fleet_count', target: 2, label: 'Operate 2 aircraft' },
      { metric: 'active_routes', target: 2, label: 'Operate 2 active routes' },
    ],
    rewardCash: 1_200_000,
    rewardReputation: 2,
  },
  {
    level: 4,
    title: 'Passenger Takeoff',
    tier: 'easy',
    description: 'Expand your fleet to 3 jets and carry your first 2,500 passengers.',
    objectives: [
      { metric: 'fleet_count', target: 3, label: 'Operate 3 aircraft' },
      { metric: 'total_passengers', target: 2_500, label: 'Carry 2,500 passengers' },
    ],
    rewardCash: 1_800_000,
    rewardReputation: 2,
  },
  {
    level: 5,
    title: 'Regional Challenger',
    tier: 'easy',
    description: 'Reach 4 aircraft and 4 active routes to graduate from startup status.',
    objectives: [
      { metric: 'fleet_count', target: 4, label: 'Operate 4 aircraft' },
      { metric: 'active_routes', target: 4, label: 'Operate 4 active routes' },
    ],
    rewardCash: 3_000_000,
    rewardReputation: 3,
  },

  // ─── LEVEL 6–20: MEDIUM (National & Regional Expansion) ──────────────────────
  {
    level: 6,
    title: 'Growing Wings',
    tier: 'medium',
    description: 'Grow your fleet to 5 aircraft and operate 5 active routes.',
    objectives: [
      { metric: 'fleet_count', target: 5, label: 'Operate 5 aircraft' },
      { metric: 'active_routes', target: 5, label: 'Operate 5 active routes' },
    ],
    rewardCash: 4_000_000,
    rewardReputation: 2,
  },
  {
    level: 7,
    title: 'Domestic Connector',
    tier: 'medium',
    description: 'Carry 15,000 passengers and serve 6 active domestic routes.',
    objectives: [
      { metric: 'total_passengers', target: 15_000, label: 'Carry 15,000 passengers' },
      { metric: 'active_routes', target: 6, label: 'Operate 6 active routes' },
    ],
    rewardCash: 5_000_000,
    rewardReputation: 3,
  },
  {
    level: 8,
    title: 'Million Dollar Flyer',
    tier: 'medium',
    description: 'Generate $1.5M in monthly revenue and carry 25,000 total passengers.',
    objectives: [
      { metric: 'monthly_revenue', target: 1_500_000, label: '$1.5M monthly revenue' },
      { metric: 'total_passengers', target: 25_000, label: 'Carry 25,000 passengers' },
    ],
    rewardCash: 6_000_000,
    rewardReputation: 2,
  },
  {
    level: 9,
    title: 'Airbridge Builder',
    tier: 'medium',
    description: 'Expand fleet to 8 aircraft and operate 8 active routes.',
    objectives: [
      { metric: 'fleet_count', target: 8, label: 'Operate 8 aircraft' },
      { metric: 'active_routes', target: 8, label: 'Operate 8 active routes' },
    ],
    rewardCash: 7_500_000,
    rewardReputation: 2,
  },
  {
    level: 10,
    title: 'Domestic Fleet Leader',
    tier: 'medium',
    description: 'Grow your fleet to 10 aircraft and carry 75,000 total passengers.',
    objectives: [
      { metric: 'fleet_count', target: 10, label: 'Operate 10 aircraft' },
      { metric: 'total_passengers', target: 75_000, label: 'Carry 75,000 passengers' },
    ],
    rewardCash: 10_000_000,
    rewardReputation: 4,
  },
  {
    level: 11,
    title: 'Border Crossing',
    tier: 'medium',
    description: 'Open your first international route (unlocks at Player Lv.10) and operate 11 routes.',
    objectives: [
      { metric: 'international_routes', target: 1, label: '1 international route' },
      { metric: 'active_routes', target: 11, label: 'Operate 11 active routes' },
    ],
    rewardCash: 12_000_000,
    rewardReputation: 3,
  },
  {
    level: 12,
    title: 'Network Connector',
    tier: 'medium',
    description: 'Operate 12 routes including 2 international connections.',
    objectives: [
      { metric: 'active_routes', target: 12, label: 'Operate 12 active routes' },
      { metric: 'international_routes', target: 2, label: '2 international routes' },
    ],
    rewardCash: 14_000_000,
    rewardReputation: 3,
  },
  {
    level: 13,
    title: 'Trusted Brand',
    tier: 'medium',
    description: 'Raise airline reputation to 74+ and reach $5M monthly revenue.',
    objectives: [
      { metric: 'reputation', target: 74, label: 'Reach 74 reputation' },
      { metric: 'monthly_revenue', target: 5_000_000, label: '$5M monthly revenue' },
    ],
    rewardCash: 16_000_000,
    rewardReputation: 3,
  },
  {
    level: 14,
    title: 'Half-Million Flyers',
    tier: 'medium',
    description: 'Grow your fleet to 15 aircraft and carry 250,000 passengers.',
    objectives: [
      { metric: 'fleet_count', target: 15, label: 'Operate 15 aircraft' },
      { metric: 'total_passengers', target: 250_000, label: 'Carry 250,000 passengers' },
    ],
    rewardCash: 18_000_000,
    rewardReputation: 3,
  },
  {
    level: 15,
    title: 'National Powerhouse',
    tier: 'medium',
    description: 'Reach 18 active routes, 20 aircraft, and $10M monthly revenue.',
    objectives: [
      { metric: 'fleet_count', target: 20, label: 'Operate 20 aircraft' },
      { metric: 'active_routes', target: 18, label: 'Operate 18 active routes' },
      { metric: 'monthly_revenue', target: 10_000_000, label: '$10M monthly revenue' },
    ],
    rewardCash: 25_000_000,
    rewardReputation: 4,
  },
  {
    level: 16,
    title: 'Secondary Gateway',
    tier: 'medium',
    description: 'Open a secondary hub (unlocks at Player Lv.15) and serve 8 international routes.',
    objectives: [
      { metric: 'hubs_count', target: 2, label: 'Operate 2 hubs' },
      { metric: 'international_routes', target: 8, label: '8 international routes' },
    ],
    rewardCash: 28_000_000,
    rewardReputation: 3,
  },
  {
    level: 17,
    title: 'Multi-Hub Network',
    tier: 'medium',
    description: 'Expand to 3 hubs and carry 600,000 passengers.',
    objectives: [
      { metric: 'hubs_count', target: 3, label: 'Operate 3 hubs' },
      { metric: 'total_passengers', target: 600_000, label: 'Carry 600,000 passengers' },
    ],
    rewardCash: 32_000_000,
    rewardReputation: 3,
  },
  {
    level: 18,
    title: 'Expanding Reach',
    tier: 'medium',
    description: 'Operate 22 active routes and expand your fleet to 28 aircraft.',
    objectives: [
      { metric: 'active_routes', target: 22, label: 'Operate 22 active routes' },
      { metric: 'fleet_count', target: 28, label: 'Operate 28 aircraft' },
    ],
    rewardCash: 35_000_000,
    rewardReputation: 4,
  },
  {
    level: 19,
    title: 'Continental Giant',
    tier: 'medium',
    description: 'Serve 26 active routes and hit $22M monthly revenue.',
    objectives: [
      { metric: 'active_routes', target: 26, label: 'Operate 26 active routes' },
      { metric: 'monthly_revenue', target: 22_000_000, label: '$22M monthly revenue' },
    ],
    rewardCash: 40_000_000,
    rewardReputation: 4,
  },
  {
    level: 20,
    title: 'International Gateway',
    tier: 'medium',
    description: 'Cross 1,000,000 passengers carried with 35 aircraft and 15 international routes.',
    objectives: [
      { metric: 'fleet_count', target: 35, label: 'Operate 35 aircraft' },
      { metric: 'international_routes', target: 15, label: '15 international routes' },
      { metric: 'total_passengers', target: 1_000_000, label: 'Carry 1M passengers' },
    ],
    rewardCash: 55_000_000,
    rewardReputation: 5,
  },

  // ─── LEVEL 21–30: HARD (Global Empire Endgame) ────────────────────────────────
  {
    level: 21,
    title: 'Intercontinental Titan',
    tier: 'hard',
    description: 'Operate 50 aircraft, 10 wide-bodies, and generate $40M/month revenue.',
    objectives: [
      { metric: 'fleet_count', target: 50, label: 'Operate 50 aircraft' },
      { metric: 'widebody_count', target: 10, label: '10 wide-body/long-haul jets' },
      { metric: 'monthly_revenue', target: 40_000_000, label: '$40M monthly revenue' },
    ],
    rewardCash: 65_000_000,
    rewardReputation: 4,
  },
  {
    level: 22,
    title: 'Four-Hub Fortress',
    tier: 'hard',
    description: 'Establish 4 strategic hubs and serve 40 active routes.',
    objectives: [
      { metric: 'hubs_count', target: 4, label: 'Operate 4 hubs' },
      { metric: 'active_routes', target: 40, label: 'Operate 40 active routes' },
    ],
    rewardCash: 75_000_000,
    rewardReputation: 4,
  },
  {
    level: 23,
    title: 'Billion Dollar Valuation',
    tier: 'hard',
    description: 'Push company valuation past $1 Billion with 80+ reputation.',
    objectives: [
      { metric: 'company_valuation', target: 1_000_000_000, label: '$1B company valuation' },
      { metric: 'reputation', target: 80, label: 'Reach 80 reputation' },
    ],
    rewardCash: 90_000_000,
    rewardReputation: 5,
  },
  {
    level: 24,
    title: 'Sky Armada',
    tier: 'hard',
    description: 'Operate 70 aircraft and 25 international routes.',
    objectives: [
      { metric: 'fleet_count', target: 70, label: 'Operate 70 aircraft' },
      { metric: 'international_routes', target: 25, label: '25 international routes' },
    ],
    rewardCash: 100_000_000,
    rewardReputation: 4,
  },
  {
    level: 25,
    title: 'Mega-Carrier Club',
    tier: 'hard',
    description: 'Carry 5,000,000 total passengers and earn $75M monthly revenue.',
    objectives: [
      { metric: 'total_passengers', target: 5_000_000, label: 'Carry 5M passengers' },
      { metric: 'monthly_revenue', target: 75_000_000, label: '$75M monthly revenue' },
    ],
    rewardCash: 120_000_000,
    rewardReputation: 5,
  },
  {
    level: 26,
    title: 'Global Hub Network',
    tier: 'hard',
    description: 'Operate 5 hubs, 55 active routes, and 20 wide-body/long-haul aircraft.',
    objectives: [
      { metric: 'hubs_count', target: 5, label: 'Operate 5 hubs' },
      { metric: 'active_routes', target: 55, label: 'Operate 55 active routes' },
      { metric: 'widebody_count', target: 20, label: '20 wide-body/long-haul jets' },
    ],
    rewardCash: 140_000_000,
    rewardReputation: 5,
  },
  {
    level: 27,
    title: 'Financial Fortress',
    tier: 'hard',
    description: 'Reach 18 profitable months and $120M monthly revenue.',
    objectives: [
      { metric: 'profitable_months', target: 18, label: '18 profitable months' },
      { metric: 'monthly_revenue', target: 120_000_000, label: '$120M monthly revenue' },
    ],
    rewardCash: 160_000_000,
    rewardReputation: 5,
  },
  {
    level: 28,
    title: 'Century Fleet',
    tier: 'hard',
    description: 'Command 100 aircraft and 70 active routes worldwide.',
    objectives: [
      { metric: 'fleet_count', target: 100, label: 'Operate 100 aircraft' },
      { metric: 'active_routes', target: 70, label: 'Operate 70 active routes' },
    ],
    rewardCash: 200_000_000,
    rewardReputation: 5,
  },
  {
    level: 29,
    title: 'Five-Star Dominance',
    tier: 'hard',
    description: 'Reach 86+ reputation, $200M monthly revenue, and 15M passengers carried.',
    objectives: [
      { metric: 'reputation', target: 86, label: 'Reach 86 reputation' },
      { metric: 'monthly_revenue', target: 200_000_000, label: '$200M monthly revenue' },
      { metric: 'total_passengers', target: 15_000_000, label: 'Carry 15M passengers' },
    ],
    rewardCash: 250_000_000,
    rewardReputation: 6,
  },
  {
    level: 30,
    title: 'Supreme Airline Empire',
    tier: 'hard',
    description: 'Ultimate aviation supremacy: 130 aircraft, 90 active routes, and $3B+ valuation.',
    objectives: [
      { metric: 'fleet_count', target: 130, label: 'Operate 130 aircraft' },
      { metric: 'active_routes', target: 90, label: 'Operate 90 active routes' },
      { metric: 'company_valuation', target: 3_000_000_000, label: '$3B company valuation' },
    ],
    rewardCash: 500_000_000,
    rewardReputation: 10,
  },
];

export function getLevelMetricValue(
  metric: LevelMetric,
  state: Pick<GameState, 'fleet' | 'routes' | 'hubs' | 'monthlyReports' | 'airline' | 'totalPassengersAllTime' | 'cash'>,
  companyValuation: number
): number {
  switch (metric) {
    case 'fleet_count':
      return state.fleet.length;
    case 'active_routes':
      return state.routes.filter(r => r.status === 'active').length;
    case 'international_routes':
      return state.routes.filter(r => r.status === 'active' && r.type === 'international').length;
    case 'total_passengers':
      return state.totalPassengersAllTime;
    case 'monthly_revenue': {
      const closed = state.monthlyReports.length > 0
        ? state.monthlyReports[state.monthlyReports.length - 1].revenue
        : 0;
      const rolling = state.routes.filter(r => r.status === 'active').reduce((s, r) => s + r.monthlyRevenue, 0);
      return Math.max(closed, rolling);
    }
    case 'profitable_months':
      return state.monthlyReports.filter(r => r.netProfit > 0).length;
    case 'hubs_count':
      return state.hubs.length;
    case 'reputation':
      return state.airline?.reputation ?? 0;
    case 'widebody_count':
      return state.fleet.filter(a => a.category === 'wide-body' || a.category === 'long-haul').length;
    case 'company_valuation':
      return companyValuation;
  }
}
