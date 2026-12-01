// src/engine/AircraftManager.ts
import type { Aircraft, AircraftModel, Route } from '../types';
import { GAME_CONFIG } from '../data/gameConfig';
import { addDays, generateId } from '../lib/utils';

export class AircraftManager {
  createAircraftInstance(
    model: AircraftModel,
    ownership: 'owned' | 'leased',
    isUsed: boolean,
    currentDate: Date,
    countryCode: string,
    preferredDepartureHour = 7
  ): Aircraft {
    const registration = this.generateRegistration(countryCode);
    const ageYears = isUsed ? Math.round((6 + Math.random() * 6) * 10) / 10 : 0;
    const basePrice = isUsed ? model.usedPrice : model.price;

    const econ = model.defaultSeats.economy;
    const biz = model.defaultSeats.business;
    const first = model.defaultSeats.first;
    const totalSeats = econ + biz + first;

    const cabinConfig = [
      ...(first > 0 ? [{ class: 'first' as const, seats: first, priceMultiplier: 5.5, pitch: 62 }] : []),
      ...(biz > 0 ? [{ class: 'business' as const, seats: biz, priceMultiplier: 3.0, pitch: 42 }] : []),
      ...(econ > 0 ? [{ class: 'economy' as const, seats: econ, priceMultiplier: 1.0, pitch: 31 }] : []),
    ];

    return {
      id: generateId(),
      modelId: model.id,
      modelName: model.fullName,
      manufacturer: model.manufacturer,
      category: model.category,
      registration,
      ownership,
      status: 'idle',
      isUsed,
      purchasedAt: currentDate.toISOString(),
      purchasePrice: basePrice,
      currentValue: basePrice,
      monthlyLeaseCost: ownership === 'leased' ? (isUsed ? Math.round(model.monthlyLease * 0.72) : model.monthlyLease) : 0,
      leaseEndDate: ownership === 'leased' ? addDays(currentDate, 365 * 3).toISOString() : undefined,
      range: model.range,
      cruiseSpeed: model.cruiseSpeed,
      fuelBurn: model.fuelBurn,
      maintenanceCostPerHour: model.maintenanceCost,
      cargoCapacity: model.cargoPay,
      minRunwayLength: model.minRunwayLength,
      cabinConfig,
      totalSeats,
      economySeats: econ,
      businessSeats: biz,
      firstSeats: first,
      ageYears,
      totalFlightHours: isUsed ? Math.round(ageYears * 2800) : 0,
      utilizationRate: 0,
      condition: isUsed ? 0.88 : 1.0,
      maintenanceDueDate: addDays(currentDate, 90).toISOString(),
      maintenanceDaysRemaining: 0,
      maintenanceHistory: [],
      totalMaintenanceCost: 0,
      totalRevenueGenerated: 0,
      totalFuelCost: 0,
      routeId: null,
      assignedRouteId: null,
      preferredDepartureHour: Math.max(0, Math.min(23.75, Math.round(preferredDepartureHour * 4) / 4)),
    };
  }

  applyDailyWear(
    aircraft: Aircraft,
    flightHoursToday: number
  ): {
    condition: number;
    totalFlightHours: number;
    ageYears: number;
    needsAlert: boolean;
    mustGround: boolean;
  } {
    const wear =
      GAME_CONFIG.maintenanceWearPerDay +
      flightHoursToday * GAME_CONFIG.maintenanceWearPerFlightHour * (1 + aircraft.ageYears * 0.03);
    const newCondition = Math.max(0, Math.round((aircraft.condition - wear) * 10000) / 10000);
    return {
      condition: newCondition,
      totalFlightHours: aircraft.totalFlightHours + flightHoursToday,
      ageYears: Math.round((aircraft.ageYears + 1 / 365) * 100) / 100,
      needsAlert: newCondition <= GAME_CONFIG.maintenanceAlertThreshold && newCondition > 0.05,
      mustGround: newCondition <= 0.05,
    };
  }

  calculateUtilizationRate(aircraft: Aircraft, routes: Route[]): number {
    const assigned = routes.filter(
      r => r.status === 'active' && ((r.assignedAircraftIds ?? []).includes(aircraft.id) || r.assignedAircraftId === aircraft.id)
    );
    if (assigned.length === 0) return 0;
    let dailyBlockHours = 0;
    for (const r of assigned) {
      const roundTripsPerDay = r.frequencyPerWeek / 7;
      dailyBlockHours += (r.flightDurationHours * 2 + 1.0) * roundTripsPerDay;
    }
    return Math.min(100, Math.round((dailyBlockHours / GAME_CONFIG.maxUtilizationHoursPerDay) * 100));
  }

  calculateMaintenanceCost(aircraft: Aircraft): number {
    const wearAmount = Math.max(0.05, 1 - aircraft.condition);
    const baseCheck = aircraft.currentValue * 0.015 * (0.5 + wearAmount * 2);
    const agePremium = aircraft.ageYears * 4_500;
    return Math.round(baseCheck + agePremium);
  }

  calculateSaleValue(aircraft: Aircraft): number {
    if (aircraft.ownership === 'leased') return 0;
    // Resale value = 82% of depreciated book value adjusted by condition
    return Math.round(aircraft.currentValue * (0.65 + aircraft.condition * 0.20));
  }

  generateRegistration(countryCode: string): string {
    const prefixMap: Record<string, string> = {
      US: 'N', GB: 'G', ID: 'PK', SG: '9V', MY: '9M', TH: 'HS', JP: 'JA',
      CN: 'B', DE: 'D', FR: 'F', NL: 'PH', AE: 'A6', QA: 'A7', AU: 'VH',
      CA: 'C', BR: 'PR', VN: 'VN', KR: 'HL', IN: 'VT', SA: 'HZ',
    };
    const prefix = prefixMap[countryCode] ?? 'AE';
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
    const suffix = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `${prefix}-${suffix}`;
  }
}

export const aircraftManager = new AircraftManager();
