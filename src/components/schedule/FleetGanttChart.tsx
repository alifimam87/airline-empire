'use client';
// src/components/schedule/FleetGanttChart.tsx
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plane,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { AIRPORTS_BY_IATA } from '../../data/airports';
import {
  formatHourHHMM,
  getAirportRunwaySlotSummary,
  getDepartureTimeOptions,
  type GanttFlightBlock,
  type ScheduleConflict,
  type ScheduleValidationReport,
} from '../../engine/FlightSchedule';
import type { Aircraft, Route } from '../../types';
import { cn, getCountryFlag } from '../../lib/utils';
import { Button } from '../ui/Button';

interface FleetGanttChartProps {
  report: ScheduleValidationReport;
  routes: Route[];
  fleet: Aircraft[];
  dayOffset: number;
  currentHour: number;
  isId: boolean;
  onUpdateFlightTime: (routeId: string, flightNumber: string, departureHour: number | null) => void;
  onInspectRoute: (routeId: string) => void;
}

export function FleetGanttChart({
  report,
  routes,
  fleet,
  dayOffset,
  currentHour,
  isId,
  onUpdateFlightTime,
  onInspectRoute,
}: FleetGanttChartProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [rowFilter, setRowFilter] = useState<'all' | 'conflicts' | 'custom'>('all');
  const [selectedBlockKey, setSelectedBlockKey] = useState<string | null>(null);
  const airportKeys = useMemo(() => Object.keys(report.airportHourlyLoad), [report.airportHourlyLoad]);
  const [selectedRunwayAirport, setSelectedRunwayAirport] = useState<string>(() => airportKeys[0] ?? 'CGK');

  const activeRunwayAirport = airportKeys.includes(selectedRunwayAirport)
    ? selectedRunwayAirport
    : (airportKeys[0] ?? '');

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return report.rows.filter((row) => {
      if (rowFilter === 'conflicts' && row.conflicts.length === 0) return false;
      if (rowFilter === 'custom' && !row.blocks.some(b => b.isCustomOverride)) return false;
      if (!q) return true;
      return (
        row.aircraftReg.toLowerCase().includes(q) ||
        row.aircraftModel.toLowerCase().includes(q) ||
        row.baseIata.toLowerCase().includes(q) ||
        row.blocks.some(
          b =>
            b.leg.flightNumber.toLowerCase().includes(q) ||
            b.leg.fromIata.toLowerCase().includes(q) ||
            b.leg.toIata.toLowerCase().includes(q)
        )
      );
    });
  }, [report.rows, rowFilter, searchTerm]);

  const allBlocks = useMemo(() => report.rows.flatMap(r => r.blocks), [report.rows]);
  const selectedBlock: GanttFlightBlock | null = useMemo(() => {
    if (!selectedBlockKey) return null;
    return allBlocks.find(b => b.leg.legId === selectedBlockKey) ?? null;
  }, [allBlocks, selectedBlockKey]);

  const selectedSlotInfo = useMemo(() => {
    if (!selectedBlock) return null;
    return getAirportRunwaySlotSummary(
      selectedBlock.leg.fromIata,
      selectedBlock.leg.departHour,
      routes,
      fleet,
      AIRPORTS_BY_IATA,
      selectedBlock.routeId
    );
  }, [selectedBlock, routes, fleet]);

  const runwayHourlyBars = activeRunwayAirport ? (report.airportHourlyLoad[activeRunwayAirport] ?? []) : [];
  const activeRunwayAirportObj = activeRunwayAirport ? AIRPORTS_BY_IATA[activeRunwayAirport] : null;

  const focusConflictBlock = (c: ScheduleConflict) => {
    const row = report.rows.find(r => r.aircraftId === c.aircraftId && r.blocks.some(b => b.leg.flightNumber === c.flightNumber));
    const blk = row?.blocks.find(b => b.leg.flightNumber === c.flightNumber);
    if (blk) {
      setSelectedBlockKey(blk.leg.legId);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Validation & KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-sky-400 shrink-0">
            <Plane className="w-4 h-4" />
          </div>
          <div>
            <p className="text-lg font-bold font-mono text-slate-100 leading-tight">{report.rows.length}</p>
            <p className="text-[11px] text-slate-400">{isId ? 'Pesawat Terjadwal' : 'Scheduled Aircraft'}</p>
          </div>
        </div>

        <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-cyan-600/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <p className="text-lg font-bold font-mono text-slate-100 leading-tight">{report.avgUtilizationPct}%</p>
            <p className="text-[11px] text-slate-400">{isId ? 'Rata-rata Utilisasi' : 'Avg Utilization'}</p>
          </div>
        </div>

        <div className={cn(
          'border rounded-xl p-4 flex items-center gap-3',
          report.errorCount > 0
            ? 'bg-red-950/35 border-red-700/50'
            : 'bg-emerald-950/25 border-emerald-700/40'
        )}>
          <div className={cn(
            'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
            report.errorCount > 0 ? 'bg-red-600/25 text-red-400' : 'bg-emerald-600/25 text-emerald-400'
          )}>
            {report.errorCount > 0 ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          </div>
          <div>
            <p className={cn('text-lg font-bold font-mono leading-tight', report.errorCount > 0 ? 'text-red-300' : 'text-emerald-300')}>
              {report.errorCount}
            </p>
            <p className="text-[11px] text-slate-400">{isId ? 'Bentrok Jadwal' : 'Schedule Conflicts'}</p>
          </div>
        </div>

        <div className={cn(
          'border rounded-xl p-4 flex items-center gap-3',
          report.warningCount > 0
            ? 'bg-amber-950/30 border-amber-700/40'
            : 'bg-[#111827] border-[#1e293b]'
        )}>
          <div className={cn(
            'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
            report.warningCount > 0 ? 'bg-amber-600/20 text-amber-400' : 'bg-slate-800 text-slate-400'
          )}>
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <p className={cn('text-lg font-bold font-mono leading-tight', report.warningCount > 0 ? 'text-amber-300' : 'text-slate-200')}>
              {report.warningCount}
            </p>
            <p className="text-[11px] text-slate-400">{isId ? 'Peringatan Runway/Turn' : 'Runway/Turn Warnings'}</p>
          </div>
        </div>
      </div>

      {/* Conflict & Slot Alert Feed */}
      {report.conflicts.length > 0 && (
        <div className="bg-[#111827] border border-[#1e293b] rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              {isId ? `Validasi Jadwal (${report.conflicts.length} temuan)` : `Schedule Validation (${report.conflicts.length} issues)`}
            </h3>
            <span className="text-[11px] text-slate-500">
              {isId ? 'Klik saran untuk menggeser jam terbang otomatis' : 'Click suggestion to shift flight to a clean slot'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
            {report.conflicts.map((c) => (
              <div
                key={c.id}
                onClick={() => focusConflictBlock(c)}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-xs flex flex-col justify-between gap-2 cursor-pointer transition-colors',
                  c.severity === 'error'
                    ? 'bg-red-950/30 border-red-700/50 hover:border-red-500/70'
                    : 'bg-amber-950/20 border-amber-700/40 hover:border-amber-500/60'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-mono font-bold">
                      <span className={c.severity === 'error' ? 'text-red-300' : 'text-amber-300'}>
                        {c.flightNumber}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-200">{c.aircraftReg}</span>
                    </div>
                    <p className="text-slate-300 leading-snug">{isId ? c.messageId : c.messageEn}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {c.suggestedHour != null && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateFlightTime(c.routeId, c.flightNumber, c.suggestedHour!);
                      }}
                      className="px-2 py-1 rounded-md bg-blue-600/80 hover:bg-blue-500 text-white font-semibold text-[11px] transition-colors"
                    >
                      {isId ? `Geser ke ${formatHourHHMM(c.suggestedHour).time}` : `Move to ${formatHourHHMM(c.suggestedHour).time}`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectRoute(c.routeId);
                    }}
                    className="px-2 py-1 rounded-md bg-[#0a0f1e] border border-[#1e293b] text-slate-300 hover:text-white text-[11px]"
                  >
                    {isId ? 'Buka Rute' : 'Open Route'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main 24-Hour Fleet Gantt Chart */}
      <div className="bg-[#111827] border border-[#1e293b] rounded-2xl overflow-hidden">
        {/* Gantt Toolbar */}
        <div className="px-4 py-3 border-b border-[#1e293b] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={isId ? 'Cari reg, no terbang, bandara...' : 'Search reg, flight, airport...'}
                className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 w-56"
              />
            </div>

            <div className="flex bg-[#0a0f1e] border border-[#1e293b] p-0.5 rounded-lg text-xs">
              {([
                { id: 'all', label: isId ? 'Semua' : 'All' },
                { id: 'conflicts', label: isId ? `Bermasalah (${report.rows.filter(r => r.conflicts.length > 0).length})` : `Issues (${report.rows.filter(r => r.conflicts.length > 0).length})` },
                { id: 'custom', label: isId ? 'Jam Custom' : 'Custom Times' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRowFilter(tab.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-md font-medium transition-all',
                    rowFilter === tab.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" /> {isId ? 'Pergi' : 'Outbound'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-cyan-600 inline-block" /> {isId ? 'Pulang' : 'Return'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-600 inline-block" /> {isId ? 'Delay / Ketat' : 'Delay / Tight'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" /> {isId ? 'Bentrok' : 'Overlap'}
            </span>
          </div>
        </div>

        {/* Scrollable 24-hour Grid */}
        <div className="overflow-x-auto">
          <div className="min-w-[960px]">
            {/* Hour Ruler */}
            <div className="flex border-b border-[#1e293b] bg-[#0d1529]/70 text-[11px] font-mono text-slate-400">
              <div className="w-56 shrink-0 px-4 py-2.5 border-r border-[#1e293b] font-sans font-semibold text-slate-300">
                {isId ? 'Pesawat / Utilisasi' : 'Aircraft / Util.'}
              </div>
              <div className="flex-1 relative h-9">
                {Array.from({ length: 12 }, (_, idx) => {
                  const hr = idx * 2;
                  return (
                    <div
                      key={hr}
                      style={{ left: `${(hr / 24) * 100}%` }}
                      className="absolute top-0 bottom-0 border-l border-[#1e293b]/80 pl-1 flex items-center text-[10px]"
                    >
                      {String(hr).padStart(2, '0')}:00
                    </div>
                  );
                })}
                <div className="absolute right-1 top-0 bottom-0 flex items-center text-[10px]">24:00</div>
                {dayOffset === 0 && (
                  <div
                    style={{ left: `${((currentHour % 24) / 24) * 100}%` }}
                    className="absolute top-0 bottom-0 z-20 pointer-events-none"
                  >
                    <div className="w-0.5 h-full bg-rose-500" />
                    <span className="absolute -top-0.5 -translate-x-1/2 bg-rose-600 text-white text-[9px] px-1 rounded font-bold">
                      {formatHourHHMM(currentHour).time}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Aircraft Rows */}
            <div className="divide-y divide-[#1e293b]">
              {filteredRows.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {isId ? 'Tidak ada jadwal pesawat yang cocok dengan filter.' : 'No aircraft schedules match the current filter.'}
                </div>
              ) : (
                filteredRows.map((row) => {
                  const hasErr = row.conflicts.some(c => c.severity === 'error');
                  const hasWarn = row.conflicts.some(c => c.severity === 'warning');
                  return (
                    <div key={row.rowKey} className="flex items-stretch hover:bg-[#1a2235]/35 transition-colors">
                      {/* Left Aircraft Label */}
                      <div className="w-56 shrink-0 px-4 py-2.5 border-r border-[#1e293b] flex flex-col justify-center gap-0.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono font-bold text-xs text-slate-100 truncate">
                            {row.aircraftReg}
                          </span>
                          <span className={cn(
                            'text-[10px] font-mono font-bold px-1.5 py-0.5 rounded',
                            hasErr
                              ? 'bg-red-950/60 text-red-300 border border-red-700/50'
                              : hasWarn
                                ? 'bg-amber-950/50 text-amber-300 border border-amber-700/40'
                                : 'bg-emerald-950/40 text-emerald-300 border border-emerald-700/30'
                          )}>
                            {hasErr ? 'BENTROK' : `${row.utilizationPct}%`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="truncate max-w-[130px]">{row.aircraftModel}</span>
                          <span className="font-mono">{row.airborneHours}h</span>
                        </div>
                        {(row.aircraftStatus === 'maintenance' || row.aircraftStatus === 'grounded') && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-400">
                            <Wrench className="w-3 h-3" /> {row.aircraftStatus}
                          </span>
                        )}
                      </div>

                      {/* Right 24h Gantt Canvas */}
                      <div className="flex-1 relative h-16 overflow-hidden">
                        {/* Hour Grid Lines */}
                        {Array.from({ length: 24 }, (_, hr) => (
                          <div
                            key={hr}
                            style={{ left: `${(hr / 24) * 100}%` }}
                            className={cn(
                              'absolute top-0 bottom-0 border-l pointer-events-none',
                              hr % 2 === 0 ? 'border-[#1e293b]/70' : 'border-[#1e293b]/25'
                            )}
                          />
                        ))}

                        {/* Now Marker */}
                        {dayOffset === 0 && (
                          <div
                            style={{ left: `${((currentHour % 24) / 24) * 100}%` }}
                            className="absolute top-0 bottom-0 w-0.5 bg-rose-500/60 z-10 pointer-events-none"
                          />
                        )}

                        {/* Turnaround connectors between consecutive blocks */}
                        {row.blocks.slice(1).map((blk, i) => {
                          const prev = row.blocks[i];
                          const start = prev.leg.arriveHour;
                          const end = blk.leg.departHour;
                          if (end <= start || start >= 24 || end - start > 4) return null;
                          const clampedEnd = Math.min(24, end);
                          const widthPct = ((clampedEnd - start) / 24) * 100;
                          if (widthPct <= 0.2) return null;
                          const isTight = end - start < row.minTurnaroundHours - 0.02;
                          return (
                            <div
                              key={`turn-${prev.leg.legId}-${blk.leg.legId}`}
                              style={{
                                left: `${(start / 24) * 100}%`,
                                width: `${widthPct}%`,
                              }}
                              title={`Turnaround: ${Math.round((end - start) * 60)}m @ ${blk.leg.fromIata}`}
                              className={cn(
                                'absolute top-6 h-4 rounded-sm border border-dashed flex items-center justify-center text-[9px] font-mono pointer-events-none',
                                isTight
                                  ? 'bg-red-950/40 border-red-500/60 text-red-300'
                                  : 'bg-slate-800/45 border-slate-600/50 text-slate-400'
                              )}
                            >
                              {widthPct > 2.2 ? `${Math.round((end - start) * 60)}m` : ''}
                            </div>
                          );
                        })}

                        {/* Flight Blocks */}
                        {row.blocks.map((blk) =>
                          blk.segments.map((seg, sIdx) => {
                            const widthPct = Math.max(1.3, ((seg.endHour - seg.startHour) / 24) * 100);
                            const isSelected = selectedBlockKey === blk.leg.legId;
                            const depFmt = formatHourHHMM(blk.leg.departHour);
                            const arrFmt = formatHourHHMM(blk.leg.arriveHour);

                            const colorCls = blk.conflictSeverity === 'error'
                              ? 'bg-red-600/90 border-red-300 text-white'
                              : blk.conflictSeverity === 'warning' || (blk.leg.atcDelayMinutes ?? 0) > 0
                                ? 'bg-amber-600/90 border-amber-300 text-white'
                                : blk.leg.direction === 'return'
                                  ? 'bg-cyan-600/90 border-cyan-300/80 text-white'
                                  : 'bg-blue-600/90 border-sky-300/80 text-white';

                            return (
                              <button
                                key={`${blk.leg.legId}-seg-${sIdx}`}
                                type="button"
                                onClick={() => setSelectedBlockKey(isSelected ? null : blk.leg.legId)}
                                title={`${blk.leg.flightNumber} | ${blk.leg.fromIata}→${blk.leg.toIata} | ${depFmt.time}–${arrFmt.time}${arrFmt.nextDay ? '+1' : ''}${blk.leg.atcDelayMinutes ? ` (+${blk.leg.atcDelayMinutes}m ATC)` : ''}`}
                                style={{
                                  left: `${(seg.startHour / 24) * 100}%`,
                                  width: `${widthPct}%`,
                                }}
                                className={cn(
                                  'absolute top-2.5 h-11 rounded-lg border px-1.5 flex flex-col justify-center text-left overflow-hidden transition-all shadow-sm hover:brightness-110 z-10',
                                  colorCls,
                                  seg.isWrappedNextDay && 'opacity-75 border-dashed',
                                  blk.isCustomOverride && 'ring-1 ring-amber-300/90',
                                  isSelected && 'ring-2 ring-white scale-[1.02] z-20 shadow-lg'
                                )}
                              >
                                <div className="flex items-center justify-between gap-1 text-[10px] font-mono font-bold leading-none">
                                  <span className="truncate">{blk.leg.flightNumber}</span>
                                  {seg.isWrappedNextDay && <span className="text-[9px] text-amber-200">+1</span>}
                                </div>
                                {widthPct > 3.6 && (
                                  <div className="text-[9px] font-mono opacity-90 truncate mt-0.5 leading-none">
                                    {blk.leg.fromIata}→{blk.leg.toIata}
                                  </div>
                                )}
                                {widthPct > 6.5 && (
                                  <div className="text-[9px] font-mono opacity-75 truncate mt-0.5 leading-none">
                                    {depFmt.time}–{arrFmt.time}
                                  </div>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Selected Block Slot Editor Inspector */}
      {selectedBlock && (
        <div className="bg-[#111827] border border-blue-500/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-400" />
              <span className="font-mono font-bold text-sm text-slate-100">{selectedBlock.leg.flightNumber}</span>
              <span className="text-xs text-slate-400 font-mono">
                {selectedBlock.leg.fromIata} → {selectedBlock.leg.toIata}
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                {selectedBlock.trip.aircraftReg}
              </span>
              {selectedBlock.isCustomOverride && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 font-semibold">
                  {isId ? 'Jam Custom' : 'Custom Time'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {isId ? 'Jadwal aktif:' : 'Active schedule:'}{' '}
              <span className="font-mono text-slate-200">
                {formatHourHHMM(selectedBlock.leg.departHour).time} – {formatHourHHMM(selectedBlock.leg.arriveHour).time}
              </span>
              {selectedBlock.leg.runwayNumber ? ` · RWY ${selectedBlock.leg.runwayNumber}` : ''}
              {selectedBlock.leg.atcDelayMinutes ? ` · +${selectedBlock.leg.atcDelayMinutes}m ATC Delay` : ''}
              {selectedSlotInfo && (
                <>
                  {' '}· {selectedBlock.leg.fromIata}{' '}
                  <span className={selectedSlotInfo.isFull ? 'text-amber-400 font-semibold' : 'text-emerald-400'}>
                    ({selectedSlotInfo.usedInHour}/{selectedSlotInfo.hourlyCapacity} mvt/jam)
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-2.5 py-1.5 text-xs">
              <span className="text-slate-400">{isId ? 'Ubah Jam:' : 'Set Depart:'}</span>
              <select
                value={Math.round((((selectedBlock.leg.departHour % 24) + 24) % 24) * 4) / 4}
                onChange={(e) => onUpdateFlightTime(selectedBlock.routeId, selectedBlock.leg.flightNumber, Number(e.target.value))}
                className="bg-transparent font-mono font-bold text-sky-400 focus:outline-none"
              >
                {getDepartureTimeOptions(Math.round((((selectedBlock.leg.departHour % 24) + 24) % 24) * 4) / 4).map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            {selectedSlotInfo?.isFull && (
              <Button
                size="xs"
                variant="primary"
                onClick={() => onUpdateFlightTime(selectedBlock.routeId, selectedBlock.leg.flightNumber, selectedSlotInfo.nextSuggestedHour)}
              >
                {isId
                  ? `Slot Kosong (${formatHourHHMM(selectedSlotInfo.nextSuggestedHour).time})`
                  : `Free Slot (${formatHourHHMM(selectedSlotInfo.nextSuggestedHour).time})`}
              </Button>
            )}

            {selectedBlock.isCustomOverride && (
              <Button
                size="xs"
                variant="secondary"
                onClick={() => onUpdateFlightTime(selectedBlock.routeId, selectedBlock.leg.flightNumber, null)}
              >
                <RotateCcw className="w-3 h-3" /> Auto
              </Button>
            )}

            <Button size="xs" variant="secondary" onClick={() => onInspectRoute(selectedBlock.routeId)}>
              {isId ? 'Detail Rute' : 'Route View'}
            </Button>
          </div>
        </div>
      )}

      {/* Runway Hourly Slot Utilization Bar */}
      {activeRunwayAirport && runwayHourlyBars.length > 0 && (
        <div className="bg-[#111827] border border-[#1e293b] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <span>{getCountryFlag(activeRunwayAirportObj?.countryCode ?? '')}</span>
                {isId
                  ? `Kepadatan Runway per Jam — ${activeRunwayAirport} (${activeRunwayAirportObj?.runways ?? 1} Runway · Maks ${(activeRunwayAirportObj?.runways ?? 1) * 4}/jam)`
                  : `Hourly Runway Load — ${activeRunwayAirport} (${activeRunwayAirportObj?.runways ?? 1} RWY · Max ${(activeRunwayAirportObj?.runways ?? 1) * 4}/hr)`}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isId
                  ? 'Gabungan lepas landas & pendaratan pesawat Anda per jam. Hijau = lega, Kuning = padat, Merah = penuh (kena antrean ATC).'
                  : 'Combined player takeoffs & landings per hour. Green = open, Amber = busy, Red = full (triggers ATC spacing).'}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {airportKeys.slice(0, 10).map((iata) => (
                <button
                  key={iata}
                  type="button"
                  onClick={() => setSelectedRunwayAirport(iata)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-mono font-semibold border transition-all',
                    activeRunwayAirport === iata
                      ? 'bg-sky-600/25 border-sky-500 text-sky-300'
                      : 'bg-[#0a0f1e] border-[#1e293b] text-slate-400 hover:text-white'
                  )}
                >
                  {iata}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="grid gap-1 items-end pt-2 min-w-[680px]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
            {runwayHourlyBars.map((slot) => {
              const barPct = slot.totalMovements === 0 ? 6 : Math.max(18, slot.utilizationPct);
              const barColor = slot.isFull
                ? 'bg-red-500'
                : slot.utilizationPct >= 65
                  ? 'bg-amber-500'
                  : slot.totalMovements > 0
                    ? 'bg-emerald-500'
                    : 'bg-slate-800';
              return (
                <div
                  key={slot.hour}
                  title={`${String(slot.hour).padStart(2, '0')}:00–${String(slot.hour).padStart(2, '0')}:59 | Berangkat: ${slot.departures}, Tiba: ${slot.arrivals} (${slot.totalMovements}/${slot.capacity})`}
                  className="flex flex-col items-center gap-1"
                >
                  <div className="w-full h-14 bg-[#0a0f1e] border border-[#1e293b] rounded flex items-end p-0.5">
                    <div
                      style={{ height: `${barPct}%` }}
                      className={cn('w-full rounded-sm transition-all', barColor)}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-slate-400">
                    {slot.totalMovements > 0 ? slot.totalMovements : '·'}
                  </span>
                  <span className="text-[9px] font-mono text-slate-500">
                    {String(slot.hour).padStart(2, '0')}
                  </span>
                </div>
              );
            })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
