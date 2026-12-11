'use client';
// src/components/screens/CompetitorScreen.tsx
import { useState } from 'react';
import { Users, TrendingUp, TrendingDown, X, Plane, Lock, Handshake, Globe2 } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { useGameStore } from '../../store/gameStore';
import { useFinancials } from '../../hooks/useFinancials';
import { isFeatureUnlocked } from '../../engine/LevelSystem';
import { AIRCRAFT_MODELS_BY_ID } from '../../data/aircraft';
import { formatCurrency, cn, getCountryFlag } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

const ALLIANCE_OPTIONS = ['SkyHorizon Alliance', 'StarBridge Global', 'Oceanic One'];

export function CompetitorScreen() {
  const { t, language } = useTranslation();
  const {
    competitors,
    airline,
    routes,
    playerLevel,
    isSandboxMode,
    codesharePartners,
    allianceName,
    signCodeshare,
    cancelCodeshare,
    joinAlliance,
    leaveAlliance,
  } = useGameStore();
  const { totalRevenue: playerRevenue } = useFinancials();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [customAlliance, setCustomAlliance] = useState('');
  const codeshareUnlocked = isFeatureUnlocked('codeshare', playerLevel, isSandboxMode);
  const allianceUnlocked = isFeatureUnlocked('alliance', playerLevel, isSandboxMode);
  const isId = language === 'id';

  const marketShareData = [
    { name: airline?.name ?? 'Your Airline', value: Math.max(0, playerRevenue), color: airline?.logoColor ?? '#3b82f6' },
    ...competitors.filter(c => c.isActive).map(c => ({
      name: c.name,
      value: c.monthlyRevenue,
      color: c.color,
    })),
  ].filter(d => d.value > 0);

  const sortedByRevenue = [
    { id: 'player', name: airline?.name ?? 'Your Airline', rev: playerRevenue },
    ...competitors.filter(c => c.isActive).map(c => ({ id: c.id, name: c.name, rev: c.monthlyRevenue })),
  ].sort((a, b) => b.rev - a.rev);

  const playerRank = sortedByRevenue.findIndex(x => x.id === 'player') + 1;
  const selectedComp = competitors.find(c => c.id === selectedId) ?? null;

  return (
    <div className="flex h-full bg-[var(--bg-primary)] overflow-hidden relative">
      <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 space-y-5 max-w-[1600px] mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1E4ED8] to-[#2563EB] flex items-center justify-center shadow-[0_6px_18px_rgba(37,99,235,0.4)] shrink-0">
            <Users className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-100 tracking-tight">{t('competitorsTitle')}</h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              {competitors.filter(c => c.isActive).length} active rival airlines expanding, adjusting fares, and competing for market share
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-1">
            <CardHeader><CardTitle>{t('globalRevShare')}</CardTitle></CardHeader>
            <CardBody className="flex items-center justify-center">
              {marketShareData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={marketShareData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} innerRadius={45}>
                      {marketShareData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: 'var(--text-primary)',
                      }}
                      itemStyle={{ color: 'var(--text-primary)' }}
                      formatter={(v) => formatCurrency(Number(Array.isArray(v) ? v[0] : (v ?? 0)), 'USD', true)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-8 text-slate-600">
                  <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="text-xs">No market data yet</p>
                </div>
              )}
            </CardBody>
          </Card>

          <div className="md:col-span-2 grid grid-cols-2 gap-4 content-start">
            {[
              { label: 'Active Airlines', value: competitors.filter(c => c.isActive).length + 1 },
              { label: 'Your Market Rank', value: `#${playerRank}`, desc: 'by monthly revenue' },
              { label: 'Market Leader', value: sortedByRevenue[0]?.name ?? '—' },
              { label: 'Bankrupt / Merged', value: competitors.filter(c => !c.isActive).length },
            ].map(s => (
              <Card key={s.label}><CardBody className="p-4">
                <p className="text-xs text-slate-500 mb-1">{s.label}</p>
                <p className="text-xl font-bold text-slate-200 truncate">{s.value}</p>
                {s.desc && <p className="text-xs text-slate-600">{s.desc}</p>}
              </CardBody></Card>
            ))}
          </div>
        </div>

        {/* Airline Alliance & Codeshare System */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle icon={<Handshake className="w-4 h-4 text-cyan-400" />}>
                {isId ? 'Kemitraan Codeshare' : 'Codeshare Partnerships'}
              </CardTitle>
              <span className="text-xs font-mono text-slate-400">
                {codeshareUnlocked ? `${codesharePartners.length} active` : '🔒 Lv.25'}
              </span>
            </CardHeader>
            <CardBody className="text-xs text-slate-400">
              {codeshareUnlocked
                ? (isId
                  ? 'Pilih maskapai di bawah untuk menandatangani perjanjian codeshare (+8% permintaan penumpang per mitra, maks +20%).'
                  : 'Select an active rival airline below to sign a codeshare agreement (+8% route demand boost per partner, up to +20%).')
                : (isId
                  ? 'Terkunci — Capai Player Level 25 untuk membuka kemitraan codeshare dengan maskapai lain.'
                  : 'Locked — Reach Player Level 25 to unlock codeshare agreements with rival airlines.')}
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle icon={<Globe2 className="w-4 h-4 text-purple-400" />}>
                {isId ? 'Aliansi Maskapai Global' : 'Global Airline Alliance'}
              </CardTitle>
              <span className="text-xs font-mono text-slate-400">
                {allianceUnlocked ? (allianceName || (isId ? 'Belum bergabung' : 'Independent')) : '🔒 Lv.30'}
              </span>
            </CardHeader>
            <CardBody className="space-y-2.5">
              {!allianceUnlocked ? (
                <p className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Lock size={13} className="text-amber-400 shrink-0" />
                  {isId ? 'Terkunci — Capai Player Level 30 untuk bergabung ke aliansi global.' : 'Locked — Reach Player Level 30 to join a global airline alliance.'}
                </p>
              ) : allianceName ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-emerald-300 font-semibold">
                    {allianceName} (+5% intl demand · -15% intl slot fees)
                  </span>
                  <Button size="xs" variant="outline" onClick={leaveAlliance}>
                    {isId ? 'Keluar Aliansi' : 'Leave Alliance'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    {ALLIANCE_OPTIONS.map(al => (
                      <Button key={al} size="xs" variant="outline" onClick={() => joinAlliance(al)}>
                        {al}
                      </Button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customAlliance}
                      onChange={(e) => setCustomAlliance(e.target.value)}
                      placeholder={isId ? 'Atau buat aliansi baru...' : 'Or found custom alliance...'}
                      className="flex-1 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-2.5 py-1 text-xs text-slate-200"
                    />
                    <Button
                      size="xs"
                      variant="primary"
                      disabled={!customAlliance.trim()}
                      onClick={() => {
                        joinAlliance(customAlliance.trim());
                        setCustomAlliance('');
                      }}
                    >
                      {isId ? 'Bentuk' : 'Found'}
                    </Button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Competitor cards */}
        <div className="space-y-3">
          {competitors.map(comp => {
            const profit = comp.monthlyRevenue - comp.monthlyExpenses;
            const isGrowing = profit >= 0;
            const fleetTotal = comp.fleet.reduce((s, f) => s + f.count, 0);
            const overlapCount = routes.filter(
              r =>
                r.status === 'active' &&
                (comp.routes.includes(`${r.originIata}-${r.destIata}`) ||
                  comp.routes.includes(`${r.destIata}-${r.originIata}`))
            ).length;

            return (
              <Card
                key={comp.id}
                hover
                onClick={() => setSelectedId(selectedId === comp.id ? null : comp.id)}
                className={cn(selectedId === comp.id && 'border-blue-500 ring-1 ring-blue-500/30')}
              >
                <CardBody className="p-5">
                  <div className="flex items-center gap-4">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0"
                      style={{ backgroundColor: comp.color }}
                    >
                      {comp.iataCode}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-slate-200">{comp.name}</p>
                        <Badge variant={comp.stage}>{comp.stage}</Badge>
                        {overlapCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 border border-amber-500/35 text-amber-300">
                            {overlapCount} {isId ? 'rute bersaing' : 'contested'}
                          </span>
                        )}
                        {!comp.isActive && (
                          <Badge variant="grounded">{comp.mergedInto ? `Merged → ${comp.mergedInto}` : 'Bankrupt'}</Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Hub: {comp.hub}{(comp.secondaryHubs?.length ?? 0) > 0 ? ` (+${comp.secondaryHubs?.join(', ')})` : ''} · {comp.homeCountry} {getCountryFlag(comp.homeCountryCode)}
                        {comp.recentAction && <span className="text-slate-400"> · {comp.recentAction}</span>}
                      </p>
                    </div>

                    <div className="hidden md:grid grid-cols-3 gap-6 text-right">
                      <div>
                        <p className="text-xs text-slate-500">Fleet</p>
                        <p className="text-sm font-bold text-slate-200">{fleetTotal} ac</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Routes</p>
                        <p className="text-sm font-bold text-slate-200">{comp.routes.length}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Monthly P/L</p>
                        <div className={cn('flex items-center justify-end gap-1 text-sm font-bold font-mono', isGrowing ? 'text-emerald-400' : 'text-red-400')}>
                          {isGrowing ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                          {isGrowing ? '+' : ''}{formatCurrency(profit, 'USD', true)}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Competitor Detail Drawer */}
      {selectedComp && (
        <>
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px] z-30 xl:hidden"
            onClick={() => setSelectedId(null)}
          />
          <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[380px] xl:static xl:w-[380px] flex-shrink-0 bg-[#0d1529] border-l border-[#1e293b] flex flex-col h-full overflow-hidden shadow-2xl xl:shadow-none">
          <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-xs" style={{ backgroundColor: selectedComp.color }}>
                {selectedComp.iataCode}
              </div>
              <div>
                <h3 className="font-bold text-slate-100 text-sm">{selectedComp.name}</h3>
                <p className="text-xs text-slate-400">
                  Hub: {selectedComp.hub}{(selectedComp.secondaryHubs?.length ?? 0) > 0 ? ` (${selectedComp.secondaryHubs?.join(', ')})` : ''} · Rep: {selectedComp.reputation}/100
                </p>
              </div>
            </div>
            <button onClick={() => setSelectedId(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2235]">
              <X size={16} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
            <p className="text-slate-400 leading-relaxed">{selectedComp.description}</p>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#111827] border border-[#1e293b] rounded-lg p-3">
                <p className="text-slate-500">Cash Reserves</p>
                <p className="text-sm font-mono font-bold text-emerald-400 mt-0.5">{formatCurrency(selectedComp.cash, 'USD', true)}</p>
              </div>
              <div className="bg-[#111827] border border-[#1e293b] rounded-lg p-3">
                <p className="text-slate-500">Pricing Strategy</p>
                <p className="text-sm font-mono font-bold text-sky-400 mt-0.5">{Math.round(selectedComp.priceModifier * 100)}% of market</p>
              </div>
            </div>

            <div className="bg-[#111827] border border-[#1e293b] rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Handshake size={13} className="text-cyan-400" /> Codeshare
                </span>
                {!codeshareUnlocked && <span className="text-[11px] text-amber-400">🔒 Lv.25</span>}
              </div>
              {!codeshareUnlocked && (
                <p className="text-[11px] text-slate-500">
                  {isId
                    ? `Capai Level 25 untuk membuka perjanjian codeshare (+8% permintaan penumpang) dengan ${selectedComp.name}.`
                    : `Reach Level 25 to sign a codeshare agreement (+8% passenger demand) with ${selectedComp.name}.`}
                </p>
              )}
              {codeshareUnlocked && selectedComp.isActive && (
                codesharePartners.includes(selectedComp.id) ? (
                  <Button size="xs" variant="danger" className="w-full" onClick={() => cancelCodeshare(selectedComp.id)}>
                    {isId ? 'Putuskan Codeshare' : 'End Codeshare'}
                  </Button>
                ) : (
                  <Button size="xs" variant="primary" className="w-full" onClick={() => signCodeshare(selectedComp.id)}>
                    {isId ? 'Tanda Tangani Codeshare' : 'Sign Codeshare Agreement'}
                  </Button>
                )
              )}
            </div>

            <div>
              <h4 className="font-semibold text-slate-300 uppercase mb-2">Fleet Breakdown</h4>
              <div className="space-y-1.5">
                {selectedComp.fleet.map(f => {
                  const model = AIRCRAFT_MODELS_BY_ID[f.modelId];
                  return (
                    <div key={f.modelId} className="flex justify-between bg-[#111827] border border-[#1e293b] rounded-lg px-3 py-2">
                      <span className="text-slate-200">{model?.fullName ?? f.modelId}</span>
                      <span className="font-mono text-sky-400 font-bold">{f.count}x</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-slate-300 uppercase mb-2">Route Network ({selectedComp.routes.length})</h4>
              <div className="flex flex-wrap gap-1.5">
                {selectedComp.routes.map(rc => {
                  const competes = routes.some(
                    r => `${r.originIata}-${r.destIata}` === rc || `${r.destIata}-${r.originIata}` === rc
                  );
                  return (
                    <span
                      key={rc}
                      className={cn(
                        'px-2 py-1 rounded border font-mono text-[11px] flex items-center gap-1',
                        competes
                          ? 'bg-red-950/40 border-red-700/50 text-red-300'
                          : 'bg-[#111827] border-[#1e293b] text-slate-300'
                      )}
                    >
                      <Plane size={10} /> {rc}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
          </aside>
        </>
      )}
    </div>
  );
}

export default CompetitorScreen;
