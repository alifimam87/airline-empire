'use client';
// src/components/fleet/PurchaseAircraftModal.tsx
import { useState, useMemo } from 'react';
import { Plane, AlertTriangle, Check, Minus, Plus, Lock, Clock } from 'lucide-react';
import { AIRCRAFT_MODELS } from '../../data/aircraft';
import { useGameStore } from '../../store/gameStore';
import { getRequiredLevelForAircraftCategory, isAircraftCategoryUnlocked } from '../../engine/LevelSystem';
import { getDepartureTimeOptions } from '../../engine/FlightSchedule';
import { formatCurrency, cn } from '../../lib/utils';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { AircraftCategory } from '../../types';

interface PurchaseAircraftModalProps {
  onClose: () => void;
}

export default function PurchaseAircraftModal({ onClose }: PurchaseAircraftModalProps) {
  const { cash, purchaseAircraft, playerLevel, isSandboxMode } = useGameStore();
  const [category, setCategory] = useState<'all' | AircraftCategory>('all');
  const [sortBy, setSortBy] = useState<'price' | 'range' | 'seats' | 'fuel'>('price');
  const [selectedId, setSelectedId] = useState<string>(AIRCRAFT_MODELS[0].id);
  const [ownership, setOwnership] = useState<'owned' | 'leased'>('leased');
  const [isUsed, setIsUsed] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [preferredDepartureHour, setPreferredDepartureHour] = useState(7);

  const filtered = useMemo(() => {
    const list = category === 'all'
      ? [...AIRCRAFT_MODELS]
      : AIRCRAFT_MODELS.filter(m => m.category === category);
    list.sort((a, b) => {
      if (sortBy === 'price') return a.price - b.price;
      if (sortBy === 'range') return b.range - a.range;
      if (sortBy === 'seats') return b.maxSeats - a.maxSeats;
      return a.fuelBurn - b.fuelBurn;
    });
    return list;
  }, [category, sortBy]);

  const selected = AIRCRAFT_MODELS.find(m => m.id === selectedId) ?? AIRCRAFT_MODELS[0];
  const buyCost = isUsed ? selected.usedPrice : selected.price;
  const leaseCost = isUsed ? Math.round(selected.monthlyLease * 0.72) : selected.monthlyLease;
  const unitUpfront = ownership === 'owned' ? buyCost : leaseCost;
  const bulkDiscountPct = ownership === 'owned' ? (quantity >= 5 ? 0.10 : quantity >= 2 ? 0.05 : 0) : 0;
  const totalUpfront = Math.round(unitUpfront * quantity * (1 - bulkDiscountPct));
  const maxAffordable = unitUpfront > 0 ? Math.floor(cash / unitUpfront) : 0;
  const canAfford = cash >= totalUpfront && quantity >= 1;
  const cashAfter = cash - totalUpfront;

  const selectedUnlocked = isAircraftCategoryUnlocked(selected.category, playerLevel, isSandboxMode);
  const selectedRequiredLv = getRequiredLevelForAircraftCategory(selected.category);
  const canConfirm = canAfford && selectedUnlocked;

  const updateQty = (val: number) => {
    setQuantity(Math.max(1, Math.min(50, Math.floor(val || 1))));
  };

  const handleConfirm = () => {
    if (!canConfirm) return;
    const ok = purchaseAircraft(selected.id, ownership, isUsed, quantity, preferredDepartureHour);
    if (ok) onClose();
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Aircraft Market — Acquire Fleet"
      size="2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!canConfirm} onClick={handleConfirm}>
            {!selectedUnlocked ? (
              <>
                <Lock size={14} /> Unlocks at Level {selectedRequiredLv}
              </>
            ) : (
              <>
                <Check size={14} />
                {ownership === 'owned'
                  ? `Purchase ${quantity}× (${formatCurrency(totalUpfront, 'USD', true)}${bulkDiscountPct > 0 ? ` · -${Math.round(bulkDiscountPct * 100)}% Bulk` : ''})`
                  : `Lease ${quantity}× (${formatCurrency(totalUpfront, 'USD', true)}/mo)`}
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left catalog list */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {(['all', 'regional', 'narrow-body', 'wide-body', 'long-haul', 'cargo'] as const).map(cat => {
                const catLocked = cat !== 'all' && !isAircraftCategoryUnlocked(cat, playerLevel, isSandboxMode);
                const reqLv = cat !== 'all' ? getRequiredLevelForAircraftCategory(cat) : 1;
                return (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs capitalize border transition-all flex items-center gap-1',
                      category === cat
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : catLocked
                          ? 'bg-[#0a0f1e] border-[#1e293b] text-slate-500'
                          : 'bg-[#0a0f1e] border-[#1e293b] text-slate-400 hover:text-white'
                    )}
                  >
                    {catLocked && <Lock size={10} className="text-amber-400" />}
                    <span>{cat}</span>
                    {catLocked && <span className="text-[10px] text-amber-400">Lv.{reqLv}</span>}
                  </button>
                );
              })}
            </div>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as typeof sortBy)}
              className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-2.5 py-1 text-xs text-slate-300"
            >
              <option value="price">Sort: Price</option>
              <option value="range">Sort: Range</option>
              <option value="seats">Sort: Capacity</option>
              <option value="fuel">Sort: Fuel Efficiency</option>
            </select>
          </div>

          <div className="max-h-[450px] overflow-y-auto space-y-2 pr-1">
            {filtered.map(m => (
              <button
                key={m.id}
                onClick={() => setSelectedId(m.id)}
                className={cn(
                  'w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3',
                  selected.id === m.id
                    ? 'bg-blue-900/30 border-blue-500'
                    : 'bg-[#0a0f1e] border-[#1e293b] hover:border-slate-600'
                )}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Plane size={14} className="text-sky-400" />
                    <span className="font-semibold text-sm text-slate-100">{m.fullName}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 uppercase">{m.category}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {m.category === 'cargo' ? `${m.cargoPay}t cargo` : `${m.maxSeats} max seats`} · {m.range.toLocaleString()} km · {m.fuelBurn.toLocaleString()} kg/hr
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-mono font-bold text-emerald-400">{formatCurrency(m.price, 'USD', true)}</p>
                  <p className="text-[11px] text-slate-500">{formatCurrency(m.monthlyLease, 'USD', true)}/mo lease</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right specs & financing */}
        <div className="lg:col-span-5 bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-5 space-y-4">
          <div>
            <p className="text-xs text-sky-400 uppercase tracking-wider font-semibold">{selected.manufacturer}</p>
            <h3 className="text-lg font-bold text-white">{selected.fullName}</h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">{selected.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-[#111827] rounded-lg p-2.5">
              <p className="text-slate-500">Range</p>
              <p className="text-slate-200 font-semibold">{selected.range.toLocaleString()} km</p>
            </div>
            <div className="bg-[#111827] rounded-lg p-2.5">
              <p className="text-slate-500">Cruise Speed</p>
              <p className="text-slate-200 font-semibold">{selected.cruiseSpeed} km/h</p>
            </div>
            <div className="bg-[#111827] rounded-lg p-2.5">
              <p className="text-slate-500">Default Seats</p>
              <p className="text-slate-200 font-semibold">
                {selected.category === 'cargo'
                  ? `${selected.cargoPay}t Freighter`
                  : `${selected.defaultSeats.economy + selected.defaultSeats.business + selected.defaultSeats.first} pax`}
              </p>
            </div>
            <div className="bg-[#111827] rounded-lg p-2.5">
              <p className="text-slate-500">Fuel Burn</p>
              <p className="text-slate-200 font-semibold">{selected.fuelBurn.toLocaleString()} kg/hr</p>
            </div>
          </div>

          {/* Condition toggle */}
          <div className="flex gap-2">
            <button
              onClick={() => setIsUsed(false)}
              className={cn(
                'flex-1 py-2 text-xs rounded-lg border font-medium',
                !isUsed ? 'bg-blue-600/20 border-blue-500 text-blue-300' : 'bg-[#111827] border-[#1e293b] text-slate-400'
              )}
            >
              Factory New
            </button>
            <button
              onClick={() => setIsUsed(true)}
              className={cn(
                'flex-1 py-2 text-xs rounded-lg border font-medium',
                isUsed ? 'bg-amber-600/20 border-amber-500 text-amber-300' : 'bg-[#111827] border-[#1e293b] text-slate-400'
              )}
            >
              Used Market (88% cond.)
            </button>
          </div>

          {/* Ownership toggle */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setOwnership('owned')}
              className={cn(
                'p-3 rounded-xl border text-left transition-all',
                ownership === 'owned' ? 'bg-blue-900/30 border-blue-500' : 'bg-[#111827] border-[#1e293b]'
              )}
            >
              <p className="text-xs font-semibold text-slate-200">Buy Outright</p>
              <p className="text-sm font-mono font-bold text-emerald-400 mt-1">{formatCurrency(buyCost, 'USD', true)}/ea</p>
            </button>
            <button
              onClick={() => setOwnership('leased')}
              className={cn(
                'p-3 rounded-xl border text-left transition-all',
                ownership === 'leased' ? 'bg-purple-900/30 border-purple-500' : 'bg-[#111827] border-[#1e293b]'
              )}
            >
              <p className="text-xs font-semibold text-slate-200">Operating Lease</p>
              <p className="text-sm font-mono font-bold text-purple-400 mt-1">{formatCurrency(leaseCost, 'USD', true)}/mo</p>
            </button>
          </div>

          {/* Quantity selector */}
          <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Quantity (Units)</span>
              <span className="text-[11px] text-slate-500">Max affordable: <b className="text-slate-300">{maxAffordable}</b></span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateQty(quantity - 1)}
                className="w-8 h-8 rounded-lg bg-[#0a0f1e] border border-[#1e293b] flex items-center justify-center text-slate-300 hover:border-blue-500"
              >
                <Minus size={14} />
              </button>
              <input
                type="number"
                min={1}
                max={50}
                value={quantity}
                onChange={e => updateQty(Number(e.target.value))}
                className="flex-1 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-1.5 text-center font-mono text-sm font-bold text-white focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => updateQty(quantity + 1)}
                className="w-8 h-8 rounded-lg bg-[#0a0f1e] border border-[#1e293b] flex items-center justify-center text-slate-300 hover:border-blue-500"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="flex gap-1.5">
              {[1, 2, 3, 5, 10].map(q => (
                <button
                  key={q}
                  type="button"
                  onClick={() => updateQty(q)}
                  className={cn(
                    'flex-1 py-1 rounded text-xs font-mono border transition-all',
                    quantity === q
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#0a0f1e] border-[#1e293b] text-slate-400 hover:text-white'
                  )}
                >
                  {q}×
                </button>
              ))}
            </div>
          </div>

          {/* Default Departure Time */}
          <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Clock size={12} className="text-sky-400" /> Jam Terbang Default
              </p>
              <p className="text-[11px] text-slate-500">Default 07:00 — otomatis terpakai saat membuka rute.</p>
            </div>
            <select
              value={preferredDepartureHour}
              onChange={(e) => setPreferredDepartureHour(Number(e.target.value))}
              className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-2.5 py-1.5 text-xs font-mono text-sky-400 focus:outline-none focus:border-blue-500"
            >
              {getDepartureTimeOptions(preferredDepartureHour).map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* Cash summary */}
          <div className="bg-[#111827] border border-[#1e293b] rounded-lg p-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Available Cash</span>
              <span className="font-mono text-slate-200">{formatCurrency(cash, 'USD', true)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Total Outlay ({quantity}× {ownership === 'owned' ? 'Buy' : '1st Mo Lease'})</span>
              <span className="font-mono text-amber-400">-{formatCurrency(totalUpfront, 'USD', true)}</span>
            </div>
            {ownership === 'leased' && (
              <div className="flex justify-between">
                <span className="text-slate-400">Ongoing Monthly Lease</span>
                <span className="font-mono text-purple-400">{formatCurrency(totalUpfront, 'USD', true)}/mo</span>
              </div>
            )}
            <div className="flex justify-between pt-1.5 border-t border-[#1e293b] font-semibold">
              <span className="text-slate-300">Cash After</span>
              <span className={cn('font-mono', cashAfter >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                {formatCurrency(cashAfter, 'USD', true)}
              </span>
            </div>
          </div>

          {!selectedUnlocked && (
            <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-950/30 border border-amber-700/40 rounded-lg p-2.5">
              <Lock size={14} className="shrink-0 text-amber-400" />
              <span>
                {selected.category.toUpperCase()} aircraft unlock at <b>Level {selectedRequiredLv}</b> (Current: Level {playerLevel}).
              </span>
            </div>
          )}

          {!canAfford && (
            <div className="flex items-center gap-2 text-xs text-red-400 bg-red-950/30 border border-red-800/40 rounded-lg p-2.5">
              <AlertTriangle size={14} className="shrink-0" />
              <span>Insufficient cash for {quantity}× unit(s). Lower quantity, lease instead, or take a loan in Finance.</span>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
