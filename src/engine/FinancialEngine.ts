// src/engine/FinancialEngine.ts
import type {
  Aircraft,
  Airport,
  FinancialReport,
  Loan,
  Route,
  StaffBreakdown,
} from '../types';
import { GAME_CONFIG } from '../data/gameConfig';

export const BREAK_EVEN_LOAD_FACTOR = 0.68;
const JET_FUEL_KG_PER_LITER = 0.8;

export class FinancialEngine {
  /**
   * Fuel cost in USD for a single one-way flight.
   */
  calculateFuelCost(
    aircraft: Pick<Aircraft, 'fuelBurn'>,
    durationHours: number,
    fuelPricePerLiter: number,
    fuelMultiplier = 1.0
  ): number {
    // Include ~15% extra burn for taxi/climb vs cruise
    const kgBurned = aircraft.fuelBurn * durationHours * 1.10;
    const litersBurned = kgBurned / JET_FUEL_KG_PER_LITER;
    return litersBurned * fuelPricePerLiter * fuelMultiplier;
  }

  /**
   * Airport fees (landing + terminal per-pax + ground handling) for a one-way flight.
   */
  calculateAirportFees(
    origin: Airport,
    dest: Airport,
    aircraft: Pick<Aircraft, 'category'>,
    passengers: number,
    isOriginHub: boolean,
    isDestHub: boolean,
    groundHandlingLevel: 1 | 2 | 3 = 2
  ): number {
    const categoryScale: Record<string, number> = {
      regional: 0.6,
      'narrow-body': 1.0,
      'wide-body': 1.65,
      'long-haul': 2.2,
      cargo: 1.4,
    };
    const scale = categoryScale[aircraft.category] ?? 1.0;
    const originHubDiscount = isOriginHub ? 0.78 : 1.0;
    const destHubDiscount = isDestHub ? 0.78 : 1.0;
    const handlingDiscount = groundHandlingLevel === 3 ? 0.85 : groundHandlingLevel === 2 ? 0.92 : 1.0;

    const depFees =
      (origin.fees.handling * scale * originHubDiscount * handlingDiscount) +
      passengers * (origin.fees.terminal / 250);
    const arrFees =
      (dest.fees.landing * scale * destHubDiscount) +
      (dest.fees.handling * 0.5 * scale * destHubDiscount);

    return Math.round(depFees + arrFees);
  }

  /**
   * Indirect flight crew & navigation costs per one-way flight.
   */
  calculateFlightOpsCost(
    aircraft: Pick<Aircraft, 'totalSeats' | 'category'>,
    distanceKm: number,
    durationHours: number
  ): number {
    const enRouteNav = distanceKm * 0.25 * (aircraft.category === 'long-haul' || aircraft.category === 'wide-body' ? 1.5 : 1.0);
    const flightCrewAllowance = durationHours * (aircraft.category === 'regional' ? 180 : aircraft.category === 'narrow-body' ? 320 : 540);
    const cateringAndPaxOps = aircraft.totalSeats * 4.5;
    return Math.round(enRouteNav + flightCrewAllowance + cateringAndPaxOps);
  }

  /**
   * Monthly depreciation for an owned aircraft (5% annual straight-line).
   */
  calculateMonthlyDepreciation(aircraft: Aircraft): number {
    if (aircraft.ownership === 'leased') return 0;
    return Math.round((aircraft.purchasePrice * 0.05) / 12);
  }

  /**
   * Monthly staff payroll from StaffBreakdown.
   */
  calculateMonthlyPayroll(staff: StaffBreakdown): number {
    const base =
      staff.pilots * 11_500 +
      staff.cabinCrew * 3_800 +
      staff.engineers * 6_500 +
      staff.groundStaff * 3_200 +
      staff.admin * 4_500;
    return Math.round(base * staff.salaryMultiplier);
  }

  /**
   * Standard amortizing monthly loan payment.
   */
  calculateLoanPayment(principal: number, annualRate: number, termMonths: number): number {
    const r = annualRate / 12;
    if (r <= 0) return principal / Math.max(1, termMonths);
    return (principal * r * Math.pow(1 + r, termMonths)) / (Math.pow(1 + r, termMonths) - 1);
  }

  /**
   * Corporate tax (only on positive monthly pre-tax profit).
   */
  calculateMonthlyTax(preTaxProfit: number): number {
    if (preTaxProfit <= 0) return 0;
    return Math.round(preTaxProfit * GAME_CONFIG.taxRate);
  }

  /**
   * Company valuation: Net Assets + 1.5x Annualized Revenue + Route Network Premium.
   */
  calculateCompanyValuation(
    cash: number,
    fleet: Aircraft[],
    routes: Route[],
    loans: Loan[],
    monthlyReports: FinancialReport[]
  ): number {
    const fleetBookValue = fleet
      .filter(a => a.ownership === 'owned')
      .reduce((sum, a) => sum + a.currentValue, 0);
    const totalDebt = loans.reduce((sum, l) => sum + l.remainingBalance, 0);
    const netBookAssets = cash + fleetBookValue - totalDebt;

    const latestRev = monthlyReports.length > 0
      ? monthlyReports[monthlyReports.length - 1].revenue
      : routes.reduce((s, r) => s + r.monthlyRevenue, 0);
    const earningsValue = latestRev * 12 * 1.25;
    const routeGoodwill = routes.filter(r => r.status === 'active').length * 750_000;

    return Math.max(0, Math.round(netBookAssets + earningsValue + routeGoodwill));
  }

  /**
   * Mean-reverting Ornstein-Uhlenbeck fuel price fluctuation.
   */
  applyFuelPriceFluctuation(currentPrice: number): number {
    const mean = GAME_CONFIG.baseFuelPricePerLiter;
    const pull = 0.015 * (mean - currentPrice) / mean;
    const shock = (Math.random() * 2 - 1) * 0.008;
    const next = currentPrice * (1 + pull + shock);
    return Math.min(2.2, Math.max(0.45, Math.round(next * 1000) / 1000));
  }
}

export const financialEngine = new FinancialEngine();
