'use client';
// src/components/fleet/CabinConfigurator.tsx
import { useState, useEffect } from 'react';
import { Check, Armchair } from 'lucide-react';
import type { Aircraft, CabinConfig } from '../../types';
import { AIRCRAFT_MODELS_BY_ID } from '../../data/aircraft';
import { Button } from '../ui/Button';
import { formatCurrency } from '../../lib/utils';

interface CabinConfiguratorProps {
  aircraft: Aircraft;
  onSave: (config: CabinConfig[]) => void;
  contextKey?: string;
  scopeNote?: string;
}

export default function CabinConfigurator({ aircraft, onSave, contextKey, scopeNote }: CabinConfiguratorProps) {
  const model = AIRCRAFT_MODELS_BY_ID[aircraft.modelId];
  const maxSeats = model?.maxSeats ?? aircraft.totalSeats;

  const [first, setFirst] = useState(aircraft.firstSeats);
  const [business, setBusiness] = useState(aircraft.businessSeats);
  const [economy, setEconomy] = useState(aircraft.economySeats);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setFirst(aircraft.firstSeats);
    setBusiness(aircraft.businessSeats);
    setEconomy(aircraft.economySeats);
    setSaved(false);
  }, [contextKey, aircraft.id, aircraft.firstSeats, aircraft.businessSeats, aircraft.economySeats]);

  if (aircraft.category === 'cargo' || maxSeats === 0) {
    return (
      <div className="bg-[#0d1424] border border-[#1e293b] rounded-xl p-6 text-center text-slate-400 text-sm">
        Dedicated freighter configuration — {aircraft.cargoCapacity} tonnes cargo capacity. No passenger cabin seats.
      </div>
    );
  }

  // Space equivalence: 1 First seat = 3.0 economy units, 1 Business seat = 2.0 economy units
  const usedUnits = Math.round(first * 3.0 + business * 2.0 + economy);
  const remainingUnits = Math.max(0, maxSeats - Math.round(first * 3.0 + business * 2.0));
  const totalSeats = first + business + economy;

  const handleFirstChange = (val: number) => {
    const clamped = Math.min(val, Math.floor(maxSeats * 0.15 / 3));
    setFirst(clamped);
    const maxEcon = Math.max(0, maxSeats - Math.round(clamped * 3.0 + business * 2.0));
    setEconomy(Math.min(economy, maxEcon));
    setSaved(false);
  };

  const handleBizChange = (val: number) => {
    const maxBiz = Math.floor((maxSeats - first * 3.0) * 0.45 / 2.0);
    const clamped = Math.min(val, maxBiz);
    setBusiness(clamped);
    const maxEcon = Math.max(0, maxSeats - Math.round(first * 3.0 + clamped * 2.0));
    setEconomy(Math.min(economy, maxEcon));
    setSaved(false);
  };

  const handleEconChange = (val: number) => {
    setEconomy(Math.min(val, remainingUnits));
    setSaved(false);
  };

  const applyPreset = (preset: 'all-econ' | 'balanced' | 'premium') => {
    if (preset === 'all-econ') {
      setFirst(0);
      setBusiness(0);
      setEconomy(maxSeats);
    } else if (preset === 'balanced') {
      const f = aircraft.category === 'regional' ? 0 : Math.floor(maxSeats * 0.02);
      const b = Math.floor(maxSeats * 0.08);
      const e = Math.max(0, maxSeats - Math.round(f * 3 + b * 2));
      setFirst(f);
      setBusiness(b);
      setEconomy(e);
    } else {
      const f = aircraft.category === 'regional' ? 0 : Math.floor(maxSeats * 0.04);
      const b = Math.floor(maxSeats * 0.16);
      const e = Math.max(0, maxSeats - Math.round(f * 3 + b * 2));
      setFirst(f);
      setBusiness(b);
      setEconomy(e);
    }
    setSaved(false);
  };

  const estRevenuePerFlight = economy * 180 + business * 560 + first * 1050;

  const handleSave = () => {
    const config: CabinConfig[] = [];
    if (first > 0) config.push({ class: 'first', seats: first, priceMultiplier: 5.5, pitch: 62 });
    if (business > 0) config.push({ class: 'business', seats: business, priceMultiplier: 3.0, pitch: 42 });
    if (economy > 0) config.push({ class: 'economy', seats: economy, priceMultiplier: 1.0, pitch: 31 });
    onSave(config);
    setSaved(true);
  };

  return (
    <div className="space-y-4">
      {scopeNote && (
        <div className="bg-blue-950/30 border border-blue-700/40 rounded-lg px-3 py-2 text-xs text-blue-200">
          {scopeNote}
        </div>
      )}
      {/* Presets */}
      <div className="flex gap-2">
        <button onClick={() => applyPreset('all-econ')} className="flex-1 py-1.5 text-xs rounded-lg bg-[#0d1424] border border-[#1e293b] text-slate-300 hover:border-sky-500">
          All-Economy
        </button>
        <button onClick={() => applyPreset('balanced')} className="flex-1 py-1.5 text-xs rounded-lg bg-[#0d1424] border border-[#1e293b] text-slate-300 hover:border-sky-500">
          Balanced
        </button>
        <button onClick={() => applyPreset('premium')} className="flex-1 py-1.5 text-xs rounded-lg bg-[#0d1424] border border-[#1e293b] text-slate-300 hover:border-sky-500">
          Premium Heavy
        </button>
      </div>

      {/* Visual fuselage strip */}
      <div className="bg-[#0d1424] border border-[#1e293b] rounded-xl p-3">
        <div className="flex justify-between text-xs text-slate-400 mb-2">
          <span>Cabin Floor Space ({usedUnits}/{maxSeats} units)</span>
          <span className="text-sky-400 font-semibold">{totalSeats} Total Seats</span>
        </div>
        <div className="h-6 rounded-lg overflow-hidden flex bg-slate-900 border border-slate-800">
          {first > 0 && (
            <div
              className="bg-amber-500/80 flex items-center justify-center text-[10px] font-bold text-slate-950"
              style={{ width: `${((first * 3) / maxSeats) * 100}%` }}
            >
              {first}F
            </div>
          )}
          {business > 0 && (
            <div
              className="bg-indigo-500/80 flex items-center justify-center text-[10px] font-bold text-white"
              style={{ width: `${((business * 2) / maxSeats) * 100}%` }}
            >
              {business}J
            </div>
          )}
          {economy > 0 && (
            <div
              className="bg-sky-600/80 flex items-center justify-center text-[10px] font-bold text-white"
              style={{ width: `${(economy / maxSeats) * 100}%` }}
            >
              {economy}Y
            </div>
          )}
        </div>
      </div>

      {/* Sliders */}
      <div className="space-y-3">
        {aircraft.category !== 'regional' && (
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-amber-400 font-medium flex items-center gap-1"><Armchair size={12} /> First Class (3x space)</span>
              <span className="font-mono text-white">{first} seats</span>
            </div>
            <input
              type="range" min={0} max={Math.floor(maxSeats * 0.12 / 3)}
              value={first} onChange={e => handleFirstChange(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>
        )}

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-indigo-400 font-medium flex items-center gap-1"><Armchair size={12} /> Business Class (2x space)</span>
            <span className="font-mono text-white">{business} seats</span>
          </div>
          <input
            type="range" min={0} max={Math.floor((maxSeats - first * 3) * 0.4 / 2)}
            value={business} onChange={e => handleBizChange(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-sky-400 font-medium flex items-center gap-1"><Armchair size={12} /> Economy Class (1x space)</span>
            <span className="font-mono text-white">{economy} seats</span>
          </div>
          <input
            type="range" min={0} max={remainingUnits}
            value={economy} onChange={e => handleEconChange(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </div>
      </div>

      <div className="flex items-center justify-between bg-[#0d1424] rounded-lg px-3 py-2 text-xs">
        <span className="text-slate-400">Est. Max Fare Yield / Flight</span>
        <span className="text-emerald-400 font-mono font-semibold">{formatCurrency(estRevenuePerFlight)}</span>
      </div>

      <Button onClick={handleSave} className="w-full" variant={saved ? 'success' : 'primary'}>
        {saved ? <><Check size={14} /> Configuration Applied</> : 'Apply Cabin Configuration'}
      </Button>
    </div>
  );
}
