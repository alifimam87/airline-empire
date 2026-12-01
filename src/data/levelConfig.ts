// src/data/levelConfig.ts
import type { ProgressionFeatureKey, ProgressionMilestone } from '../types';

export const MIN_PLAYER_LEVEL = 1;
export const MAX_PLAYER_LEVEL = 50;

export type LevelBracket = 'easy' | 'medium' | 'hard' | 'endgame';

/**
 * Exact XP required to advance from level N to N+1 (Levels 1–49).
 * Level 50 is maximum level (0 XP required).
 */
export const XP_TO_NEXT_LEVEL: Record<number, number> = {
  1: 100,
  2: 150,
  3: 200,
  4: 250,
  5: 300,
  6: 350,
  7: 400,
  8: 450,
  9: 500,
  10: 600,
  11: 650,
  12: 700,
  13: 750,
  14: 800,
  15: 900,
  16: 1000,
  17: 1100,
  18: 1200,
  19: 1300,
  20: 1400,
  21: 1600,
  22: 1750,
  23: 1900,
  24: 2050,
  25: 2200,
  26: 2400,
  27: 2600,
  28: 2800,
  29: 3000,
  30: 3200,
  31: 3500,
  32: 3750,
  33: 4000,
  34: 4250,
  35: 4500,
  36: 5000,
  37: 5500,
  38: 6000,
  39: 6250,
  40: 6500,
  41: 7000,
  42: 7500,
  43: 8000,
  44: 8500,
  45: 9000,
  46: 10000,
  47: 11000,
  48: 12000,
  49: 13000,
};

/**
 * Centralized, configurable XP award values.
 */
export const XP_REWARDS = {
  flightCompleted: 8,            // per flight flown daily (capped per day to balance scaling)
  dailyFlightXpCap: 180,         // prevents runaway inflation on mega-fleets
  dailyProfitableOps: 25,        // positive daily route net profit
  monthlyProfitableClose: 180,   // positive closed monthly net profit
  highSatisfactionDay: 20,       // avg load factor >= 75% AND reputation >= 72
  newUniqueRoute: 65,            // one-time per unique airport pair
  newDestinationAirport: 40,     // one-time per destination airport served
  newInternationalCountry: 90,   // one-time per country served
  fleetUnitExpansion: 45,        // per net new aircraft above lifetime peakFleetCount
  fleetCapacityTierStep: 25,     // per +100 net new seat capacity above peakSeatCapacity
  hubExpansion: 140,             // opening secondary hub or upgrading ground handling
  codeshareSigned: 120,          // one-time per codeshare partner
  allianceJoined: 220,           // joining an alliance
  subsidiaryFounded: 350,        // launching a subsidiary
  careerObjectiveBonus: 110,     // completing sequential business objectives / achievements
} as const;

export const PROGRESSION_MILESTONES: ProgressionMilestone[] = [
  {
    level: 5,
    feature: 'medium_aircraft',
    title: 'Medium Aircraft Unlock',
    titleId: 'Buka Pesawat Menengah',
    description: 'Unlock narrow-body commercial jets (A320neo, 737 MAX, A220).',
    descriptionId: 'Membuka jet komersial lorong tunggal (A320neo, 737 MAX, A220).',
  },
  {
    level: 10,
    feature: 'international_ops',
    title: 'International Flight Operations',
    titleId: 'Operasional Penerbangan Internasional',
    description: 'Launch cross-border international passenger routes.',
    descriptionId: 'Membuka rute penumpang lintas negara internasional.',
  },
  {
    level: 15,
    feature: 'hub_management',
    title: 'Hub Management Unlock',
    titleId: 'Manajemen Hub Lanjutan',
    description: 'Open secondary hubs, lease extra airport slots, and upgrade ground handling.',
    descriptionId: 'Buka hub sekunder, sewa slot bandara, dan upgrade ground handling.',
  },
  {
    level: 20,
    feature: 'widebody_aircraft',
    title: 'Wide-Body Aircraft Unlock',
    titleId: 'Buka Pesawat Wide-Body',
    description: 'Acquire high-capacity wide-body & long-haul aircraft (787, A350, 777).',
    descriptionId: 'Buka pembelian/sewa pesawat berbadan lebar jarak jauh (787, A350, 777).',
  },
  {
    level: 25,
    feature: 'codeshare',
    title: 'Codeshare Partnership Unlock',
    titleId: 'Kemitraan Codeshare',
    description: 'Sign codeshare agreements with rival carriers to boost route connecting demand.',
    descriptionId: 'Jalin perjanjian codeshare dengan maskapai lain untuk mendongkrak penumpang.',
  },
  {
    level: 30,
    feature: 'alliance',
    title: 'Airline Alliance System',
    titleId: 'Sistem Aliansi Maskapai',
    description: 'Join a global airline alliance for international prestige and passenger feed.',
    descriptionId: 'Gabung aliansi maskapai global untuk bonus prestise & permintaan internasional.',
  },
  {
    level: 35,
    feature: 'intercontinental_ops',
    title: 'Intercontinental Operations',
    titleId: 'Operasional Lintas Benua',
    description: 'Operate ultra-long-haul routes across continents (> 5,500 km).',
    descriptionId: 'Buka rute ultra-jarak-jauh antar benua (> 5.500 km).',
  },
  {
    level: 40,
    feature: 'cargo_ops',
    title: 'Cargo Airline Operations',
    titleId: 'Operasional Kargo Udara',
    description: 'Acquire dedicated freighter aircraft and launch cargo routes.',
    descriptionId: 'Buka pesawat kargo khusus dan rute pengiriman barang.',
  },
  {
    level: 45,
    feature: 'subsidiaries',
    title: 'Airline Subsidiaries',
    titleId: 'Anak Perusahaan Maskapai',
    description: 'Establish regional, low-cost, or cargo airline subsidiaries.',
    descriptionId: 'Dirikan anak perusahaan regional, LCC, atau kargo.',
  },
  {
    level: 50,
    feature: 'aviation_empire',
    title: 'Aviation Empire Achievement',
    titleId: 'Pencapaian Aviation Empire',
    description: 'Reach Level 50 apex status and claim the Supreme Aviation Empire distinction.',
    descriptionId: 'Capai Level maksimal 50 dan raih gelar Aviation Empire tertinggi.',
  },
];

export const MILESTONE_BY_FEATURE: Record<ProgressionFeatureKey, ProgressionMilestone> =
  PROGRESSION_MILESTONES.reduce((acc, m) => {
    acc[m.feature] = m;
    return acc;
  }, {} as Record<ProgressionFeatureKey, ProgressionMilestone>);

export function getLevelBracket(level: number): LevelBracket {
  if (level <= 5) return 'easy';
  if (level <= 20) return 'medium';
  if (level <= 35) return 'hard';
  return 'endgame';
}
