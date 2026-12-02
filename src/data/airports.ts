// src/data/airports.ts — Complete world airport database (6,000+ real-world airports)
import type { Airport, AirportFees, AirportSize, Continent } from '../types';
import airportsData from './airports.json';

export type { Airport, AirportFees, AirportSize, Continent };

export const airports: Airport[] = airportsData as Airport[];
export const AIRPORTS: Airport[] = airports;

export const AIRPORTS_BY_IATA: Record<string, Airport> = Object.fromEntries(
  airports.map(a => [a.iata, a])
);

export const AIRPORTS_BY_ICAO: Record<string, Airport> = Object.fromEntries(
  airports.map(a => [a.icao, a])
);

export function findByIATA(iata: string): Airport | undefined {
  return AIRPORTS_BY_IATA[iata.toUpperCase()];
}

export function findByICAO(icao: string): Airport | undefined {
  return AIRPORTS_BY_ICAO[icao.toUpperCase()];
}

export function airportsByContinent(continent: Continent): Airport[] {
  return airports.filter(a => a.continent === continent);
}

export function airportsBySize(size: AirportSize): Airport[] {
  return airports.filter(a => a.size === size);
}

/**
 * Fast ranked search across all 6,000+ world airports.
 * Prioritizes exact IATA/ICAO matches, then city/name prefix, preserving mega/large/medium/small order.
 */
export function searchAirports(
  query: string,
  limit = 60,
  excludeIata?: string,
  filter?: (airport: Airport) => boolean
): Airport[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    const res: Airport[] = [];
    for (const a of airports) {
      if (excludeIata && a.iata === excludeIata) continue;
      if (filter && !filter(a)) continue;
      res.push(a);
      if (res.length >= limit) break;
    }
    return res;
  }

  const exactCode: Airport[] = [];
  const cityPrefix: Airport[] = [];
  const partial: Airport[] = [];
  const qUpper = q.toUpperCase();

  for (const a of airports) {
    if (excludeIata && a.iata === excludeIata) continue;
    if (filter && !filter(a)) continue;
    if (a.iata === qUpper || a.icao === qUpper) {
      exactCode.push(a);
    } else if (a.city.toLowerCase().startsWith(q)) {
      cityPrefix.push(a);
    } else if (
      a.name.toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q) ||
      a.country.toLowerCase().includes(q) ||
      a.iata.toLowerCase().includes(q) ||
      a.icao.toLowerCase().includes(q)
    ) {
      partial.push(a);
    }
  }

  return [...exactCode, ...cityPrefix, ...partial].slice(0, limit);
}
