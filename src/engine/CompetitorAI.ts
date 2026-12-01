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
      const baseRevPerRoute = 12_000_000 * economyIndex * (0.7 + comp.reputation / 200);
      const revFromRoutes = comp.routes.length * baseRevPerRoute * (0.9 + Math.random() * 0.2);
      const overlapCount = comp.routes.filter(rc =>
        playerRoutes.some(pr => `${pr.originIata}-${pr.destIata}` === rc || `${pr.destIata}-${pr.originIata}` === rc)
      ).length;

      // Competition lowers margins slightly
      const competitionMarginDrag = 1 - overlapCount * 0.03;
      comp.monthlyRevenue = Math.round(Math.max(5_000_000, revFromRoutes * competitionMarginDrag));

      const opCostFactor = (0.84 + (fuelDrag - 1) * 0.28 + (1 - comp.priceModifier) * 0.15);
      comp.monthlyExpenses = Math.round(comp.monthlyRevenue * opCostFactor + totalFleet * 220_000);

      const monthlyNet = comp.monthlyRevenue - comp.monthlyExpenses;
      comp.cash += monthlyNet;

      const actionRoll = Math.random();
      const actionThreshold = comp.aggressiveness * 0.65 * aggressivenessScale;

      if (monthlyNet > 0 && comp.cash > 120_000_000 && actionRoll < actionThreshold) {
        // Choose an expansion action
        const subRoll = Math.random();
        if (subRoll < 0.42 && airports.length > 0) {
          // Open a new route from hub
          const hubAirport = airports.find(a => a.iata === comp.hub);
          if (hubAirport) {
            const candidates = airports.filter(a => {
              if (a.iata === comp.hub) return false;
              const codeA = `${comp.hub}-${a.iata}`;
              const codeB = `${a.iata}-${comp.hub}`;
              if (comp.routes.includes(codeA) || comp.routes.includes(codeB)) return false;
              const dist = calculateDistance(hubAirport.lat, hubAirport.lng, a.lat, a.lng);
              return dist > 400 && dist < 11000;
            });
            if (candidates.length > 0) {
              const target = candidates[Math.floor(Math.random() * Math.min(6, candidates.length))];
              const newRoute = `${comp.hub}-${target.iata}`;
              comp.routes.push(newRoute);
              comp.recentAction = `Opened new route ${newRoute}`;

              // Notify if competing directly with player
              const competesWithPlayer = playerRoutes.some(
                pr => (pr.originIata === comp.hub && pr.destIata === target.iata) ||
                      (pr.destIata === comp.hub && pr.originIata === target.iata)
              );
              if (competesWithPlayer) {
                notifications.push({
                  type: 'warning',
                  title: `Competitor Entered ${newRoute}`,
                  message: `${comp.name} launched competing service on ${comp.hub} ↔ ${target.iata}.`,
                  category: 'competitor',
                });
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
        // Defensive pruning
        if (comp.routes.length > 3 && Math.random() < 0.35) {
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
