'use client';
// src/components/dashboard/WorldScenarioModal.tsx
import { Globe2, TrendingUp, TrendingDown, Fuel, DollarSign, Clock } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useTranslation } from '../../lib/i18n';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

export function WorldScenarioModal() {
  const { language } = useTranslation();
  const isId = language === 'id';
  const scenario = useGameStore((s) => s.pendingScenarioPopup);
  const dismissScenarioPopup = useGameStore((s) => s.dismissScenarioPopup);

  if (!scenario) return null;

  const demandPct = Math.round((scenario.demandMultiplier - 1) * 100);
  const fuelPct = Math.round((scenario.fuelMultiplier - 1) * 100);
  const costPct = Math.round((scenario.costMultiplier - 1) * 100);

  const badgeClass =
    scenario.severity === 'positive'
      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
      : scenario.severity === 'negative'
        ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
        : 'bg-amber-500/20 border-amber-500/40 text-amber-300';

  return (
    <Modal
      isOpen={!!scenario}
      onClose={dismissScenarioPopup}
      title={isId ? 'Breaking News: Kondisi Dunia & Pasar Berubah' : 'Breaking News: Global Market Event'}
      size="md"
      footer={
        <Button variant="primary" className="w-full sm:w-auto" onClick={dismissScenarioPopup}>
          {isId ? 'Mengerti & Pantau Maskapai' : 'Acknowledge & Continue'}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3.5 p-4 rounded-xl bg-[#0A1328] border border-[#1E2D4F]">
          <div className="w-11 h-11 rounded-xl bg-blue-600/20 border border-blue-500/35 flex items-center justify-center shrink-0">
            <Globe2 className="w-6 h-6 text-[#60A5FA]" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${badgeClass}`}>
                {scenario.category}
              </span>
              <span className="text-[11px] font-mono text-slate-400 inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> {scenario.totalDays} {isId ? 'hari' : 'days'}
              </span>
            </div>
            <h3 className="text-base font-extrabold text-slate-100">
              {isId ? scenario.titleId : scenario.titleEn}
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {isId ? scenario.descriptionId : scenario.descriptionEn}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-3">
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 mb-1">
              {demandPct >= 0 ? <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> : <TrendingDown className="w-3.5 h-3.5 text-rose-400" />}
              <span>Demand</span>
            </div>
            <p className={`text-sm font-mono font-bold ${demandPct > 0 ? 'text-emerald-400' : demandPct < 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {demandPct > 0 ? `+${demandPct}%` : `${demandPct}%`}
            </p>
          </div>

          <div className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-3">
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 mb-1">
              <Fuel className="w-3.5 h-3.5 text-amber-400" />
              <span>Avtur</span>
            </div>
            <p className={`text-sm font-mono font-bold ${fuelPct < 0 ? 'text-emerald-400' : fuelPct > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {fuelPct > 0 ? `+${fuelPct}%` : `${fuelPct}%`}
            </p>
          </div>

          <div className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-3">
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 mb-1">
              <DollarSign className="w-3.5 h-3.5 text-sky-400" />
              <span>{isId ? 'Biaya Ops' : 'Ops Cost'}</span>
            </div>
            <p className={`text-sm font-mono font-bold ${costPct < 0 ? 'text-emerald-400' : costPct > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {costPct > 0 ? `+${costPct}%` : `${costPct}%`}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default WorldScenarioModal;
