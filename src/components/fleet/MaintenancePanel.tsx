'use client';
// src/components/fleet/MaintenancePanel.tsx
import { Wrench, ShieldCheck } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { aircraftManager } from '../../engine/AircraftManager';
import { formatCurrency, cn } from '../../lib/utils';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useTranslation } from '../../lib/i18n';

interface MaintenancePanelProps {
  onClose: () => void;
}

const THRESHOLD_OPTIONS = [
  { label: '85% (Strict)', value: 0.85 },
  { label: '80% (Recommended)', value: 0.80 },
  { label: '75% (Balanced)', value: 0.75 },
  { label: '65% (Economy)', value: 0.65 },
  { label: '50% (Risky)', value: 0.50 },
];

export default function MaintenancePanel({ onClose }: MaintenancePanelProps) {
  const { t } = useTranslation();
  const {
    fleet,
    cash,
    autoMaintenance,
    autoMaintenanceThreshold,
    scheduleMaintenance,
    setAutoMaintenance,
    setAutoMaintenanceThreshold,
  } = useGameStore();

  const sorted = [...fleet].sort((a, b) => a.condition - b.condition);
  const urgentCount = fleet.filter(a => a.condition < 0.80).length;
  const isAutoOn = !!autoMaintenance;
  const activeThreshold = autoMaintenanceThreshold ?? 0.75;

  return (
    <Modal isOpen={true} onClose={onClose} title={t('hangarTitle')} size="lg">
      <div className="space-y-4">
        {/* Auto-Maintenance Settings Box */}
        <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className={cn('w-5 h-5 mt-0.5 shrink-0', isAutoOn ? 'text-emerald-400' : 'text-slate-500')} />
              <div>
                <p className="text-sm font-semibold text-slate-100">{t('autoMaintTitle')}</p>
                <p className="text-xs text-slate-400">
                  {isAutoOn
                    ? `${t('autoMaintOnDesc')} (${Math.round(activeThreshold * 100)}%)`
                    : t('autoMaintOffDesc')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoMaintenance(!isAutoOn)}
              className={cn(
                'px-4 py-1.5 rounded-lg text-xs font-bold border transition-all shrink-0',
                isAutoOn
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-[#111827] border-[#1e293b] text-slate-400 hover:text-white'
              )}
            >
              {isAutoOn ? t('autoMaintOn') : t('autoMaintOff')}
            </button>
          </div>

          {isAutoOn && (
            <div className="pt-2 border-t border-[#1e293b]">
              <p className="text-xs text-slate-400 mb-2">{t('triggerCondition')}:</p>
              <div className="flex flex-wrap gap-1.5">
                {THRESHOLD_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAutoMaintenanceThreshold(opt.value)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-medium border transition-all',
                      Math.abs(activeThreshold - opt.value) < 0.01
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#111827] border-[#1e293b] text-slate-400 hover:text-white'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-3">
            <p className="text-xs text-slate-500">{t('totalAircraft')}</p>
            <p className="text-xl font-bold text-slate-200">{fleet.length}</p>
          </div>
          <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-3">
            <p className="text-xs text-slate-500">{t('checksRecommended')}</p>
            <p className={`text-xl font-bold ${urgentCount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{urgentCount}</p>
          </div>
          <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-3">
            <p className="text-xs text-slate-500">{t('inHangarNow')}</p>
            <p className="text-xl font-bold text-sky-400">{fleet.filter(a => a.status === 'maintenance').length}</p>
          </div>
        </div>

        {sorted.length === 0 ? (
          <p className="text-center text-slate-500 py-8 text-sm">No aircraft in fleet.</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {sorted.map(ac => {
              const condPct = Math.round(ac.condition * 100);
              const cost = aircraftManager.calculateMaintenanceCost(ac);
              const canAfford = cash >= cost;
              return (
                <div key={ac.id} className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-3.5 flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sky-400 text-sm">{ac.registration}</span>
                      <span className="text-slate-300 text-xs truncate">{ac.modelName}</span>
                      <Badge variant={ac.status}>{ac.status}</Badge>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${condPct >= 80 ? 'bg-emerald-500' : condPct >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                          style={{ width: `${condPct}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono font-semibold text-slate-200 w-10 text-right">{condPct}%</span>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {ac.status === 'maintenance' ? (
                      <span className="text-xs text-amber-400 font-medium">{ac.maintenanceDaysRemaining}d left</span>
                    ) : (
                      <Button
                        size="sm"
                        variant={condPct < 80 ? 'amber' : 'outline'}
                        disabled={!canAfford || condPct >= 99}
                        onClick={() => scheduleMaintenance(ac.id)}
                      >
                        <Wrench size={12} /> {formatCurrency(cost, 'USD', true)}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
