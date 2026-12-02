'use client';
// src/components/routes/RouteCoverageAlertModal.tsx
import { AlertTriangle, Plane, Plus, Wrench } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useTranslation } from '../../lib/i18n';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

export function RouteCoverageAlertModal() {
  const { language } = useTranslation();
  const isId = language === 'id';
  const alerts = useGameStore((s) => s.routeCoverageAlerts ?? []);
  const fleet = useGameStore((s) => s.fleet);
  const assignAircraftToRoute = useGameStore((s) => s.assignAircraftToRoute);
  const dismissRouteCoverageAlerts = useGameStore((s) => s.dismissRouteCoverageAlerts);
  const setView = useUIStore((s) => s.setView);

  if (alerts.length === 0) return null;

  const operationalFleet = fleet.filter(
    (ac) => ac.status !== 'maintenance' && ac.status !== 'grounded'
  );

  return (
    <Modal
      isOpen={alerts.length > 0}
      onClose={dismissRouteCoverageAlerts}
      title={
        isId
          ? `Peringatan Harian: ${alerts.length} Rute Tanpa Pesawat Siap Terbang`
          : `Daily Alert: ${alerts.length} Route(s) Missing Operational Aircraft`
      }
      size="lg"
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => {
              dismissRouteCoverageAlerts();
              setView('fleet');
            }}
          >
            {isId ? 'Buka Manajemen Armada' : 'Open Fleet Screen'}
          </Button>
          <Button variant="primary" onClick={dismissRouteCoverageAlerts}>
            {isId ? 'Tutup Peringatan' : 'Dismiss'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-950/35 border border-amber-500/35 text-xs text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {isId
              ? 'Rute aktif di bawah ini tidak memiliki pesawat yang dapat terbang hari ini (misalnya pesawat utama sedang dalam mode Maintenance). Anda dapat langsung menugaskan pesawat cadangan / multi-rute yang tersedia di bawah ini.'
              : 'The active routes below have no operational aircraft today (for example, the primary jet is in Maintenance). You can assign an available or multi-route aircraft directly below.'}
          </p>
        </div>

        <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
          {alerts.map((alert) => {
            const matchingPlanes = operationalFleet
              .filter((ac) => ac.range >= alert.distanceKm)
              .sort((a, b) => {
                const aIdle = !a.assignedRouteId ? 0 : 1;
                const bIdle = !b.assignedRouteId ? 0 : 1;
                return aIdle - bIdle || a.utilizationRate - b.utilizationRate;
              });

            const reasonLabel =
              alert.reason === 'maintenance'
                ? isId
                  ? `Pesawat utama sedang Maintenance (${alert.affectedRegistrations.join(', ')})`
                  : `Primary aircraft in Maintenance (${alert.affectedRegistrations.join(', ')})`
                : alert.reason === 'grounded'
                  ? isId
                    ? `Pesawat Grounded (${alert.affectedRegistrations.join(', ')})`
                    : `Aircraft Grounded (${alert.affectedRegistrations.join(', ')})`
                  : isId
                    ? 'Belum ada pesawat ditugaskan'
                    : 'No aircraft assigned';

            return (
              <div
                key={alert.routeId}
                className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#60A5FA]">
                        {alert.flightNumber}
                      </span>
                      <span className="font-bold text-slate-100 text-sm">
                        {alert.originIata} ↔ {alert.destIata}
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        ({Math.round(alert.distanceKm).toLocaleString()} km)
                      </span>
                    </div>
                    <p className="text-xs text-amber-300 flex items-center gap-1.5 mt-1">
                      <Wrench className="w-3.5 h-3.5 shrink-0" />
                      {reasonLabel}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    {isId
                      ? `Opsi Pesawat Available (${matchingPlanes.length})`
                      : `Available Aircraft Options (${matchingPlanes.length})`}
                  </p>
                  {matchingPlanes.length === 0 ? (
                    <p className="text-xs text-slate-400 bg-[#0D162B] border border-[#1E2D4F] rounded-lg p-3">
                      {isId
                        ? 'Tidak ada pesawat yang siap terbang dengan jarak tempuh mencukupi saat ini.'
                        : 'No operational aircraft with sufficient range currently available.'}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {matchingPlanes.slice(0, 4).map((ac) => (
                        <div
                          key={ac.id}
                          className="flex items-center justify-between gap-2 bg-[#0D162B] border border-[#1E2D4F] rounded-lg p-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                              <Plane className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                              <span className="font-mono text-sky-400">{ac.registration}</span>
                              <span className="truncate">{ac.modelName}</span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                              {ac.totalSeats} seats · Cond {Math.round(ac.condition * 100)}% ·{' '}
                              {ac.assignedRouteId ? `Multi-Assign (${ac.utilizationRate}%)` : 'Idle'}
                            </p>
                          </div>
                          <Button
                            size="xs"
                            variant="primary"
                            onClick={() => {
                              assignAircraftToRoute(ac.id, alert.routeId, { keepExisting: true, isTemporarySubstitute: true });
                            }}
                          >
                            <Plus className="w-3 h-3" /> {isId ? 'Pakai' : 'Assign'}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}

export default RouteCoverageAlertModal;
