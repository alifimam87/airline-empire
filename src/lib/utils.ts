// src/lib/utils.ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { v4 as uuidv4 } from 'uuid';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  return uuidv4();
}

export function formatCurrency(amount: number, currency = 'USD', compact = false): string {
  if (compact) {
    if (Math.abs(amount) >= 1_000_000_000) {
      return `$${(amount / 1_000_000_000).toFixed(2)}B`;
    }
    if (Math.abs(amount) >= 1_000_000) {
      return `$${(amount / 1_000_000).toFixed(2)}M`;
    }
    if (Math.abs(amount) >= 1_000) {
      return `$${(amount / 1_000).toFixed(1)}K`;
    }
    return `$${amount.toFixed(0)}`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export const USD_TO_IDR = 16_000;

export function formatTicketPrice(usdAmount: number, currency: 'USD' | 'IDR' = 'USD'): string {
  if (currency === 'IDR') {
    const idr = Math.round((usdAmount * USD_TO_IDR) / 1000) * 1000;
    return `Rp ${new Intl.NumberFormat('id-ID').format(idr)}`;
  }
  return `$${Math.round(usdAmount).toLocaleString('en-US')}`;
}

export function formatDistance(km: number): string {
  if (km >= 1000) return `${(km / 1000).toFixed(1)}k km`;
  return `${Math.round(km)} km`;
}

export function formatDuration(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatPercentage(value: number, decimals = 1): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}

/** Haversine formula — returns distance in km */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Returns a multiplier 0.6–1.5 based on season and route type */
export function getSeasonMultiplier(date: Date, isLeisure = true): number {
  const month = date.getMonth(); // 0-11
  if (isLeisure) {
    // Peaks: July (6), August (7), December (11)
    const peaks = [0.75, 0.8, 0.85, 0.9, 1.0, 1.1, 1.4, 1.5, 1.0, 0.9, 0.85, 1.3];
    return peaks[month];
  }
  // Business routes are flatter
  const business = [0.9, 1.0, 1.0, 1.0, 1.0, 0.85, 0.75, 0.75, 1.0, 1.0, 1.0, 0.85];
  return business[month];
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export function getMonthYear(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function dateToGameDate(date: Date): string {
  return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export function randomInt(min: number, max: number): number {
  return Math.floor(randomBetween(min, max + 1));
}

export function getCountryFlag(countryCode: string): string {
  if (!countryCode || countryCode.length !== 2) return '🌍';
  const offset = 127397;
  return String.fromCodePoint(
    ...countryCode.toUpperCase().split('').map((c) => c.charCodeAt(0) + offset)
  );
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
}

export function generateRegistration(prefix = 'AE'): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const r = () => letters[Math.floor(Math.random() * letters.length)];
  return `${prefix}-${r()}${r()}${r()}`;
}

export function profitColor(value: number): string {
  if (value > 0) return 'text-emerald-400';
  if (value < 0) return 'text-red-400';
  return 'text-slate-400';
}

export function loadFactorColor(lf: number): string {
  if (lf >= 0.75) return 'text-emerald-400';
  if (lf >= 0.55) return 'text-amber-400';
  return 'text-red-400';
}

export function loadFactorBg(lf: number): string {
  if (lf >= 0.75) return 'bg-emerald-500';
  if (lf >= 0.55) return 'bg-amber-500';
  return 'bg-red-500';
}
