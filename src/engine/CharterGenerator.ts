// src/engine/CharterGenerator.ts
import { AIRPORTS, AIRPORTS_BY_IATA } from '../data/airports';
import { calculateDistance, generateId } from '../lib/utils';
import type { CharterContract, PlayerHub } from '../types';

const CHARTER_TEMPLATES: {
  category: CharterContract['category'];
  titleId: string;
  titleEn: string;
  minSeats: number;
  durationDays: number;
  payoutMult: number;
  repBonus: number;
}[] = [
  {
    category: 'pilgrimage',
    titleId: 'Charter Khusus Umrah & Wisata Religi',
    titleEn: 'Special Pilgrimage Group Charter',
    minSeats: 140,
    durationDays: 5,
    payoutMult: 1.45,
    repBonus: 2,
  },
  {
    category: 'corporate',
    titleId: 'Charter Delegasi Bisnis & KTT Korporat',
    titleEn: 'Executive Corporate Summit Charter',
    minSeats: 70,
    durationDays: 3,
    payoutMult: 1.35,
    repBonus: 1,
  },
  {
    category: 'sports',
    titleId: 'Charter Tim Sepak Bola & Suporter',
    titleEn: 'Pro Sports Team & Fan Charter',
    minSeats: 110,
    durationDays: 3,
    payoutMult: 1.4,
    repBonus: 2,
  },
  {
    category: 'tourism',
    titleId: 'Paket Charter Liburan Musiman VIP',
    titleEn: 'Seasonal VIP Holiday Package Charter',
    minSeats: 100,
    durationDays: 4,
    payoutMult: 1.3,
    repBonus: 1,
  },
  {
    category: 'cargo',
    titleId: 'Misi Logistik & Pengiriman Medis Darurat',
    titleEn: 'Urgent Medical & E-Commerce Airlift',
    minSeats: 45,
    durationDays: 2,
    payoutMult: 1.5,
    repBonus: 2,
  },
];

export function generateCharterContracts(
  hubs: PlayerHub[],
  playerLevel: number,
  isSandboxMode = false,
  count = 3
): CharterContract[] {
  const originIata = hubs[0]?.iata || 'CGK';
  const origin = AIRPORTS_BY_IATA[originIata];
  if (!origin) return [];

  const allowIntl = isSandboxMode || playerLevel >= 10;
  const allowIntercont = isSandboxMode || playerLevel >= 35;

  const candidates = AIRPORTS.filter((ap) => {
    if (ap.iata === origin.iata) return false;
    if (!allowIntl && ap.countryCode !== origin.countryCode) return false;
    const d = calculateDistance(origin.lat, origin.lng, ap.lat, ap.lng);
    if (d < 350 || d > 9500) return false;
    if (!allowIntercont && ap.continent !== origin.continent && d > 5500) return false;
    return true;
  });

  if (candidates.length === 0) return [];

  const contracts: CharterContract[] = [];
  for (let i = 0; i < count; i++) {
    const dest = candidates[Math.floor(Math.random() * Math.min(candidates.length, 250))];
    const tpl = CHARTER_TEMPLATES[Math.floor(Math.random() * CHARTER_TEMPLATES.length)];
    const distanceKm = Math.round(calculateDistance(origin.lat, origin.lng, dest.lat, dest.lng));
    const basePayout = (distanceKm * 85 + tpl.minSeats * 1_650) * tpl.durationDays * tpl.payoutMult;

    contracts.push({
      id: generateId(),
      titleId: `${tpl.titleId} (${origin.iata} ↔ ${dest.iata})`,
      titleEn: `${tpl.titleEn} (${origin.iata} ↔ ${dest.iata})`,
      category: tpl.category,
      originIata: origin.iata,
      destIata: dest.iata,
      distanceKm,
      minSeats: tpl.minSeats,
      durationDays: tpl.durationDays,
      payout: Math.round(basePayout / 1000) * 1000,
      reputationBonus: tpl.repBonus,
      expiresInDays: 14 + Math.floor(Math.random() * 10),
    });
  }

  return contracts;
}
