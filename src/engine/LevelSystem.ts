// src/engine/LevelSystem.ts
import {
  MAX_PLAYER_LEVEL,
  MILESTONE_BY_FEATURE,
  MIN_PLAYER_LEVEL,
  PROGRESSION_MILESTONES,
  XP_REWARDS,
  XP_TO_NEXT_LEVEL,
} from '../data/levelConfig';
import type {
  AircraftCategory,
  Airport,
  GameState,
  LevelUpEvent,
  ProgressionFeatureKey,
  ProgressionMilestone,
  XpProgressTracker,
} from '../types';
import { generateId } from '../lib/utils';

export function createEmptyXpProgress(): XpProgressTracker {
  return {
    peakFleetCount: 0,
    peakSeatCapacity: 0,
    rewardedRoutePairs: [],
    rewardedDestinations: [],
    rewardedCountries: [],
    rewardedObjectives: [],
  };
}

/** Return XP needed to go from `level` to `level + 1`. Returns 0 at MAX_PLAYER_LEVEL (50). */
export function getXpRequiredForNextLevel(level: number): number {
  const clamped = Math.max(MIN_PLAYER_LEVEL, Math.min(MAX_PLAYER_LEVEL, Math.floor(level)));
  if (clamped >= MAX_PLAYER_LEVEL) return 0;
  return XP_TO_NEXT_LEVEL[clamped] ?? 13000;
}

export interface LevelProgressSnapshot {
  level: number;
  isMaxLevel: boolean;
  currentXp: number;
  requiredXp: number;
  percent: number;
  totalXpEarned: number;
  nextMilestone: ProgressionMilestone | null;
}

export function getLevelProgressSnapshot(
  playerLevel: number,
  playerXp: number,
  totalXpEarned = 0
): LevelProgressSnapshot {
  const level = Math.max(MIN_PLAYER_LEVEL, Math.min(MAX_PLAYER_LEVEL, Math.floor(playerLevel || 1)));
  const isMaxLevel = level >= MAX_PLAYER_LEVEL;
  const requiredXp = getXpRequiredForNextLevel(level);
  const currentXp = Math.max(0, Math.floor(playerXp || 0));
  const percent = isMaxLevel
    ? 100
    : requiredXp > 0
      ? Math.min(100, Math.floor((currentXp / requiredXp) * 100))
      : 100;
  const nextMilestone = PROGRESSION_MILESTONES.find((m) => m.level > level) ?? null;

  return {
    level,
    isMaxLevel,
    currentXp,
    requiredXp,
    percent,
    totalXpEarned,
    nextMilestone,
  };
}

/** Normalize an unordered airport pair so CGK-SUB and SUB-CGK share the exact same key. */
export function normalizeRoutePairKey(originIata: string, destIata: string): string {
  return [originIata.toUpperCase(), destIata.toUpperCase()].sort().join('-');
}

/** Check if a milestone feature is unlocked for the given player level (or sandbox mode). */
export function isFeatureUnlocked(
  feature: ProgressionFeatureKey,
  playerLevel: number,
  isSandboxMode = false
): boolean {
  if (isSandboxMode) return true;
  const milestone = MILESTONE_BY_FEATURE[feature];
  return (playerLevel || 1) >= milestone.level;
}

export function getRequiredLevelForAircraftCategory(category: AircraftCategory): number {
  switch (category) {
    case 'regional':
      return 1;
    case 'narrow-body':
      return MILESTONE_BY_FEATURE.medium_aircraft.level;
    case 'wide-body':
    case 'long-haul':
      return MILESTONE_BY_FEATURE.widebody_aircraft.level;
    case 'cargo':
      return MILESTONE_BY_FEATURE.cargo_ops.level;
  }
}

export function isAircraftCategoryUnlocked(
  category: AircraftCategory,
  playerLevel: number,
  isSandboxMode = false
): boolean {
  if (isSandboxMode) return true;
  return (playerLevel || 1) >= getRequiredLevelForAircraftCategory(category);
}

export function getRouteLockReason(
  origin: Airport | undefined,
  dest: Airport | undefined,
  distanceKm: number,
  allCargo: boolean,
  playerLevel: number,
  isSandboxMode = false
): { locked: boolean; requiredLevel: number; feature?: ProgressionFeatureKey } {
  if (isSandboxMode || !origin || !dest) {
    return { locked: false, requiredLevel: 1 };
  }

  if (allCargo && !isFeatureUnlocked('cargo_ops', playerLevel, false)) {
    return {
      locked: true,
      requiredLevel: MILESTONE_BY_FEATURE.cargo_ops.level,
      feature: 'cargo_ops',
    };
  }

  const isIntercontinental = origin.continent !== dest.continent && distanceKm > 5500;
  if (isIntercontinental && !isFeatureUnlocked('intercontinental_ops', playerLevel, false)) {
    return {
      locked: true,
      requiredLevel: MILESTONE_BY_FEATURE.intercontinental_ops.level,
      feature: 'intercontinental_ops',
    };
  }

  const isInternational = origin.countryCode !== dest.countryCode;
  if (isInternational && !isFeatureUnlocked('international_ops', playerLevel, false)) {
    return {
      locked: true,
      requiredLevel: MILESTONE_BY_FEATURE.international_ops.level,
      feature: 'international_ops',
    };
  }

  return { locked: false, requiredLevel: 1 };
}

/**
 * Core pure XP mutation (for Immer or plain GameState objects).
 * Supports XP carry-over, multi-level-ups in one call, Level 50 cap,
 * and emits non-intrusive notifications + pendingLevelUps events.
 */
export function grantXpToState(
  state: GameState,
  rawAmount: number,
  reason: string
): LevelUpEvent | null {
  const amount = Math.floor(rawAmount);
  if (amount <= 0 || !state.airline || state.isBankrupt) return null;

  if (!state.playerLevel || state.playerLevel < MIN_PLAYER_LEVEL) {
    state.playerLevel = MIN_PLAYER_LEVEL;
  }
  if (state.playerLevel > MAX_PLAYER_LEVEL) {
    state.playerLevel = MAX_PLAYER_LEVEL;
  }
  if (typeof state.playerXp !== 'number' || state.playerXp < 0) state.playerXp = 0;
  if (typeof state.totalXpEarned !== 'number' || state.totalXpEarned < 0) state.totalXpEarned = 0;
  if (!state.pendingLevelUps) state.pendingLevelUps = [];
  if (!state.xpProgress) state.xpProgress = createEmptyXpProgress();

  const previousLevel = state.playerLevel;
  state.playerXp += amount;
  state.totalXpEarned += amount;

  if (state.playerLevel >= MAX_PLAYER_LEVEL) {
    // At max level, XP still accumulates but level remains 50
    return null;
  }

  const unlockedMilestones: ProgressionMilestone[] = [];

  while (state.playerLevel < MAX_PLAYER_LEVEL) {
    const needed = getXpRequiredForNextLevel(state.playerLevel);
    if (needed <= 0 || state.playerXp < needed) break;

    state.playerXp -= needed;
    state.playerLevel += 1;

    const milestone = PROGRESSION_MILESTONES.find((m) => m.level === state.playerLevel);
    if (milestone) {
      unlockedMilestones.push(milestone);
    }
  }

  if (state.playerLevel === previousLevel) {
    return null;
  }

  // Trigger Level 50 Aviation Empire achievement when reaching max level
  if (state.playerLevel >= MAX_PLAYER_LEVEL) {
    const emp = state.achievements.find((a) => a.id === 'aviation_empire');
    if (emp && !emp.unlocked) {
      emp.unlocked = true;
      emp.progress = 1;
      emp.unlockedAt = state.gameDate;
    }
  }

  const event: LevelUpEvent = {
    id: generateId(),
    previousLevel,
    newLevel: state.playerLevel,
    xpGained: amount,
    reason,
    unlockedMilestones,
    timestamp: state.gameDate,
  };

  state.pendingLevelUps.push(event);
  if (state.pendingLevelUps.length > 10) {
    state.pendingLevelUps = state.pendingLevelUps.slice(-10);
  }

  const milestoneSuffix = unlockedMilestones.length > 0
    ? ` Unlocked: ${unlockedMilestones.map((m) => m.title).join(', ')}!`
    : '';
  state.notifications.unshift({
    id: generateId(),
    timestamp: state.gameDate,
    type: 'success',
    title: `Level Up: Level ${previousLevel} → ${state.playerLevel}`,
    message: `+${amount} XP (${reason}).${milestoneSuffix}`,
    read: false,
    category: 'stage',
  });
  if (state.notifications.length > 60) {
    state.notifications = state.notifications.slice(0, 60);
  }

  return event;
}

/**
 * Grant one-time deduplicated XP keyed by `objectiveKey` so repetitive actions cannot farm XP.
 */
export function grantUniqueObjectiveXp(
  state: GameState,
  objectiveKey: string,
  amount: number,
  reason: string
): LevelUpEvent | null {
  if (!state.xpProgress) state.xpProgress = createEmptyXpProgress();
  if (state.xpProgress.rewardedObjectives.includes(objectiveKey)) {
    return null;
  }
  state.xpProgress.rewardedObjectives.push(objectiveKey);
  return grantXpToState(state, amount, reason);
}

/**
 * Anti-exploit fleet expansion XP: only awards XP for net fleet count & seat capacity growth
 * beyond the player's lifetime high-water mark (prevents buy -> sell -> buy exploits).
 */
export function evaluateFleetExpansionXp(state: GameState): LevelUpEvent | null {
  if (!state.xpProgress) state.xpProgress = createEmptyXpProgress();

  let totalAward = 0;
  const currentCount = state.fleet.length;
  if (currentCount > state.xpProgress.peakFleetCount) {
    const newUnits = currentCount - state.xpProgress.peakFleetCount;
    state.xpProgress.peakFleetCount = currentCount;
    totalAward += newUnits * XP_REWARDS.fleetUnitExpansion;
  }

  const totalSeats = state.fleet.reduce((sum, ac) => sum + ac.totalSeats, 0);
  const currentStep = Math.floor(totalSeats / 100);
  const peakStep = Math.floor(state.xpProgress.peakSeatCapacity / 100);
  if (currentStep > peakStep) {
    totalAward += (currentStep - peakStep) * XP_REWARDS.fleetCapacityTierStep;
    state.xpProgress.peakSeatCapacity = totalSeats;
  }

  if (totalAward <= 0) return null;
  return grantXpToState(state, totalAward, 'Fleet expansion');
}

/**
 * Anti-exploit route & destination XP: awards XP once per unique normalized airport pair,
 * once per new destination airport served, and once per new country entered.
 */
export function evaluateRouteOpeningXp(
  state: GameState,
  origin: Airport,
  dest: Airport
): LevelUpEvent | null {
  if (!state.xpProgress) state.xpProgress = createEmptyXpProgress();

  let totalAward = 0;
  const pairKey = normalizeRoutePairKey(origin.iata, dest.iata);
  if (!state.xpProgress.rewardedRoutePairs.includes(pairKey)) {
    state.xpProgress.rewardedRoutePairs.push(pairKey);
    totalAward += XP_REWARDS.newUniqueRoute;
  }

  for (const ap of [origin, dest]) {
    if (!state.xpProgress.rewardedDestinations.includes(ap.iata)) {
      state.xpProgress.rewardedDestinations.push(ap.iata);
      totalAward += XP_REWARDS.newDestinationAirport;
    }
    if (!state.xpProgress.rewardedCountries.includes(ap.countryCode)) {
      state.xpProgress.rewardedCountries.push(ap.countryCode);
      if (origin.countryCode !== dest.countryCode) {
        totalAward += XP_REWARDS.newInternationalCountry;
      }
    }
  }

  if (totalAward <= 0) return null;
  return grantXpToState(state, totalAward, `New route ${origin.iata} ↔ ${dest.iata}`);
}
