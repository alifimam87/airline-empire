// src/engine/CompetitorAI.ts
import type { Airport, Competitor, GameNotification, GameStage, Route } from '../types';
import { AIRCRAFT_MODELS_BY_ID } from '../data/aircraft';
import { calculateDistance } from '../lib/utils';

export interface CompetitorTickOutput {
  competitors: Competitor[];
  notifications: Omit<GameNotification, 'id' | 'timestamp' | 'read'>[];
}

const STAGE_ORDER: GameStage[] = ['startup', 'regional', 'national', 'international', 'global'];

export class CompetitorAI {
  /**
   * Simulate monthly independent growth, pricing wars, fleet orders, hub expansion,
   * mergers, and bankruptcies for all AI airlines.
   */
  processMonth(
    competitors: Competitor[],
    playerRoutes: Route[],
    airports: Airport[],
    fuelPrice: number,
    economyIndex: number,
    aggressivenessScale = 1.0
  ): CompetitorTickOutput {
    const notifications: Omit<GameNotification, 'id' | 'timestamp' | 'read'>[] = [];
    const updated: Competitor[] = competitors.map(c => ({
      ...c,
      fleet: c.fleet.map(f => ({ ...f })),
      routes: [...c.routes],
      secondaryHubs: [...(c.secondaryHubs ?? [])],
    }));

    const fuelDrag = fuelPrice / 0.82; // >1 means expensive fuel

    for (const comp of updated) {
      if (!comp.isActive) continue;

      const totalFleet = comp.fleet.reduce((s, f) => s + f.count, 0);
      const stageRevScale =
        comp.stage === 'global' ? 3_600_000 :
        comp.stage === 'international' ? 3_200_000 :
        comp.stage === 'national' ? 2_600_000 : 2_000_000;
      const baseNetworkRev = (comp.routes.length * 15_000_000 + totalFleet * stageRevScale) * economyIndex * (0.76 + comp.reputation / 280);
      const revFromRoutes = baseNetworkRev * (0.93 + Math.random() * 0.14);
      const overlapCount = comp.routes.filter(rc =>
        playerRoutes.some(pr => `${pr.originIata}-${pr.destIata}` === rc || `${pr.destIata}-${pr.originIata}` === rc)
      ).length;

      // Competition lowers margins slightly
      const competitionMarginDrag = Math.max(0.75, 1 - overlapCount * 0.025);
      comp.monthlyRevenue = Math.round(Math.max(8_000_000, revFromRoutes * competitionMarginDrag));

      const rawOpFactor = 0.82 + (fuelDrag - 1) * 0.22 + (1 - comp.priceModifier) * 0.14;
      const opCostFactor = Math.max(0.74, Math.min(1.04, rawOpFactor));
      comp.monthlyExpenses = Math.round(comp.monthlyRevenue * opCostFactor + totalFleet * 145_000);

      const monthlyNet = comp.monthlyRevenue - comp.monthlyExpenses;
      comp.cash += monthlyNet;

      const actionRoll = Math.random();
      const actionThreshold = comp.aggressiveness * 0.65 * aggressivenessScale;

      if (monthlyNet > 0 && comp.cash > 120_000_000 && actionRoll < actionThreshold) {
        // Choose an expansion action
        const subRoll = Math.random();
        if (subRoll < 0.45 && airports.length > 0) {
          // Open a new realistic route from primary or secondary hub
          const baseHubs = [comp.hub, ...(comp.secondaryHubs ?? [])];
          const chosenHubCode = baseHubs[Math.floor(Math.random() * baseHubs.length)];
          const hubAirport = airports.find(a => a.iata === chosenHubCode) ?? airports.find(a => a.iata === comp.hub);
          if (hubAirport) {
            const minDist = comp.stage === 'regional' ? 350 : 600;
            const maxDist = comp.stage === 'regional' ? 4200 : 12500;
            const candidates = airports
              .filter(a => {
                if (a.iata === hubAirport.iata || a.size === 'small') return false;
                const codeA = `${hubAirport.iata}-${a.iata}`;
                const codeB = `${a.iata}-${hubAirport.iata}`;
                if (comp.routes.includes(codeA) || comp.routes.includes(codeB)) return false;
                const dist = calculateDistance(hubAirport.lat, hubAirport.lng, a.lat, a.lng);
                return dist > minDist && dist < maxDist;
              })
              .sort((a, b) => (b.maxCapacity ?? 0) - (a.maxCapacity ?? 0));

            if (candidates.length > 0) {
              const poolSize = Math.min(45, candidates.length);
              const target = candidates[Math.floor(Math.random() * poolSize)];
              if (target) {
                const newRoute = `${hubAirport.iata}-${target.iata}`;
                comp.routes.push(newRoute);
                comp.recentAction = `Opened new route ${newRoute}`;

                // Notify if competing directly with player
                const competesWithPlayer = playerRoutes.some(
                  pr => (pr.originIata === hubAirport.iata && pr.destIata === target.iata) ||
                        (pr.destIata === hubAirport.iata && pr.originIata === target.iata)
                );
                if (competesWithPlayer) {
                  notifications.push({
                    type: 'warning',
                    title: `Competitor Entered ${newRoute}`,
                    message: `${comp.name} launched competing service on ${hubAirport.iata} ↔ ${target.iata}.`,
                    category: 'competitor',
                  });
                }
              }
            }
          }
        } else if (subRoll < 0.75) {
          // Buy aircraft
          const modelId = comp.stage === 'regional' ? 'a320neo' : comp.stage === 'national' ? '737-max8' : '787-9';
          const model = AIRCRAFT_MODELS_BY_ID[modelId];
          if (model && comp.cash > model.price * 1.3) {
            const entry = comp.fleet.find(f => f.modelId === modelId);
            if (entry) entry.count += 1;
            else comp.fleet.push({ modelId, count: 1 });
            comp.cash -= model.price * 0.85;
            comp.recentAction = `Acquired ${model.fullName}`;
          }
        } else if (subRoll < 0.90) {
          // Price cut war
          comp.priceModifier = Math.max(0.75, Math.round((comp.priceModifier - 0.05) * 100) / 100);
          comp.recentAction = `Cut fares by 5% across network`;
          if (overlapCount > 0) {
            notifications.push({
              type: 'warning',
              title: 'Competitor Fare War',
              message: `${comp.name} lowered ticket prices by 5%, pressuring ${overlapCount} shared route(s).`,
              category: 'competitor',
            });
          }
        } else if ((comp.secondaryHubs?.length ?? 0) < 3 && airports.length > 0) {
          // Hub expansion
          const candidateHubs = airports.filter(
            a => a.hub && a.iata !== comp.hub && !comp.secondaryHubs?.includes(a.iata)
          );
          if (candidateHubs.length > 0) {
            const pick = candidateHubs[Math.floor(Math.random() * candidateHubs.length)];
            comp.secondaryHubs = [...(comp.secondaryHubs ?? []), pick.iata];
            comp.recentAction = `Opened secondary hub at ${pick.iata}`;
          }
        }
      } else if (monthlyNet < 0) {
        // Defensive pruning while keeping core network intact
        const minCoreRoutes = Math.max(5, Math.min(12, Math.floor(totalFleet / 6)));
        if (comp.routes.length > minCoreRoutes && Math.random() < 0.25) {
          const removed = comp.routes.pop();
          comp.recentAction = `Suspended unprofitable route ${removed}`;
        }
        comp.priceModifier = Math.min(1.15, Math.round((comp.priceModifier + 0.03) * 100) / 100);
      }

      // Stage progression for AI
      const fleetCount = comp.fleet.reduce((s, f) => s + f.count, 0);
      let newStage: GameStage = 'startup';
      if (fleetCount >= 100 && comp.routes.length >= 12) newStage = 'global';
      else if (fleetCount >= 50) newStage = 'international';
      else if (fleetCount >= 20) newStage = 'national';
      else if (fleetCount >= 8) newStage = 'regional';
      if (STAGE_ORDER.indexOf(newStage) > STAGE_ORDER.indexOf(comp.stage)) {
        comp.stage = newStage;
      }

      // Bankruptcy or Merger if cash falls deeply negative
      if (comp.cash < -100_000_000) {
        const acquirer = updated.find(
          other => other.id !== comp.id && other.isActive && other.cash > 400_000_000
        );
        if (acquirer && Math.random() < 0.5) {
          // Merger
          comp.isActive = false;
          comp.mergedInto = acquirer.name;
          comp.recentAction = `Merged into ${acquirer.name}`;
          acquirer.routes = Array.from(new Set([...acquirer.routes, ...comp.routes.slice(0, 3)]));
          acquirer.recentAction = `Acquired ${comp.name}`;
          notifications.push({
            type: 'info',
            title: 'Industry Merger',
            message: `${comp.name} has been acquired and merged into ${acquirer.name}!`,
            category: 'competitor',
          });
        } else {
          // Bankruptcy
          comp.isActive = false;
          comp.recentAction = 'Filed for bankruptcy';
          notifications.push({
            type: 'info',
            title: 'Competitor Bankrupt',
            message: `${comp.name} has ceased operations due to insolvency! Market demand is up for grabs.`,
            category: 'competitor',
          });
        }
      }
    }

    return { competitors: updated, notifications };
  }
}

export const competitorAI = new CompetitorAI();
