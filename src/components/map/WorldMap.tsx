'use client';
// src/components/map/WorldMap.tsx
import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useGameStore } from '../../store/gameStore';
import { useUIStore, type MapStyle } from '../../store/uiStore';
import { AIRPORTS, AIRPORTS_BY_IATA } from '../../data/airports';
import { formatCurrency } from '../../lib/utils';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const TILE_PROVIDERS: Record<MapStyle, { url: string; attribution: string; subdomains?: string }> = {
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    subdomains: 'abcd',
  },
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  light: {
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    subdomains: 'abcd',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
  },
};

interface WorldMapProps {
  showPlayerRoutes: boolean;
  showCompetitorRoutes: boolean;
  showAllAirports: boolean;
  mapStyle: MapStyle;
}

export default function WorldMap({
  showPlayerRoutes,
  showCompetitorRoutes,
  showAllAirports,
  mapStyle,
}: WorldMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewportTick, setViewportTick] = useState(0);

  const layersRef = useRef<{
    airports: L.LayerGroup;
    routes: L.LayerGroup;
    planes: L.LayerGroup;
    competitorRoutes: L.LayerGroup;
  }>({
    airports: L.layerGroup(),
    routes: L.layerGroup(),
    planes: L.layerGroup(),
    competitorRoutes: L.layerGroup(),
  });

  const routes = useGameStore((s) => s.routes);
  const fleet = useGameStore((s) => s.fleet);
  const hubs = useGameStore((s) => s.hubs);
  const competitors = useGameStore((s) => s.competitors);
  const startOpenRouteFrom = useUIStore((s) => s.startOpenRouteFrom);

  const isLightMap = mapStyle === 'osm' || mapStyle === 'light';

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [15, 25],
      zoom: 3,
      minZoom: 2,
      maxZoom: 14,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    layersRef.current.competitorRoutes.addTo(map);
    layersRef.current.routes.addTo(map);
    layersRef.current.airports.addTo(map);
    layersRef.current.planes.addTo(map);

    map.on('zoomend moveend', () => {
      setViewportTick(t => t + 1);
    });

    mapRef.current = map;
    setTimeout(() => {
      map.invalidateSize();
      setViewportTick(t => t + 1);
    }, 150);

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Swap tile layer when mapStyle changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const cfg = TILE_PROVIDERS[mapStyle] ?? TILE_PROVIDERS.dark;
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}),
      maxZoom: 19,
    });
    layer.addTo(map);
    layer.bringToBack();
    tileLayerRef.current = layer;
  }, [mapStyle]);

  useEffect(() => {
    (window as any).__airlineEmpireOpenRoute = (iata: string) => {
      startOpenRouteFrom(iata);
    };
    return () => {
      delete (window as any).__airlineEmpireOpenRoute;
    };
  }, [startOpenRouteFrom]);

  // Zoom & viewport-aware Canvas airport markers across all 6,030 airports
  useEffect(() => {
    const map = mapRef.current;
    const layer = layersRef.current.airports;
    layer.clearLayers();
    if (!map) return;

    const zoom = map.getZoom();
    const bounds = map.getBounds().pad(0.15);
    const hubSet = new Set(hubs.map(h => h.iata));
    const operatedSet = new Set([
      ...routes.map(r => r.originIata),
      ...routes.map(r => r.destIata),
    ]);

    for (const airport of AIRPORTS) {
      const isHub = hubSet.has(airport.iata);
      const isOperated = operatedSet.has(airport.iata);

      if (!isHub && !isOperated) {
        if (!showAllAirports) continue;
        if (zoom <= 2 && airport.size !== 'mega') continue;
        if (zoom === 3 && airport.size !== 'mega' && airport.size !== 'large') continue;
        if (zoom === 4 && airport.size === 'small') continue;
        if (zoom >= 4 && !bounds.contains([airport.lat, airport.lng])) continue;
      }

      const color = isHub
        ? '#2563eb'
        : isOperated
          ? '#0891b2'
          : isLightMap
            ? (airport.size === 'mega' ? '#334155' : airport.size === 'large' ? '#475569' : '#64748b')
            : (airport.size === 'mega' ? '#94a3b8' : airport.size === 'large' ? '#64748b' : '#475569');
      const radius = isHub ? 7.5 : isOperated ? 5.5 : airport.size === 'mega' ? 4 : airport.size === 'large' ? 3 : 2.2;

      const marker = L.circleMarker([airport.lat, airport.lng], {
        radius,
        color,
        fillColor: color,
        fillOpacity: isHub || isOperated ? 0.95 : 0.7,
        weight: isHub ? 2.5 : 1,
      });

      const popupBg = isLightMap ? '#ffffff' : '#0d1529';
      const popupBorder = isLightMap ? '#cbd5e1' : '#1e293b';
      const titleColor = isLightMap ? '#0f172a' : '#e2e8f0';
      const subColor = isLightMap ? '#475569' : '#94a3b8';

      marker.bindPopup(
        `<div style="background:${popupBg};border:1px solid ${popupBorder};border-radius:10px;padding:12px;min-width:210px;font-family:sans-serif;box-shadow:0 10px 25px rgba(0,0,0,0.2);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:17px;font-weight:bold;color:#2563eb;font-family:monospace;">${airport.iata} <span style="font-size:11px;color:#64748b;">(${airport.icao})</span></span>
            <span style="font-size:11px;color:#64748b;text-transform:uppercase;">${airport.size}</span>
          </div>
          <div style="font-size:13px;color:${titleColor};font-weight:600;margin-top:2px;">${airport.name}</div>
          <div style="font-size:11px;color:${subColor};margin-top:3px;">${airport.city}, ${airport.country}</div>
          ${isHub ? '<div style="color:#0891b2;font-size:11px;margin-top:6px;font-weight:bold;">★ YOUR HUB</div>' : ''}
          <div style="font-size:11px;color:#64748b;margin-top:4px;">Landing fee: $${airport.fees.landing.toLocaleString()}</div>
          <button onclick="window.__airlineEmpireOpenRoute && window.__airlineEmpireOpenRoute('${airport.iata}')"
            style="margin-top:10px;width:100%;padding:6px 10px;border-radius:6px;background:#2563eb;color:#fff;border:none;font-size:12px;font-weight:600;cursor:pointer;">
            + Open Route from ${airport.iata}
          </button>
        </div>`,
        { className: 'dark-popup', maxWidth: 260 }
      );

      layer.addLayer(marker);
    }
  }, [showAllAirports, routes, hubs, viewportTick, isLightMap]);

  // Player routes + animated round-trip (PP) oriented airplane icons
  useEffect(() => {
    const routeLayer = layersRef.current.routes;
    const planeLayer = layersRef.current.planes;
    routeLayer.clearLayers();
    planeLayer.clearLayers();

    if (!showPlayerRoutes) return;

    const fleetMap = new Map(fleet.map(a => [a.id, a]));
    const activePlanes: {
      points: [number, number][];
      marker: L.Marker;
      rotEl: HTMLElement | null;
      phase: number;
      durationSec: number;
    }[] = [];

    routes.forEach((route, idx) => {
      const origin = AIRPORTS_BY_IATA[route.originIata];
      const dest = AIRPORTS_BY_IATA[route.destIata];
      if (!origin || !dest) return;

      const color =
        route.status !== 'active'
          ? '#64748b'
          : route.monthlyProfit >= 0
            ? '#2563eb'
            : '#d97706';
      const weight = route.loadFactor >= 0.75 ? 3 : 2.2;
      const arcSegments = 96;
      const points = greatCirclePoints([origin.lat, origin.lng], [dest.lat, dest.lng], arcSegments);

      const line = L.polyline(points, {
        color,
        weight,
        opacity: route.status === 'active' ? 0.88 : 0.45,
        dashArray: route.status === 'active' ? undefined : '6, 6',
      });

      const popupBg = isLightMap ? '#ffffff' : '#0d1529';
      const popupBorder = isLightMap ? '#cbd5e1' : '#1e293b';
      const titleColor = isLightMap ? '#0f172a' : '#e2e8f0';
      const subColor = isLightMap ? '#475569' : '#94a3b8';

      line.bindPopup(
        `<div style="background:${popupBg};border:1px solid ${popupBorder};border-radius:10px;padding:12px;font-family:sans-serif;min-width:190px;">
          <div style="font-size:14px;font-weight:bold;color:${titleColor};">${route.flightNumber}: ${route.originIata} ↔ ${route.destIata}</div>
          <div style="font-size:11px;color:${subColor};margin-top:4px;">Load Factor: <b style="color:#2563eb;">${Math.round(route.loadFactor * 100)}%</b></div>
          <div style="font-size:11px;color:${subColor};">Frequency: ${route.frequencyPerWeek}x / week</div>
          <div style="font-size:11px;color:${subColor};">Est. Profit: <b style="color:${route.monthlyProfit >= 0 ? '#10b981' : '#ef4444'};">${formatCurrency(route.monthlyProfit, 'USD', true)}/mo</b></div>
        </div>`,
        { className: 'dark-popup', maxWidth: 230 }
      );
      routeLayer.addLayer(line);

      if (route.status === 'active') {
        const acIds = route.assignedAircraftIds?.length
          ? route.assignedAircraftIds
          : route.assignedAircraftId ? [route.assignedAircraftId] : [];
        const activeFleet = acIds
          .map(id => fleetMap.get(id))
          .filter((a): a is NonNullable<typeof a> => !!a && a.status !== 'maintenance' && a.status !== 'grounded');

        const planeCount = Math.max(1, activeFleet.length);
        // Scale flight leg speed lightly by route distance (10s - 18s per one-way leg)
        const legDurationSec = Math.min(18, Math.max(8, route.distanceKm / 700 + 7));

        for (let pIdx = 0; pIdx < planeCount; pIdx++) {
          const ac = activeFleet[pIdx];
          const label = ac ? `${ac.registration} (${ac.modelName})` : route.flightNumber;
          const icon = L.divIcon({
            className: 'airline-plane-icon',
            iconSize: [22, 22],
            iconAnchor: [11, 11],
            html: `<div class="plane-rotator" style="width:22px;height:22px;display:flex;align-items:center;justify-content:center;transform:rotate(0deg);transition:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.45));">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="${isLightMap ? '#0284c7' : '#38bdf8'}" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round">
                <path d="M12 2L14.5 9.5L22 12L14.5 14L14.5 19.5L17.5 21.5L12 20L6.5 21.5L9.5 19.5L9.5 14L2 12L9.5 9.5Z"/>
              </svg>
            </div>`,
          });

          const planeMarker = L.marker(points[0], { icon, interactive: true });
          planeMarker.bindTooltip(`${label} · ${route.originIata} ↔ ${route.destIata}`, {
            direction: 'top',
            offset: [0, -10],
          });
          planeLayer.addLayer(planeMarker);
          const rotEl = (planeMarker.getElement()?.querySelector('.plane-rotator') as HTMLElement | null) ?? null;

          activePlanes.push({
            points,
            marker: planeMarker,
            rotEl,
            phase: ((idx * 0.29) + (pIdx * (2 / planeCount))) % 2,
            durationSec: legDurationSec,
          });
        }
      }
    });

    if (activePlanes.length === 0) return;

    let frameId = 0;
    const startTime = performance.now();
    const animate = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;

      for (const p of activePlanes) {
        const totalPts = p.points.length - 1;
        // 0..1 = Outbound (Origin -> Dest), 1..2 = Return/Pulang (Dest -> Origin)
        const cycle = (elapsedSec / p.durationSec + p.phase) % 2;
        const isReturn = cycle >= 1;
        const linearT = isReturn ? 2 - cycle : cycle;
        // Subtle ease-in-out at takeoff/landing so planes glide smoothly instead of snapping
        const t = 0.5 - 0.5 * Math.cos(linearT * Math.PI);

        const exactIdx = t * totalPts;
        const i0 = Math.min(totalPts - 1, Math.floor(exactIdx));
        const frac = exactIdx - i0;
        const p0 = p.points[i0];
        const p1 = p.points[i0 + 1] ?? p0;

        const lat = p0[0] + (p1[0] - p0[0]) * frac;
        const lng = p0[1] + (p1[1] - p0[1]) * frac;
        p.marker.setLatLng([lat, lng]);

        // Compute bearing angle in screen/geographic space
        const fromPt = isReturn ? p1 : p0;
        const toPt = isReturn ? p0 : p1;
        const midLatRad = ((fromPt[0] + toPt[0]) * 0.5 * Math.PI) / 180;
        const dx = (toPt[1] - fromPt[1]) * Math.cos(midLatRad);
        const dy = toPt[0] - fromPt[0];
        const angleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;

        if (!p.rotEl) {
          p.rotEl = (p.marker.getElement()?.querySelector('.plane-rotator') as HTMLElement | null) ?? null;
        }
        if (p.rotEl) {
          p.rotEl.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
        }
      }
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frameId);
  }, [showPlayerRoutes, routes, fleet, isLightMap]);

  // Competitor routes
  useEffect(() => {
    const layer = layersRef.current.competitorRoutes;
    layer.clearLayers();
    if (!showCompetitorRoutes) return;

    competitors.filter(c => c.isActive).forEach(comp => {
      comp.routes.forEach(routeCode => {
        const [origCode, destCode] = routeCode.split('-');
        const origin = AIRPORTS_BY_IATA[origCode];
        const dest = AIRPORTS_BY_IATA[destCode];
        if (!origin || !dest) return;

        const points = greatCirclePoints([origin.lat, origin.lng], [dest.lat, dest.lng], 14);
        L.polyline(points, {
          color: comp.color,
          weight: 1.4,
          opacity: isLightMap ? 0.55 : 0.35,
          dashArray: '4, 8',
        }).addTo(layer);
      });
    });
  }, [showCompetitorRoutes, competitors, isLightMap]);

  return (
    <>
      <style>{`
        .leaflet-popup-content-wrapper { background: transparent !important; border: none !important; box-shadow: none !important; padding: 0 !important; }
        .leaflet-popup-tip { display: none !important; }
        .leaflet-popup-content { margin: 0 !important; }
        .leaflet-container { background: ${isLightMap ? '#dbeafe' : '#0a0f1e'}; }
        .leaflet-control-attribution {
          background: ${isLightMap ? 'rgba(255,255,255,0.85)' : 'rgba(10,15,30,0.8)'} !important;
          color: ${isLightMap ? '#475569' : '#64748b'} !important;
          font-size: 10px !important;
        }
        .leaflet-control-attribution a { color: #2563eb !important; }
      `}</style>
      <div ref={containerRef} style={{ width: '100%', height: '100%', minHeight: '500px' }} />
    </>
  );
}

function greatCirclePoints(
  [lat1, lon1]: [number, number],
  [lat2, lon2]: [number, number],
  numPoints: number
): [number, number][] {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;

  const φ1 = toRad(lat1); const λ1 = toRad(lon1);
  const φ2 = toRad(lat2); const λ2 = toRad(lon2);

  const d = 2 * Math.asin(Math.sqrt(
    Math.sin((φ2 - φ1) / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2
  ));

  if (d === 0) return [[lat1, lon1], [lat2, lon2]];

  return Array.from({ length: numPoints + 1 }, (_, i) => {
    const f = i / numPoints;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
    const z = A * Math.sin(φ1) + B * Math.sin(φ2);
    const φ = Math.atan2(z, Math.sqrt(x * x + y * y));
    const λ = Math.atan2(y, x);
    return [toDeg(φ), toDeg(λ)] as [number, number];
  });
}
