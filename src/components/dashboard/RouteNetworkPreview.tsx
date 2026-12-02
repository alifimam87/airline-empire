'use client';
// src/components/dashboard/RouteNetworkPreview.tsx
import { useMemo } from 'react';
import { Globe, ArrowRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { AIRPORTS_BY_IATA } from '../../data/airports';
import { WORLD_LANDMASS_POLYGONS } from '../../data/worldCoastlines';
import { getEffectiveRouteLegs } from '../../engine/FlightSchedule';
import { useTranslation } from '../../lib/i18n';

function project([lat, lng]: [number, number]): [number, number] {
  const x = ((lng + 180) / 360) * 600;
  const y = ((82 - lat) / 150) * 280;
  return [x, Math.max(12, Math.min(268, y))];
}

const CONTINENT_PATHS = WORLD_LANDMASS_POLYGONS.map((poly) => {
  return (
    poly
      .map((pt, idx) => {
        const [x, y] = project(pt);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + ' Z'
  );
});

export function RouteNetworkPreview() {
  const { language } = useTranslation();
  const isId = language === 'id';
  const routes = useGameStore((s) => s.routes);
  const fleet = useGameStore((s) => s.fleet);
  const hubs = useGameStore((s) => s.hubs);
  const airline = useGameStore((s) => s.airline);
  const setView = useUIStore((s) => s.setView);

  const primaryHubIata = airline?.hubIata || hubs[0]?.iata || 'CGK';
  const primaryHubAp = AIRPORTS_BY_IATA[primaryHubIata];

  const { arcs, nodes } = useMemo(() => {
    const fleetMap = new Map(fleet.map(a => [a.id, a]));
    const hubSet = new Set(hubs.map(h => h.iata));
    const arcList: { key: string; d: string; isProfitable: boolean }[] = [];
    const seenSeg = new Set<string>();
    const nodeMap = new Map<string, { iata: string; x: number; y: number; isHub: boolean }>();

    const addNode = (iata: string) => {
      const ap = AIRPORTS_BY_IATA[iata];
      if (!ap || nodeMap.has(iata)) return;
      const [x, y] = project([ap.lat, ap.lng]);
      nodeMap.set(iata, { iata, x, y, isHub: hubSet.has(iata) || iata === primaryHubIata });
    };

    addNode(primaryHubIata);

    for (const r of routes) {
      if (r.status !== 'active') continue;
      const acIds = r.assignedAircraftIds?.length ? r.assignedAircraftIds : r.assignedAircraftId ? [r.assignedAircraftId] : [];
      const acList = acIds.map(id => fleetMap.get(id)).filter((a): a is NonNullable<typeof a> => !!a);
      const legs = getEffectiveRouteLegs(r, acList);

      for (const leg of legs) {
        const a = AIRPORTS_BY_IATA[leg.fromIata];
        const b = AIRPORTS_BY_IATA[leg.toIata];
        if (!a || !b) continue;
        addNode(leg.fromIata);
        addNode(leg.toIata);

        const segKey = `${leg.fromIata}-${leg.toIata}`;
        if (seenSeg.has(segKey)) continue;
        seenSeg.add(segKey);

        const [x1, y1] = project([a.lat, a.lng]);
        const [x2, y2] = project([b.lat, b.lng]);
        const mx = (x1 + x2) / 2;
        const dist = Math.hypot(x2 - x1, y2 - y1);
        const my = Math.min(y1, y2) - Math.min(45, dist * 0.24);
        arcList.push({
          key: segKey,
          d: `M ${x1.toFixed(1)},${y1.toFixed(1)} Q ${mx.toFixed(1)},${Math.max(8, my).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
          isProfitable: r.monthlyProfit >= 0,
        });
      }
    }

    return { arcs: arcList, nodes: Array.from(nodeMap.values()) };
  }, [routes, fleet, hubs, primaryHubIata]);

  const primaryPos = primaryHubAp ? project([primaryHubAp.lat, primaryHubAp.lng]) : [468, 164];

  return (
    <Card className="h-full flex flex-col overflow-hidden">
      <CardHeader>
        <CardTitle icon={<Globe className="w-4 h-4 text-[#60A5FA]" />}>
          {isId ? 'Jaringan Rute Global' : 'Route Network'}
        </CardTitle>
        <button
          type="button"
          onClick={() => setView('world-map')}
          className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#14203B] border border-[#1E2D4F] text-slate-200 hover:border-[#3B82F6] hover:text-[#60A5FA] inline-flex items-center gap-1 transition-colors"
        >
          <span>{isId ? 'Buka Peta' : 'View Network'}</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </CardHeader>

      <CardBody className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2">
        <div
          onClick={() => setView('world-map')}
          className="photo-card-dark relative flex-1 min-h-[210px] rounded-xl bg-[#070F22] border border-[#1E2D4F] overflow-hidden cursor-pointer group"
        >
          <svg viewBox="0 0 600 280" className="w-full h-full object-cover">
            <defs>
              <pattern id="dotGridNet" width="12" height="12" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="0.7" fill="rgba(96, 165, 250, 0.10)" />
              </pattern>
              <pattern id="landDotPattern" width="4.5" height="4.5" patternUnits="userSpaceOnUse">
                <rect width="4.5" height="4.5" fill="rgba(30, 58, 128, 0.34)" />
                <circle cx="2.2" cy="2.2" r="0.95" fill="rgba(96, 165, 250, 0.38)" />
              </pattern>
              <radialGradient id="hubGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(59, 130, 246, 0.35)" />
                <stop offset="100%" stopColor="rgba(59, 130, 246, 0)" />
              </radialGradient>
            </defs>

            <rect width="600" height="280" fill="url(#dotGridNet)" />

            {/* Real-world dotted landmass silhouettes */}
            {CONTINENT_PATHS.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="url(#landDotPattern)"
                stroke="rgba(96, 165, 250, 0.36)"
                strokeWidth="0.75"
                strokeLinejoin="round"
              />
            ))}

            {/* Hub glow */}
            <circle cx={primaryPos[0]} cy={primaryPos[1]} r="48" fill="url(#hubGlow)" />

            {/* Flight Route Arcs */}
            {arcs.map((arc) => (
              <path
                key={arc.key}
                d={arc.d}
                fill="none"
                stroke={arc.isProfitable ? '#60A5FA' : '#FBBF24'}
                strokeWidth="1.5"
                strokeOpacity="0.82"
              />
            ))}

            {/* Destination & Hub Pins */}
            {nodes.map((n) => (
              <g key={n.iata}>
                {n.isHub ? (
                  <>
                    <circle cx={n.x} cy={n.y} r="7" fill="rgba(251, 191, 36, 0.25)" />
                    <circle cx={n.x} cy={n.y} r="3.6" fill="#FBBF24" stroke="#ffffff" strokeWidth="1" />
                  </>
                ) : (
                  <circle cx={n.x} cy={n.y} r="2.6" fill="#60A5FA" stroke="#070F22" strokeWidth="0.8" />
                )}
              </g>
            ))}
          </svg>

          {/* Floating Hub Pill */}
          <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-[#0A1328]/90 border border-[#2D4068] backdrop-blur-md text-xs shadow-lg">
            <p className="font-bold text-slate-100 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FBBF24]" />
              {primaryHubAp?.city ?? primaryHubIata} ({primaryHubIata})
            </p>
            <p className="text-[10px] text-slate-400">
              {isId ? `${arcs.length} segmen aktif` : `${arcs.length} active segments`}
            </p>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
