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
  1: 300,
  2: 450,
  3: 650,
  4: 900,
  5: 1200,
  6: 1500,
  7: 1800,
  8: 2100,
  9: 2400,
  10: 2700,
  11: 3000,
  12: 3300,
  13: 3600,
  14: 3900,
  15: 4200,
  16: 4500,
  17: 4850,
  18: 5200,
  19: 5600,
  20: 6000,
  21: 6800,
  22: 7400,
  23: 8000,
  24: 8600,
  25: 9200,
  26: 9800,
  27: 10500,
  28: 11200,
  29: 11900,
  30: 12600,
  31: 13300,
  32: 14000,
  33: 14700,
  34: 15300,
  35: 16000,
  36: 18000,
  37: 20000,
  38: 22000,
  39: 24000,
  40: 26000,
  41: 28000,
  42: 30000,
  43: 32000,
  44: 34000,
  45: 36000,
  46: 38000,
  47: 40000,
  48: 42500,
  49: 45000,
};

/**
 * Centralized, configurable XP award values.
 * Balanced so players earn levels through sustained operations rather than instant Day-1 spikes.
 */
export const XP_REWARDS = {
  flightCompleted: 4,            // per flight flown daily (capped per day to balance scaling)
  dailyFlightXpCap: 120,         // prevents runaway inflation on mega-fleets
  dailyProfitableOps: 15,        // positive daily route net profit
  monthlyProfitableClose: 150,   // positive closed monthly net profit
  highSatisfactionDay: 15,       // avg load factor >= 75% AND reputation >= 72
  newUniqueRoute: 45,            // one-time per unique airport pair
  newDestinationAirport: 25,     // one-time per destination airport served
  newInternationalCountry: 70,   // one-time per country served
  fleetUnitExpansion: 35,        // per net new aircraft above lifetime peakFleetCount
  fleetCapacityTierStep: 20,     // per +100 net new seat capacity above peakSeatCapacity
  hubExpansion: 120,             // opening secondary hub or upgrading ground handling
  codeshareSigned: 100,          // one-time per codeshare partner
  allianceJoined: 180,           // joining an alliance
  subsidiaryFounded: 280,        // launching a subsidiary
  careerObjectiveBonus: 60,      // completing sequential business objectives / achievements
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
