// src/engine/SimulationEngine.ts
import type {
  Achievement,
  FinancialReport,
  GameEvent,
  GameNotification,
  GameStage,
  GameState,
} from '../types';
import { DIFFICULTIES, GAME_CONFIG, LEVEL_DEFINITIONS, STAGE_REQUIREMENTS, getLevelMetricValue } from '../data/gameConfig';
import { XP_REWARDS } from '../data/levelConfig';
import { WORLD_SCENARIOS } from '../data/worldScenarios';
import { AIRPORTS, AIRPORTS_BY_IATA } from '../data/airports';
import { addDays, generateId, getMonthYear } from '../lib/utils';
import { routeSimulator } from './RouteSimulator';
import { aircraftManager } from './AircraftManager';
import { financialEngine } from './FinancialEngine';
import { competitorAI } from './CompetitorAI';
import { grantUniqueObjectiveXp, grantXpToState } from './LevelSystem';
import { generateCharterContracts } from './CharterGenerator';
import { validateFleetSchedule } from './FlightSchedule';

const STAGE_ORDER: GameStage[] = ['startup', 'regional', 'national', 'international', 'global'];

export class SimulationEngine {
  /**
   * Pure daily simulation step mutating a draft GameState (designed for Zustand Immer).
   */
  processDay(state: GameState): void {
    if (state.isPaused || !state.isRunning || state.isBankrupt) return;

    // Block advancing day if there is a critical schedule overlap error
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

    const prevDate = new Date(state.gameDate);
    const nextDate = addDays(prevDate, 1);
    state.gameDate = nextDate.toISOString();

    const diff = DIFFICULTIES.find(d => d.id === state.difficulty) ?? DIFFICULTIES[1];
    const currentMonthKey = getMonthYear(nextDate);

    // If month rolled over, finalize previous month BEFORE resetting accumulator
    if (prevDate.getMonth() !== nextDate.getMonth()) {
      this.processMonthEnd(state, prevDate, diff.competitorAggressiveness);
      state.currentMonthAccumulator = {
        monthKey: currentMonthKey,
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
      };
    }

    // 1. Update aircraft under maintenance (countdown)
    for (const ac of state.fleet) {
      if (ac.status === 'maintenance' && ac.maintenanceDaysRemaining > 0) {
        ac.maintenanceDaysRemaining -= 1;
        if (ac.maintenanceDaysRemaining <= 0) {
          ac.maintenanceDaysRemaining = 0;
          ac.condition = 1.0;
          ac.status = (ac.assignedRouteIds?.length || ac.assignedRouteId) ? 'active' : 'idle';
          ac.maintenanceDueDate = addDays(nextDate, 90).toISOString();
          const acRouteIds = ac.assignedRouteIds?.length
            ? ac.assignedRouteIds
            : ac.assignedRouteId ? [ac.assignedRouteId] : [];
          for (const rId of acRouteIds) {
            const route = state.routes.find(r => r.id === rId);
            if (!route) continue;
            if (route.status === 'suspended') {
              route.status = 'active';
            }
            // Auto-return temporary substitute aircraft back to Idle once the primary aircraft finishes maintenance
            for (const subAc of state.fleet) {
              if (subAc.id === ac.id) continue;
              if (!subAc.temporarySubstituteRouteIds?.includes(rId)) continue;

              const currentRouteAcIds = route.assignedAircraftIds ?? (route.assignedAircraftId ? [route.assignedAircraftId] : []);
              const nextIds = currentRouteAcIds.filter(id => id !== subAc.id);
              route.assignedAircraftIds = nextIds;
              route.assignedAircraftId = nextIds[0] ?? null;

              subAc.temporarySubstituteRouteIds = subAc.temporarySubstituteRouteIds.filter(id => id !== rId);
              const remainingRoutes = state.routes.filter(r =>
                (r.assignedAircraftIds ?? (r.assignedAircraftId ? [r.assignedAircraftId] : [])).includes(subAc.id)
              );
              subAc.assignedRouteIds = remainingRoutes.map(r => r.id);
              subAc.assignedRouteId = remainingRoutes[0]?.id ?? null;
              subAc.routeId = subAc.assignedRouteId;
              if (remainingRoutes.length === 0) {
                subAc.assignedRouteLabel = undefined;
                subAc.utilizationRate = 0;
                if (subAc.status === 'active') subAc.status = 'idle';
              } else {
                subAc.assignedRouteLabel = remainingRoutes.map(r => `${r.originIata}→${r.destIata}`).join(' · ');
                subAc.utilizationRate = aircraftManager.calculateUtilizationRate(subAc, state.routes);
              }

              this.pushNotification(state, {
                type: 'info',
                title: 'Pesawat Pengganti Kembali Idle',
                message: `${subAc.registration} otomatis dilepas dari rute ${route.originIata}→${route.destIata} karena ${ac.registration} telah selesai Maintenance.`,
                category: 'fleet',
              });
            }
          }
          this.pushNotification(state, {
            type: 'success',
            title: 'Maintenance Complete',
            message: `${ac.registration} (${ac.modelName}) passed inspection and returned to service.`,
            category: 'fleet',
          });
        }
      }
    }

    // 1b. Update active world scenario countdown & guarantee >= 1 event every 3 months (<= 75 days)
    if (state.activeScenario) {
      state.activeScenario.daysRemaining -= 1;
      if (state.activeScenario.daysRemaining <= 0) {
        this.pushNotification(state, {
          type: 'info',
          title: `Skenario Selesai: ${state.activeScenario.titleId}`,
          message: 'Kondisi pasar penerbangan berangsur kembali normal.',
          category: 'market',
        });
        state.activeScenario = null;
      }
      state.daysSinceLastScenario = 0;
    } else {
      state.daysSinceLastScenario = (state.daysSinceLastScenario ?? 0) + 1;
      const mustTrigger = state.daysSinceLastScenario >= 75;
      if (mustTrigger || Math.random() < 0.022) {
        this.triggerRandomWorldEvent(state, nextDate);
        state.daysSinceLastScenario = 0;
      }
    }

    // 2. Simulate each active route
    const fleetMap = new Map(state.fleet.map(a => [a.id, a]));
    let dailyDelayed = 0;
    let dailyFlights = 0;
    let dailyRouteProfit = 0;
    let dailyRevenueTotal = 0;
    let dailyExpensesTotal = 0;
    let dailyPassengersTotal = 0;
    let totalLf = 0;
    let activeRouteSamples = 0;

    const scenarioDemandMult = state.activeScenario?.demandMultiplier ?? 1;
    const scenarioFuelMult = state.activeScenario?.fuelMultiplier ?? 1;
    const scenarioCostMult = state.activeScenario?.costMultiplier ?? 1;

    const codeshareBoost = 1 + Math.min(0.20, (state.codesharePartners?.length ?? 0) * 0.08);
    const allianceBoost = state.allianceName ? 1.05 : 1.0;
    const ffpBoost = 1 + (state.airline?.ffpTier ?? 0) * 0.03;

    // Effective fuel price after active Fuel Hedge Contract
    const activeHedge = state.fuelHedge;
    const effectiveSpotFuelPrice = state.fuelPrice * scenarioFuelMult;
    const effectiveHedgedFuelPrice =
      activeHedge && effectiveSpotFuelPrice > activeHedge.lockedPricePerLiter
        ? effectiveSpotFuelPrice * (1 - activeHedge.coveragePct) +
          activeHedge.lockedPricePerLiter * activeHedge.coveragePct
        : effectiveSpotFuelPrice;
    const hedgeDiscountRatio =
      effectiveSpotFuelPrice > 0 ? effectiveHedgedFuelPrice / effectiveSpotFuelPrice : 1;

    for (const route of state.routes) {
      if (route.status !== 'active') continue;

      const routeAcIds = route.assignedAircraftIds?.length
        ? route.assignedAircraftIds
        : route.assignedAircraftId
          ? [route.assignedAircraftId]
          : [];
      const assignedAircraft = routeAcIds
        .map(id => fleetMap.get(id))
        .filter((a): a is NonNullable<typeof a> => !!a);
      const origin = AIRPORTS_BY_IATA[route.originIata];
      const dest = AIRPORTS_BY_IATA[route.destIata];

      const promoBoost = (route.promoDaysRemaining ?? 0) > 0 ? 1.22 : 1.0;
      const wifiBoost = assignedAircraft.some(a => a.hasWifiAndIfe) ? 1.04 : 1.0;
      const vipLoungeBoost =
        state.airline?.vipLoungeHubs?.includes(route.originIata) ||
        state.airline?.vipLoungeHubs?.includes(route.destIata)
          ? 1.05
          : 1.0;

      if ((route.promoDaysRemaining ?? 0) > 0) {
        route.promoDaysRemaining = Math.max(0, (route.promoDaysRemaining ?? 0) - 1);
      }

      // Dynamic Auto-Pricing Engine
      if (route.pricingStrategy && route.pricingStrategy !== 'manual') {
        const marketBase = Math.max(30, route.referencePrice || 100);
        const targetFactor =
          route.pricingStrategy === 'undercut'
            ? 0.88
            : route.pricingStrategy === 'premium_yield'
              ? 1.16
              : 1.0;
        const targetEcon = Math.max(25, Math.round(marketBase * targetFactor));
        route.prices = {
          economy: targetEcon,
          business: Math.round(targetEcon * 2.6),
          first: Math.round(targetEcon * 5.2),
        };
      }

      const effectiveDemandMultiplier =
        diff.demandMultiplier *
        scenarioDemandMult *
        codeshareBoost *
        ffpBoost *
        promoBoost *
        wifiBoost *
        vipLoungeBoost *
        (route.type === 'international' ? allianceBoost : 1);

      const res = routeSimulator.simulateRouteDay(
        route,
        assignedAircraft,
        origin,
        dest,
        state.airline,
        state.competitors,
        state.hubs,
        state.routes,
        state.fuelPrice,
        state.economyIndex,
        nextDate,
        effectiveDemandMultiplier,
        diff.fuelCostMultiplier * scenarioFuelMult * hedgeDiscountRatio
      );

      if (activeHedge && hedgeDiscountRatio < 1 && res.flightsFlown > 0) {
        const unhedgedFuel = Math.round(res.fuelCost / hedgeDiscountRatio);
        activeHedge.totalSaved += Math.max(0, unhedgedFuel - res.fuelCost);
      }

      // Apply scenario non-fuel cost multiplier (e.g. USD surge / airport fee hike)
      const adjustedOpsCost = Math.round(res.opsCost * scenarioCostMult);
      const opsDelta = adjustedOpsCost - res.opsCost;
      if (opsDelta !== 0 && res.flightsFlown > 0) {
        res.opsCost = adjustedOpsCost;
        res.totalExpenses += opsDelta;
        res.profit -= opsDelta;
      }

      // Alliance international hub slot fee discount (-15%)
      if (state.allianceName && route.type === 'international' && res.flightsFlown > 0 && res.airportFees > 0) {
        const slotDiscount = Math.round(res.airportFees * 0.15);
        res.airportFees = Math.max(0, res.airportFees - slotDiscount);
        res.totalExpenses = Math.max(0, res.totalExpenses - slotDiscount);
        res.profit += slotDiscount;
      }

      // Update live route metrics
      route.loadFactor = res.loadFactor;
      route.economyLoadFactor = res.economyLF;
      route.businessLoadFactor = res.businessLF;
      route.firstLoadFactor = res.firstLF;
      route.dailyDemand = res.dailyDemand;
      route.connectingPassengers = res.connectingPassengers;
      route.competitorCount = state.competitors.filter(
        c => c.isActive && (c.routes.includes(`${route.originIata}-${route.destIata}`) || c.routes.includes(`${route.destIata}-${route.originIata}`))
      ).length;

      if (res.flightsFlown > 0) {
        state.cash += res.profit;

        // Rolling 30-day smoothing + cumulative stats
        route.monthlyRevenue = Math.round(route.monthlyRevenue * (29 / 30) + res.totalRevenue);
        route.monthlyExpenses = Math.round(route.monthlyExpenses * (29 / 30) + res.totalExpenses);
        route.monthlyProfit = route.monthlyRevenue - route.monthlyExpenses;
        route.monthlyFuelCost = Math.round(route.monthlyFuelCost * (29 / 30) + res.fuelCost);
        route.monthlyAirportFees = Math.round(route.monthlyAirportFees * (29 / 30) + res.airportFees);
        route.monthlyPassengers = Math.round(route.monthlyPassengers * (29 / 30) + res.passengers);

        route.stats.totalFlights += res.flightsFlown;
        route.stats.totalPassengers += res.passengers;
        route.stats.totalCargoTonnes += res.cargoTonnes;
        route.stats.totalRevenue += res.totalRevenue;
        route.stats.totalExpenses += res.totalExpenses;
        route.stats.netProfit += res.profit;
        route.stats.delayedFlights += res.delayedFlights;
        route.stats.cancelledFlights += res.cancelledFlights;
        route.stats.co2Tonnes += res.co2Tonnes;
        route.stats.onTimeRate = route.stats.totalFlights > 0
          ? 1 - (route.stats.delayedFlights + route.stats.cancelledFlights) / route.stats.totalFlights
          : 1;

        // Accumulate monthly financial totals
        state.currentMonthAccumulator.passengerRevenue += res.passengerRevenue;
        state.currentMonthAccumulator.cargoRevenue += res.cargoRevenue;
        state.currentMonthAccumulator.ancillaryRevenue += res.ancillaryRevenue;
        state.currentMonthAccumulator.fuelExpense += res.fuelCost;
        state.currentMonthAccumulator.airportExpense += res.airportFees;
        state.currentMonthAccumulator.otherExpense += res.opsCost;
        state.currentMonthAccumulator.passengersCarried += res.passengers;
        state.currentMonthAccumulator.flightsOperated += res.flightsFlown;

        state.totalPassengersAllTime += res.passengers;
        state.totalFlightsAllTime += res.flightsFlown;

        dailyFlights += res.flightsFlown;
        dailyDelayed += res.delayedFlights + res.cancelledFlights;
        dailyRouteProfit += res.profit;
        dailyRevenueTotal += res.totalRevenue;
        dailyExpensesTotal += res.totalExpenses;
        dailyPassengersTotal += res.passengers;
        totalLf += res.loadFactor;
        activeRouteSamples += 1;

        // Per-aircraft wear & economics across all aircraft assigned to this route
        for (const acRes of res.perAircraft) {
          const ac = fleetMap.get(acRes.aircraftId);
          if (!ac) continue;
          const wear = aircraftManager.applyDailyWear(ac, acRes.flightHours);
          const wasAlerted = ac.condition <= GAME_CONFIG.maintenanceAlertThreshold;
          ac.condition = wear.condition;
          ac.totalFlightHours = wear.totalFlightHours;
          ac.ageYears = wear.ageYears;
          ac.totalRevenueGenerated += acRes.revenue;
          ac.totalFuelCost += acRes.fuelCost;
          ac.utilizationRate = aircraftManager.calculateUtilizationRate(ac, state.routes);

          const threshold = state.autoMaintenanceThreshold ?? 0.75;
          if (state.autoMaintenance && ac.condition <= threshold && ac.status !== 'maintenance') {
            const maintCost = aircraftManager.calculateMaintenanceCost(ac);
            if (state.cash >= maintCost) {
              state.cash -= maintCost;
              ac.status = 'maintenance';
              ac.maintenanceDaysRemaining = ac.condition < 0.4 ? 4 : 2;
              ac.totalMaintenanceCost += maintCost;
              ac.maintenanceHistory.unshift({
                id: generateId(),
                date: state.gameDate,
                type: ac.condition < 0.4 ? 'heavy' : 'line',
                cost: maintCost,
                description: `Auto-maintenance (${Math.round(ac.condition * 100)}% condition)`,
              });
              state.currentMonthAccumulator.maintenanceExpense += maintCost;
              state.transactions.unshift({
                id: generateId(),
                date: state.gameDate,
                type: 'expense_maintenance',
                amount: -maintCost,
                description: `Auto-maintenance for ${ac.registration}`,
                aircraftId: ac.id,
              });
              this.pushNotification(state, {
                type: 'info',
                title: `Auto-Maintenance: ${ac.registration}`,
                message: `Sent to hangar for ${ac.maintenanceDaysRemaining}-day check ($${maintCost.toLocaleString()}).`,
                category: 'fleet',
              });
              continue;
            } else if (!wasAlerted) {
              this.pushNotification(state, {
                type: 'warning',
                title: 'Auto-Maintenance Skipped',
                message: `Not enough cash ($${maintCost.toLocaleString()} needed) to auto-maintain ${ac.registration}.`,
                category: 'fleet',
              });
            }
          }

          if (wear.mustGround) {
            ac.status = 'grounded';
            const remainingActive = assignedAircraft.some(
              other => other.id !== ac.id && other.status === 'active'
            );
            if (!remainingActive) {
              route.status = 'suspended';
            }
            this.pushNotification(state, {
              type: 'danger',
              title: 'Aircraft Grounded!',
              message: `${ac.registration} exceeded safety wear limits and was grounded. Schedule maintenance immediately.`,
              category: 'fleet',
            });
          } else if (wear.needsAlert && !wasAlerted) {
            this.pushNotification(state, {
              type: 'warning',
              title: 'Maintenance Recommended',
              message: `${ac.registration} (${ac.modelName}) condition dropped below 80%.`,
              category: 'fleet',
            });
          }
        }
      }
    }

    // 3. Daily fuel price drift
    state.fuelPrice = financialEngine.applyFuelPriceFluctuation(state.fuelPrice);

    // 4. Update airline reputation dynamically based on service quality, crew readiness, fleet condition & punctuality
    if (state.airline && dailyFlights > 0) {
      const activeFleetCount = state.fleet.filter(a => a.status === 'active').length;
      const requiredPilots = activeFleetCount * 4;
      const requiredCabinCrew = activeFleetCount * 8;
      const crewShortagePenalty =
        (state.airline.staff.pilots < requiredPilots || state.airline.staff.cabinCrew < requiredCabinCrew) ? 8 : 0;
      const crewTrainingBonus = (state.airline.staff.crewTrainingLevel ?? 0) * 2.5;
      const otp = 1 - dailyDelayed / dailyFlights;
      const avgCondition = state.fleet.length > 0
        ? state.fleet.reduce((s, a) => s + a.condition, 0) / state.fleet.length
        : 1.0;
      const serviceTarget = Math.min(99, 55 + state.airline.staff.serviceQualityLevel * 8 + crewTrainingBonus * 0.5);
      const safetyTarget = Math.min(99, 65 + avgCondition * 34);
      const punctualityTarget = Math.max(40, Math.min(99, otp * 100 + crewTrainingBonus - crewShortagePenalty));
      const avgPriceRatio = state.routes.length > 0
        ? state.routes.reduce((s, r) => s + r.referencePrice / Math.max(20, r.prices.economy), 0) / state.routes.length
        : 1.0;
      const valueTarget = Math.min(98, Math.max(30, 50 + avgPriceRatio * 28));

      const b = state.airline.reputationBreakdown;
      b.safety = Math.round(b.safety * 0.95 + safetyTarget * 0.05);
      b.service = Math.round(b.service * 0.95 + serviceTarget * 0.05);
      b.punctuality = Math.round(b.punctuality * 0.92 + punctualityTarget * 0.08);
      b.value = Math.round(b.value * 0.95 + valueTarget * 0.05);
      state.airline.reputation = Math.round((b.safety + b.service + b.punctuality + b.value) / 4);
      state.airline.loyaltyScore = Math.round(state.airline.loyaltyScore * 0.98 + state.airline.reputation * 0.02);
    }

    // 5. Daily XP Earning (flight operations, profitable ops, high passenger satisfaction)
    if (dailyFlights > 0) {
      let dailyXp = Math.min(XP_REWARDS.dailyFlightXpCap, dailyFlights * XP_REWARDS.flightCompleted);
      if (dailyRouteProfit > 0) {
        dailyXp += XP_REWARDS.dailyProfitableOps;
      }
      const avgDailyLf = activeRouteSamples > 0 ? totalLf / activeRouteSamples : 0;
      if ((state.airline?.reputation ?? 0) >= 72 && avgDailyLf >= 0.75) {
        dailyXp += XP_REWARDS.highSatisfactionDay;
      }
      grantXpToState(state, dailyXp, 'Flight operations');
    }

    // 6. Record daily performance snapshot (up to 365 days) for Daily/Weekly/Monthly/Yearly charts
    if (!state.dailyReports) state.dailyReports = [];
    state.dailyReports.push({
      date: nextDate.toISOString(),
      revenue: Math.round(dailyRevenueTotal),
      expenses: Math.round(dailyExpensesTotal),
      profit: Math.round(dailyRouteProfit),
      passengers: Math.round(dailyPassengersTotal),
    });
    if (state.dailyReports.length > 365) {
      state.dailyReports = state.dailyReports.slice(-365);
    }

    // 6b. Detect active routes with 0 operational aircraft (e.g., all assigned planes in maintenance/grounded)
    const coverageAlerts: NonNullable<GameState['routeCoverageAlerts']> = [];
    for (const route of state.routes) {
      if (route.status !== 'active') continue;
      const routeAcIds = route.assignedAircraftIds?.length
        ? route.assignedAircraftIds
        : route.assignedAircraftId
          ? [route.assignedAircraftId]
          : [];
      const assigned = routeAcIds
        .map(id => fleetMap.get(id))
        .filter((a): a is NonNullable<typeof a> => !!a);
      const operational = assigned.filter(a => a.status !== 'maintenance' && a.status !== 'grounded');
      if (operational.length === 0) {
        // Auto-dispatch an eligible Standby Reserve aircraft if available
        const reserveAc = state.fleet.find(a =>
          a.isStandbyReserve === true &&
          a.status === 'idle' &&
          !a.assignedRouteId &&
          !(a.assignedRouteIds?.length) &&
          a.range >= route.distanceKm &&
          (route.type === 'cargo' ? a.category === 'cargo' : a.category !== 'cargo')
        );
        if (reserveAc) {
          const nextIds = Array.from(new Set([...routeAcIds, reserveAc.id]));
          route.assignedAircraftIds = nextIds;
          if (!route.assignedAircraftId) route.assignedAircraftId = reserveAc.id;
          reserveAc.status = 'active';
          reserveAc.assignedRouteId = route.id;
          reserveAc.assignedRouteIds = [route.id];
          reserveAc.routeId = route.id;
          reserveAc.temporarySubstituteRouteIds = Array.from(
            new Set([...(reserveAc.temporarySubstituteRouteIds ?? []), route.id])
          );
          reserveAc.assignedRouteLabel = `${route.originIata}→${route.destIata}`;
          reserveAc.utilizationRate = aircraftManager.calculateUtilizationRate(reserveAc, state.routes);

          this.pushNotification(state, {
            type: 'success',
            title: `Pesawat Cadangan Aktif: ${reserveAc.registration}`,
            message: `${reserveAc.registration} (${reserveAc.modelName}) otomatis mengisi rute ${route.originIata}→${route.destIata} sementara pesawat utama tidak beroperasi.`,
            category: 'fleet',
          });
          continue;
        }

        const hasMaint = assigned.some(a => a.status === 'maintenance');
        const hasGrounded = assigned.some(a => a.status === 'grounded');
        coverageAlerts.push({
          routeId: route.id,
          flightNumber: route.flightNumber,
          originIata: route.originIata,
          destIata: route.destIata,
          distanceKm: route.distanceKm,
          reason: hasMaint ? 'maintenance' : hasGrounded ? 'grounded' : 'unassigned',
          affectedRegistrations: assigned.map(a => a.registration),
        });
      }
    }
    state.routeCoverageAlerts = coverageAlerts;

    // 6c. Fuel Hedge countdown & Active Charter Contract completion
    if (state.fuelHedge) {
      state.fuelHedge.daysRemaining -= 1;
      if (state.fuelHedge.daysRemaining <= 0) {
        this.pushNotification(state, {
          type: 'info',
          title: 'Kontrak Fuel Hedging Berakhir',
          message: `Kontrak kunci harga avtur selesai dengan total penghematan ${state.fuelHedge.totalSaved > 0 ? `$${state.fuelHedge.totalSaved.toLocaleString()}` : '$0'}.`,
          category: 'finance',
        });
        state.fuelHedge = null;
      }
    }

    if (state.activeCharters && state.activeCharters.length > 0) {
      const stillRunning: typeof state.activeCharters = [];
      for (const ch of state.activeCharters) {
        ch.daysRemaining -= 1;
        if (ch.daysRemaining <= 0) {
          state.cash += ch.contract.payout;
          if (state.airline) {
            state.airline.reputation = Math.min(100, state.airline.reputation + ch.contract.reputationBonus);
          }
          const ac = fleetMap.get(ch.aircraftId);
          if (ac && ac.status === 'active' && !ac.assignedRouteId && !(ac.assignedRouteIds?.length)) {
            ac.status = 'idle';
          }
          grantXpToState(state, 45, `Charter ${ch.contract.originIata}↔${ch.contract.destIata}`);
          this.pushNotification(state, {
            type: 'success',
            title: 'Kontrak Charter Selesai!',
            message: `${ch.aircraftReg} menyelesaikan ${ch.contract.titleId}. Payout +$${(ch.contract.payout / 1_000_000).toFixed(2)}M & +${ch.contract.reputationBonus} Rep.`,
            category: 'route',
          });
        } else {
          stillRunning.push(ch);
        }
      }
      state.activeCharters = stillRunning;
    }

    // Refresh Charter Offers (keep 3 fresh offers)
    if (!state.charterOffers) state.charterOffers = [];
    state.charterOffers = state.charterOffers
      .map(o => ({ ...o, expiresInDays: o.expiresInDays - 1 }))
      .filter(o => o.expiresInDays > 0);
    if (state.charterOffers.length < 3) {
      const fresh = generateCharterContracts(
        state.hubs,
        state.playerLevel,
        state.isSandboxMode,
        3 - state.charterOffers.length
      );
      state.charterOffers.push(...fresh);
    }

    // 7. Check stage, achievements & objectives
    this.evaluateStageAndAchievements(state, nextDate);
  }

  /**
   * Monthly close: leases, payroll, hub fees, loan amortization, depreciation, taxes,
   * P&L snapshot, and AI competitor decisions.
   */
  private processMonthEnd(state: GameState, closedMonthDate: Date, competitorAggroScale: number): void {
    const acc = state.currentMonthAccumulator;
    const diff = DIFFICULTIES.find(d => d.id === state.difficulty) ?? DIFFICULTIES[1];

    // 1. Aircraft leases
    let leasingCost = 0;
    for (const ac of state.fleet) {
      if (ac.ownership === 'leased') {
        leasingCost += ac.monthlyLeaseCost;
      } else {
        // Monthly book depreciation
        const dep = financialEngine.calculateMonthlyDepreciation(ac);
        ac.currentValue = Math.max(ac.purchasePrice * 0.15, ac.currentValue - dep);
      }
    }

    // 2. Staff payroll (scales slightly with fleet size)
    if (state.airline) {
      const targetPilots = Math.max(4, state.fleet.length * 4);
      const targetCabin = Math.max(6, state.fleet.length * 8);
      const targetEngineers = Math.max(2, state.fleet.length * 2);
      const targetGround = Math.max(4, state.routes.length * 3);
      state.airline.staff.pilots = Math.max(state.airline.staff.pilots, targetPilots);
      state.airline.staff.cabinCrew = Math.max(state.airline.staff.cabinCrew, targetCabin);
      state.airline.staff.engineers = Math.max(state.airline.staff.engineers, targetEngineers);
      state.airline.staff.groundStaff = Math.max(state.airline.staff.groundStaff, targetGround);
      state.airline.staff.monthlyPayroll = financialEngine.calculateMonthlyPayroll(state.airline.staff);
    }
    const payrollCost = state.airline?.staff.monthlyPayroll ?? 0;

    // 3. Hub & marketing costs + Subsidiary monthly profit
    const hubCosts = state.hubs.reduce((s, h) => s + h.monthlyHubCost, 0);
    const marketingCost = state.airline?.marketingBudgetMonthly ?? 0;
    const subsidiaryIncome = (state.subsidiaries ?? []).reduce((s, sub) => s + sub.monthlyContribution, 0);
    if (subsidiaryIncome > 0) {
      state.cash += subsidiaryIncome;
      acc.ancillaryRevenue += subsidiaryIncome;
    }

    // 4. Baseline fleet maintenance reserve
    const baseMaint = state.fleet.reduce(
      (s, a) => s + a.maintenanceCostPerHour * 18 * diff.maintenanceCostMultiplier,
      0
    );

    // 5. Loan payments
    let interestPaid = 0;
    let principalPaid = 0;
    for (const loan of state.loans) {
      if (loan.remainingMonths <= 0) continue;
      const interest = loan.remainingBalance * (loan.interestRate / 12);
      const payment = Math.min(loan.remainingBalance + interest, loan.monthlyPayment);
      const principal = Math.max(0, payment - interest);
      loan.remainingBalance = Math.max(0, loan.remainingBalance - principal);
      loan.remainingMonths = Math.max(0, loan.remainingMonths - 1);
      interestPaid += interest;
      principalPaid += principal;
    }
    state.loans = state.loans.filter(l => l.remainingBalance > 1 && l.remainingMonths > 0);

    // Deduct monthly fixed obligations from cash
    const totalMonthlyFixed = leasingCost + payrollCost + hubCosts + marketingCost + baseMaint + interestPaid + principalPaid;
    state.cash -= totalMonthlyFixed;

    // Tally monthly totals
    const totalRevenue = acc.passengerRevenue + acc.cargoRevenue + acc.ancillaryRevenue;
    const depreciation = state.fleet.reduce((s, a) => s + financialEngine.calculateMonthlyDepreciation(a), 0);
    const totalMaintenance = acc.maintenanceExpense + baseMaint;
    const totalAirport = acc.airportExpense + hubCosts;
    const totalOther = acc.otherExpense + marketingCost;

    const preTaxProfit =
      totalRevenue -
      (acc.fuelExpense + totalMaintenance + payrollCost + totalAirport + leasingCost + interestPaid + totalOther);
    const taxes = financialEngine.calculateMonthlyTax(preTaxProfit);
    state.cash -= taxes;

    const totalExpenses =
      acc.fuelExpense + totalMaintenance + payrollCost + totalAirport + leasingCost + depreciation + interestPaid + taxes + totalOther;
    const netProfit = totalRevenue - totalExpenses;

    const avgLF = state.routes.length > 0
      ? state.routes.reduce((s, r) => s + r.loadFactor, 0) / state.routes.length
      : 0;

    const valuation = financialEngine.calculateCompanyValuation(
      state.cash, state.fleet, state.routes, state.loans, state.monthlyReports
    );

    const report: FinancialReport = {
      id: generateId(),
      date: closedMonthDate.toISOString(),
      monthLabel: getMonthYear(closedMonthDate),
      passengerRevenue: Math.round(acc.passengerRevenue),
      cargoRevenue: Math.round(acc.cargoRevenue),
      ancillaryRevenue: Math.round(acc.ancillaryRevenue),
      revenue: Math.round(totalRevenue),
      expenses: {
        fuel: Math.round(acc.fuelExpense),
        maintenance: Math.round(totalMaintenance),
        salaries: Math.round(payrollCost),
        airport: Math.round(totalAirport),
        leasing: Math.round(leasingCost),
        depreciation: Math.round(depreciation),
        loanInterest: Math.round(interestPaid),
        taxes: Math.round(taxes),
        other: Math.round(totalOther),
      },
      totalExpenses: Math.round(totalExpenses),
      ebitda: Math.round(totalRevenue - (totalExpenses - depreciation - interestPaid - taxes)),
      netProfit: Math.round(netProfit),
      endingCash: Math.round(state.cash),
      passengersCarried: acc.passengersCarried,
      avgLoadFactor: avgLF,
      companyValuation: valuation,
    };

    state.monthlyReports.push(report);
    if (state.monthlyReports.length > 36) {
      state.monthlyReports = state.monthlyReports.slice(-36);
    }

    // Record route history snapshots
    for (const r of state.routes) {
      r.history.push({
        month: report.monthLabel,
        loadFactor: r.loadFactor,
        revenue: r.monthlyRevenue,
        expenses: r.monthlyExpenses,
        profit: r.monthlyProfit,
      });
      if (r.history.length > 12) r.history = r.history.slice(-12);
    }

    // 6. AI Competitors act independently
    const aiOut = competitorAI.processMonth(
      state.competitors,
      state.routes,
      AIRPORTS,
      state.fuelPrice,
      state.economyIndex,
      competitorAggroScale
    );
    state.competitors = aiOut.competitors;
    for (const n of aiOut.notifications) {
      this.pushNotification(state, n);
    }

    // 7. Monthly summary notification & profitable month XP
    if (netProfit > 0) {
      grantXpToState(state, XP_REWARDS.monthlyProfitableClose, 'Profitable monthly close');
    }
    this.pushNotification(state, {
      type: netProfit >= 0 ? 'success' : 'warning',
      title: `${report.monthLabel} Financial Close`,
      message: `Revenue: $${(totalRevenue / 1e6).toFixed(2)}M · Net ${netProfit >= 0 ? 'Profit' : 'Loss'}: ${netProfit >= 0 ? '+' : '-'}$${(Math.abs(netProfit) / 1e6).toFixed(2)}M`,
      category: 'finance',
    });

    // 8. Low cash / Bankruptcy check
    if (state.cash < -25_000_000) {
      state.isBankrupt = true;
      state.isPaused = true;
      state.isRunning = false;
      this.pushNotification(state, {
        type: 'danger',
        title: 'BANKRUPTCY DECLARED',
        message: 'Cash reserves fell below -$25M. Creditors have grounded your airline.',
        category: 'finance',
      });
    } else if (state.cash < 1_000_000) {
      this.pushNotification(state, {
        type: 'danger',
        title: 'Low Cash Alert',
        message: `Cash balance is down to $${Math.round(state.cash).toLocaleString()}. Consider taking a loan or adjusting routes.`,
        category: 'finance',
      });
    }
  }

  private triggerRandomWorldEvent(state: GameState, date: Date): void {
    const scenario = WORLD_SCENARIOS[Math.floor(Math.random() * WORLD_SCENARIOS.length)];
    if (!scenario) return;

    if (scenario.economyDelta) {
      state.economyIndex = Math.max(
        0.70,
        Math.min(1.30, Math.round((state.economyIndex + scenario.economyDelta) * 100) / 100)
      );
    }

    state.activeScenario = {
      scenarioId: scenario.id,
      category: scenario.category,
      severity: scenario.severity,
      titleId: scenario.titleId,
      titleEn: scenario.titleEn,
      descriptionId: scenario.descriptionId,
      descriptionEn: scenario.descriptionEn,
      demandMultiplier: scenario.demandMultiplier,
      fuelMultiplier: scenario.fuelMultiplier,
      costMultiplier: scenario.costMultiplier,
      daysRemaining: scenario.durationDays,
      totalDays: scenario.durationDays,
      startedAt: date.toISOString(),
    };
    state.pendingScenarioPopup = state.activeScenario;

    const ev: GameEvent = {
      id: generateId(),
      date: date.toISOString(),
      type: scenario.type,
      title: scenario.titleId,
      description: scenario.descriptionId,
      impactMultiplier: scenario.demandMultiplier,
    };

    const notifType =
      scenario.severity === 'positive'
        ? 'success'
        : scenario.severity === 'negative'
          ? 'danger'
          : 'warning';
    this.pushNotification(state, {
      type: notifType,
      title: `${scenario.titleId} (${scenario.durationDays}h)`,
      message: scenario.descriptionId,
      category: 'market',
    });

    state.events.push(ev);
    if (state.events.length > 50) state.events = state.events.slice(-50);
  }

  private evaluateStageAndAchievements(state: GameState, date: Date): void {
    const activeRoutes = state.routes.filter(r => r.status === 'active');
    const fleetSize = state.fleet.length;
    const latestRev = state.monthlyReports.length > 0
      ? state.monthlyReports[state.monthlyReports.length - 1].revenue
      : activeRoutes.reduce((s, r) => s + r.monthlyRevenue, 0);

    const destCountries = new Set<string>();
    for (const r of activeRoutes) {
      const o = AIRPORTS_BY_IATA[r.originIata];
      const d = AIRPORTS_BY_IATA[r.destIata];
      if (o) destCountries.add(o.countryCode);
      if (d) destCountries.add(d.countryCode);
    }

    let highestStage: GameStage = 'startup';
    for (const req of STAGE_REQUIREMENTS) {
      if (
        activeRoutes.length >= req.minRoutes &&
        fleetSize >= req.minFleet &&
        latestRev >= req.minMonthlyRevenue &&
        destCountries.size >= req.minDestinationCountries
      ) {
        highestStage = req.stage;
      }
    }

    if (STAGE_ORDER.indexOf(highestStage) > STAGE_ORDER.indexOf(state.gameStage)) {
      state.gameStage = highestStage;
      const reqInfo = STAGE_REQUIREMENTS.find(r => r.stage === highestStage);
      this.pushNotification(state, {
        type: 'success',
        title: `Promoted: ${reqInfo?.label ?? highestStage}!`,
        message: `Your airline has grown to ${reqInfo?.label}. New hub slots and expansion opportunities unlocked!`,
        category: 'stage',
      });
    }

    // Unlock achievements
    const checkUnlock = (id: string, condition: boolean, progress: number) => {
      const ach = state.achievements.find((a: Achievement) => a.id === id);
      if (!ach) return;
      ach.progress = Math.min(1, progress);
      if (condition && !ach.unlocked) {
        ach.unlocked = true;
        ach.unlockedAt = date.toISOString();
        this.pushNotification(state, {
          type: 'success',
          title: `Achievement Unlocked: ${ach.title}`,
          message: ach.description,
          category: 'achievement',
        });
        grantUniqueObjectiveXp(state, `ach:${ach.id}`, XP_REWARDS.careerObjectiveBonus, `Achievement: ${ach.title}`);
      }
    };

    checkUnlock('first_flight', state.routes.length >= 1, state.routes.length);
    checkUnlock('fleet_5', fleetSize >= 5, fleetSize / 5);
    checkUnlock('fleet_25', fleetSize >= 25, fleetSize / 25);
    checkUnlock('fleet_100', fleetSize >= 100, fleetSize / 100);
    checkUnlock('widebody_first', state.fleet.some(a => a.category === 'wide-body' || a.category === 'long-haul'), 0);
    checkUnlock('international', activeRoutes.some(r => r.type === 'international'), 0);
    checkUnlock('load_factor_90', activeRoutes.some(r => r.loadFactor >= 0.90), 0);
    checkUnlock('profit_first', state.monthlyReports.some(r => r.netProfit > 0), 0);
    checkUnlock('million_revenue', state.monthlyReports.some(r => r.revenue >= 1_000_000), latestRev / 1_000_000);
    checkUnlock('stage_regional', STAGE_ORDER.indexOf(state.gameStage) >= 1, 0);
    checkUnlock('stage_national', STAGE_ORDER.indexOf(state.gameStage) >= 2, 0);
    checkUnlock('stage_international', STAGE_ORDER.indexOf(state.gameStage) >= 3, 0);
    checkUnlock('stage_global', STAGE_ORDER.indexOf(state.gameStage) >= 4, 0);
    const daysElapsed = (date.getTime() - new Date(state.startDate).getTime()) / (1000 * 60 * 60 * 24);
    checkUnlock('survive_1_year', daysElapsed >= 365, daysElapsed / 365);

    this.evaluateLevels(state);
  }

  /**
   * Evaluate player's current level objectives and grant level-up rewards immediately.
   */
  public evaluateLevels(state: GameState): void {
    if (!state.airline || state.isBankrupt) return;
    if (!state.currentLevel) state.currentLevel = 1;
    if (!state.completedLevels) state.completedLevels = [];

    const valuation = financialEngine.calculateCompanyValuation(
      state.cash,
      state.fleet,
      state.routes,
      state.loans,
      state.monthlyReports
    );

    // Allow multi-level progression if an action fulfills multiple sequential tiers
    while (state.currentLevel <= LEVEL_DEFINITIONS.length) {
      const def = LEVEL_DEFINITIONS.find(l => l.level === state.currentLevel);
      if (!def) break;
      if (!state.isSandboxMode && def.level > (state.playerLevel ?? 1)) break;

      const allMet = def.objectives.every(
        obj => getLevelMetricValue(obj.metric, state, valuation) >= obj.target
      );
      if (!allMet) break;

      if (!state.completedLevels.includes(def.level)) {
        state.completedLevels.push(def.level);
        state.cash += def.rewardCash;
        state.transactions.unshift({
          id: generateId(),
          date: state.gameDate,
          type: 'subsidy',
          amount: def.rewardCash,
          description: `Objective Tier ${def.level} Completed (${def.title}) — Bonus Reward`,
        });
        this.pushNotification(state, {
          type: 'success',
          title: `Objective Complete: ${def.title}!`,
          message: `Reward: +$${(def.rewardCash / 1_000_000).toFixed(2)}M cash & +${XP_REWARDS.careerObjectiveBonus} XP.`,
          category: 'stage',
        });
        grantUniqueObjectiveXp(
          state,
          `obj:${def.level}`,
          XP_REWARDS.careerObjectiveBonus,
          `Objective: ${def.title}`
        );
      }

      state.currentLevel = def.level + 1;
    }
  }

  private pushNotification(
    state: GameState,
    n: Omit<GameNotification, 'id' | 'timestamp' | 'read'>
  ): void {
    state.notifications.unshift({
      ...n,
      id: generateId(),
      timestamp: state.gameDate,
      read: false,
    });
    if (state.notifications.length > 60) {
      state.notifications = state.notifications.slice(0, 60);
    }
  }
}

export const simulationEngine = new SimulationEngine();
