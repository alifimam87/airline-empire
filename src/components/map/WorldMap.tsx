'use client';
// src/components/map/WorldMap.tsx
import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useGameStore } from '../../store/gameStore';
import { useUIStore, type MapStyle } from '../../store/uiStore';
import { AIRPORTS, AIRPORTS_BY_IATA } from '../../data/airports';
import { GAME_CONFIG } from '../../data/gameConfig';
import { calculateDistance, formatCurrency } from '../../lib/utils';
import { sampleDayFraction } from '../../lib/simClock';
import {
  evaluateAircraftLiveState,
  generateRouteSchedule,
  getRouteLegs,
  getRouteWaypoints,
  resolveRunwaySchedules,
  type LivePlaneTelemetry,
  type ScheduledRoundTrip,
} from '../../engine/FlightSchedule';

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
  showCompetitorTraffic?: boolean;
  showAllAirports: boolean;
  showCallsigns?: boolean;
  mapStyle: MapStyle;
  focusAircraftKey?: string | null;
  followAircraftKey?: string | null;
  onSelectAircraft?: (key: string | null) => void;
  onFollowStop?: () => void;
}

export default function WorldMap({
  showPlayerRoutes,
  showCompetitorRoutes,
  showCompetitorTraffic = true,
  showAllAirports,
  showCallsigns = true,
  mapStyle,
  focusAircraftKey,
  followAircraftKey,
  onSelectAircraft,
  onFollowStop,
}: WorldMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewportTick, setViewportTick] = useState(0);

  const layersRef = useRef<{
    airports: L.LayerGroup;
    routes: L.LayerGroup;
    trails: L.LayerGroup;
    planes: L.LayerGroup;
    competitorRoutes: L.LayerGroup;
    competitorPlanes: L.LayerGroup;
  }>({
    airports: L.layerGroup(),
    routes: L.layerGroup(),
    trails: L.layerGroup(),
    planes: L.layerGroup(),
    competitorRoutes: L.layerGroup(),
    competitorPlanes: L.layerGroup(),
  });

  const routes = useGameStore((s) => s.routes);
  const fleet = useGameStore((s) => s.fleet);
  const hubs = useGameStore((s) => s.hubs);
  const competitors = useGameStore((s) => s.competitors);
  const gameDate = useGameStore((s) => s.gameDate);
  const isPaused = useGameStore((s) => s.isPaused);
  const isRunning = useGameStore((s) => s.isRunning);
  const gameSpeed = useGameStore((s) => s.gameSpeed);
  const startOpenRouteFrom = useUIStore((s) => s.startOpenRouteFrom);
  const language = useUIStore((s) => s.language);

  const simRef = useRef({ isPaused, isRunning, gameSpeed, gameDate });
  useEffect(() => {
    simRef.current = { isPaused, isRunning, gameSpeed, gameDate };
  }, [isPaused, isRunning, gameSpeed, gameDate]);

  const trackerOptsRef = useRef({ showCallsigns, followAircraftKey, onSelectAircraft, onFollowStop });
  useEffect(() => {
    trackerOptsRef.current = { showCallsigns, followAircraftKey, onSelectAircraft, onFollowStop };
  }, [showCallsigns, followAircraftKey, onSelectAircraft, onFollowStop]);

  const planeMarkersByKeyRef = useRef<Map<string, L.Marker>>(new Map());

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
    layersRef.current.trails.addTo(map);
    layersRef.current.airports.addTo(map);
    layersRef.current.competitorPlanes.addTo(map);
    layersRef.current.planes.addTo(map);

    map.on('dragstart', () => {
      trackerOptsRef.current.onFollowStop?.();
    });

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
    const operatedSet = new Set<string>([
      ...routes.map(r => r.originIata),
      ...routes.map(r => r.destIata),
      ...routes.flatMap(r => r.waypoints ?? []),
      ...fleet.flatMap(a => a.rotation?.waypoints ?? []),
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

  // Player routes + real-time schedule-synced oriented airplane icons with flight trails, callsign badges & telemetry
  useEffect(() => {
    const routeLayer = layersRef.current.routes;
    const trailLayer = layersRef.current.trails;
    const planeLayer = layersRef.current.planes;
    routeLayer.clearLayers();
    trailLayer.clearLayers();
    planeLayer.clearLayers();
    planeMarkersByKeyRef.current.clear();

    if (!showPlayerRoutes) return;

    const fleetMap = new Map(fleet.map(a => [a.id, a]));
    const initialDow = new Date(simRef.current.gameDate).getDay();
    const isId = language === 'id';

    const popupBg = isLightMap ? '#ffffff' : '#0d1529';
    const popupBorder = isLightMap ? '#cbd5e1' : '#1e293b';
    const titleColor = isLightMap ? '#0f172a' : '#e2e8f0';
    const subColor = isLightMap ? '#475569' : '#94a3b8';

    interface AnimatedPlane {
      key: string;
      points: [number, number][];
      legPoints: Map<string, [number, number][]>;
      marker: L.Marker;
      trailLine: L.Polyline;
      trailColor?: string;
      rotEl: HTMLElement | null;
      svgPathEl: SVGPathElement | null;
      labelEl: HTMLElement | null;
      tripsByDow: Map<number, ScheduledRoundTrip[]>;
      fallbackTrip?: ScheduledRoundTrip;
      routeProfit: number;
      routeRevenue: number;
      routeExpenses: number;
      routeLoadFactor: number;
      originIata: string;
      destIata: string;
      categoryLabel: string;
      buildPopup: (tel: LivePlaneTelemetry) => string;
      lastTel?: LivePlaneTelemetry;
    }

    const activePlanes: AnimatedPlane[] = [];
    const planeByAcId = new Map<string, AnimatedPlane>();
    // Precompute real-time schedules for all 7 days of the week (0..6) so midnight rollover never destroys markers or drops overnight flights
    const runwaySchedulesByDow = new Map<number, ReturnType<typeof resolveRunwaySchedules>>();
    for (let d = 0; d < 7; d++) {
      runwaySchedulesByDow.set(d, resolveRunwaySchedules(routes, fleet, AIRPORTS_BY_IATA, d, false));
    }

    routes.forEach((route) => {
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
      const wpList = getRouteWaypoints(route);
      const routeLegs = getRouteLegs(route);
      const legPoints = new Map<string, [number, number][]>();
      const combinedArc: [number, number][] = [];
      const itineraryLabel = wpList.join(' → ');
      const isMultiOrOneWay = wpList.length >= 4 || !!route.isOneWay || (wpList.length === 3 && wpList[0] !== wpList[2]);

      const bindSegmentPopupAndArrow = (
        pts: [number, number][],
        fromCode: string,
        toCode: string,
        legIdx: number,
        chainLabel: string,
        lineColor: string,
        lineWeight: number
      ) => {
        const segLine = L.polyline(pts, {
          color: lineColor,
          weight: lineWeight,
          opacity: route.status === 'active' ? 0.62 : 0.35,
          dashArray: route.status === 'active' ? '4, 5' : '6, 6',
        });
        segLine.bindTooltip(
          `${route.flightNumber} · ${fromCode} → ${toCode} (Leg #${legIdx + 1})`,
          { sticky: true }
        );
        segLine.bindPopup(
          `<div style="background:${popupBg};border:1px solid ${popupBorder};border-radius:10px;padding:12px;font-family:sans-serif;min-width:205px;">
            <div style="font-size:14px;font-weight:bold;color:${titleColor};">${route.flightNumber}: ${fromCode} → ${toCode}</div>
            <div style="font-size:10px;color:#38bdf8;margin-top:2px;font-family:monospace;">${chainLabel}</div>
            <div style="font-size:11px;color:${subColor};margin-top:4px;">Load Factor: <b style="color:#2563eb;">${Math.round(route.loadFactor * 100)}%</b></div>
            <div style="font-size:11px;color:${subColor};">Frequency: ${route.frequencyPerWeek}x / week</div>
            <div style="font-size:11px;color:${subColor};">Est. Profit: <b style="color:${route.monthlyProfit >= 0 ? '#10b981' : '#ef4444'};">${formatCurrency(route.monthlyProfit, 'USD', true)}/mo</b></div>
          </div>`,
          { className: 'dark-popup', maxWidth: 260 }
        );
        routeLayer.addLayer(segLine);

        if (isMultiOrOneWay || chainLabel.split(' → ').length >= 4) {
          const midIdx = Math.floor(pts.length / 2);
          const pA = pts[Math.max(0, midIdx - 1)];
          const pB = pts[Math.min(pts.length - 1, midIdx + 1)] ?? pA;
          const midLatRad = ((pA[0] + pB[0]) * 0.5 * Math.PI) / 180;
          const segAngle = (Math.atan2((pB[1] - pA[1]) * Math.cos(midLatRad), pB[0] - pA[0]) * 180) / Math.PI;
          const arrowMarker = L.marker(pts[midIdx], {
            interactive: false,
            icon: L.divIcon({
              className: 'route-leg-arrow',
              iconSize: [14, 14],
              iconAnchor: [7, 7],
              html: `<div style="width:14px;height:14px;display:flex;align-items:center;justify-content:center;transform:rotate(${segAngle.toFixed(1)}deg);">
                <svg width="11" height="11" viewBox="0 0 12 12"><path fill="${lineColor}" d="M6 1L11 10L6 7.5L1 10Z"/></svg>
              </div>`,
            }),
          });
          routeLayer.addLayer(arrowMarker);
        }
      };

      for (const leg of routeLegs) {
        const a = AIRPORTS_BY_IATA[leg.fromIata];
        const b = AIRPORTS_BY_IATA[leg.toIata];
        if (!a || !b) continue;
        const pts = greatCirclePoints([a.lat, a.lng], [b.lat, b.lng], arcSegments);
        legPoints.set(`${leg.fromIata}-${leg.toIata}`, pts);
        if (combinedArc.length === 0) combinedArc.push(...pts);
        else combinedArc.push(...pts.slice(1));
        bindSegmentPopupAndArrow(pts, leg.fromIata, leg.toIata, leg.legIndex, itineraryLabel, color, weight * 0.85);
      }
      const points = combinedArc.length >= 2
        ? combinedArc
        : greatCirclePoints([origin.lat, origin.lng], [dest.lat, dest.lng], arcSegments);

      if (route.status !== 'active') return;

      const acIds = route.assignedAircraftIds?.length
        ? route.assignedAircraftIds
        : route.assignedAircraftId ? [route.assignedAircraftId] : [];
      const activeFleet = acIds
        .map(id => fleetMap.get(id))
        .filter((a): a is NonNullable<typeof a> => !!a && a.status !== 'maintenance' && a.status !== 'grounded');

      if (activeFleet.length === 0) return;

      const tripsByDowAndAc = new Map<number, Map<string, ScheduledRoundTrip[]>>();
      for (let d = 0; d < 7; d++) {
        const schedule = runwaySchedulesByDow.get(d)?.get(route.id) ?? generateRouteSchedule(route, activeFleet, d, false);
        const byAc = new Map<string, ScheduledRoundTrip[]>();
        for (const trip of schedule.roundTrips) {
          const acKey = trip.aircraftId ?? `${route.id}-default`;
          const arr = byAc.get(acKey) ?? [];
          arr.push(trip);
          byAc.set(acKey, arr);
        }
        tripsByDowAndAc.set(d, byAc);
      }
      const previewSchedule = generateRouteSchedule(route, activeFleet, initialDow, true);

      activeFleet.forEach((ac) => {
        const tripsByDow = new Map<number, ScheduledRoundTrip[]>();
        let firstAvailableTrip: ScheduledRoundTrip | undefined;
        for (let d = 0; d < 7; d++) {
          const dayTrips = tripsByDowAndAc.get(d)?.get(ac.id) ?? [];
          tripsByDow.set(d, dayTrips);
          if (!firstAvailableTrip && dayTrips.length > 0) {
            firstAvailableTrip = dayTrips[0];
          }
        }
        const fallbackTrip =
          firstAvailableTrip ??
          previewSchedule.roundTrips.find((t) => (t.aircraftId ?? `${route.id}-default`) === ac.id);
        if (!fallbackTrip) return;

        // Also compute & draw individual directional segment arcs for aircraft-specific multi-leg rotations
        const acLegPoints = new Map(legPoints);
        if (ac.rotation?.waypoints && ac.rotation.waypoints.length >= 2) {
          const rotChainLabel = ac.rotation.waypoints.join(' → ');
          for (let idx = 0; idx < ac.rotation.waypoints.length - 1; idx++) {
            const fromCode = ac.rotation.waypoints[idx];
            const toCode = ac.rotation.waypoints[idx + 1];
            const a = AIRPORTS_BY_IATA[fromCode];
            const b = AIRPORTS_BY_IATA[toCode];
            if (!a || !b) continue;
            const segKey = `${fromCode}-${toCode}`;
            let pts = acLegPoints.get(segKey);
            if (!pts) {
              pts = greatCirclePoints([a.lat, a.lng], [b.lat, b.lng], arcSegments);
              acLegPoints.set(segKey, pts);
            }
            if (ac.rotation.waypoints.length > wpList.length) {
              bindSegmentPopupAndArrow(pts, fromCode, toCode, idx, rotChainLabel, '#06b6d4', 2.2);
            }
          }
        }

        const key = `${route.id}:${ac.id}`;
        const existingPlane = planeByAcId.get(ac.id);
        if (existingPlane) {
          // Merge multi-route trips & legPoints into the single physical aircraft marker
          acLegPoints.forEach((pts, segKey) => {
            if (!existingPlane.legPoints.has(segKey)) {
              existingPlane.legPoints.set(segKey, pts);
            }
          });
          for (let d = 0; d < 7; d++) {
            const merged = [...(existingPlane.tripsByDow.get(d) ?? []), ...(tripsByDow.get(d) ?? [])];
            merged.sort((a, b) => a.outbound.departHour - b.outbound.departHour);
            existingPlane.tripsByDow.set(d, merged);
          }
          planeMarkersByKeyRef.current.set(key, existingPlane.marker);
          return;
        }

        const labelBg = isLightMap ? 'rgba(255,255,255,0.92)' : 'rgba(13,21,41,0.9)';
        const labelBorder = isLightMap ? '#94a3b8' : '#334155';
        const labelText = isLightMap ? '#0f172a' : '#e2e8f0';
        const icon = L.divIcon({
          className: 'airline-plane-icon',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
            <div class="plane-rotator" style="width:24px;height:24px;display:flex;align-items:center;justify-content:center;transform:rotate(0deg);transition:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.45));">
              <svg width="20" height="20" viewBox="0 0 24 24" stroke="#ffffff" stroke-width="1.35" stroke-linejoin="round">
                <path class="plane-body" fill="${isLightMap ? '#0284c7' : '#38bdf8'}" d="M12 2L14.5 9.5L22 12L14.5 14L14.5 19.5L17.5 21.5L12 20L6.5 21.5L9.5 19.5L9.5 14L2 12L9.5 9.5Z"/>
              </svg>
            </div>
            <span class="plane-label" style="position:absolute;top:24px;left:50%;transform:translateX(-50%);white-space:nowrap;font-family:monospace;font-size:9px;font-weight:700;padding:1px 4px;border-radius:4px;background:${labelBg};border:1px solid ${labelBorder};color:${labelText};pointer-events:none;box-shadow:0 2px 4px rgba(0,0,0,0.25);"></span>
          </div>`,
        });

        const buildPopup = (tel: LivePlaneTelemetry) => {
          const pct = Math.round(tel.legProgress * 100);
          const statusColor = tel.isAirborne ? '#10b981' : '#f59e0b';
          const statusLabel = tel.phase === 'outbound'
            ? (isId ? `Terbang Pergi · ${pct}%` : `In Flight (Outbound) · ${pct}%`)
            : tel.phase === 'return'
              ? (isId ? `Terbang Pulang (PP) · ${pct}%` : `In Flight (Return) · ${pct}%`)
              : tel.phase === 'turnaround_dest'
                ? (isId ? `Turnaround di ${route.destIata}` : `Turnaround @ ${route.destIata}`)
                : (isId ? `Siap di ${route.originIata}` : `Scheduled @ ${route.originIata}`);
          const profitColor = route.monthlyProfit >= 0 ? '#10b981' : '#ef4444';
          const estPax = ac.category === 'cargo'
            ? `${ac.cargoCapacity}t Cargo`
            : `~${Math.round(ac.totalSeats * route.loadFactor)}/${ac.totalSeats} pax`;

          return `<div style="background:${popupBg};border:1px solid ${popupBorder};border-radius:12px;padding:12px 14px;min-width:240px;font-family:sans-serif;box-shadow:0 12px 28px rgba(0,0,0,0.35);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span style="font-family:monospace;font-size:14px;font-weight:700;color:#38bdf8;">${ac.registration}</span>
              <span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:${tel.isAirborne ? 'rgba(16,185,129,0.18)' : 'rgba(245,158,11,0.18)'};color:${statusColor};">
                ${statusLabel}
              </span>
            </div>
            <div style="font-size:12px;font-weight:600;color:${titleColor};margin-top:3px;">${ac.modelName}</div>
            <div style="font-size:10px;color:${subColor};text-transform:uppercase;">${ac.category} · ${estPax} · Cond ${Math.round(ac.condition * 100)}%</div>
            <div style="margin-top:8px;padding-top:8px;border-top:1px solid ${popupBorder};font-size:11px;display:flex;justify-content:space-between;color:${titleColor};gap:6px;">
              <span><b>${tel.activeFlightNumber}</b> · ${tel.fromIata} → ${tel.toIata}${tel.activeRunway ? ` <span style="color:#94a3b8;font-size:10px;">(RWY ${tel.activeRunway}${tel.atcDelayMinutes ? ` · +${tel.atcDelayMinutes}m` : ''})</span>` : ''}</span>
              <span style="font-family:monospace;color:#38bdf8;white-space:nowrap;">${tel.departFormatted}–${tel.arriveFormatted}</span>
            </div>
            <div style="margin-top:6px;display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11px;">
              <div>
                <div style="font-size:10px;color:${subColor};">${isId ? 'Profit Rute/Bln' : 'Route Profit/mo'}</div>
                <div style="font-family:monospace;font-weight:700;color:${profitColor};">${route.monthlyProfit >= 0 ? '+' : ''}${formatCurrency(route.monthlyProfit, 'USD', true)}</div>
              </div>
              <div>
                <div style="font-size:10px;color:${subColor};">${isId ? 'Load Factor' : 'Load Factor'}</div>
                <div style="font-family:monospace;font-weight:700;color:${titleColor};">${Math.round(route.loadFactor * 100)}%</div>
              </div>
              <div>
                <div style="font-size:10px;color:${subColor};">${isId ? 'Rev Rute/Bln' : 'Route Rev/mo'}</div>
                <div style="font-family:monospace;font-weight:600;color:#3b82f6;">${formatCurrency(route.monthlyRevenue, 'USD', true)}</div>
              </div>
              <div>
                <div style="font-size:10px;color:${subColor};">${isId ? 'Total Rev Pesawat' : 'Aircraft Rev'}</div>
                <div style="font-family:monospace;font-weight:600;color:${titleColor};">${formatCurrency(ac.totalRevenueGenerated, 'USD', true)}</div>
              </div>
            </div>
          </div>`;
        };

        const initFrac = sampleDayFraction(simRef.current.isPaused, simRef.current.isRunning, simRef.current.gameSpeed, GAME_CONFIG.realSecondsPerGameDay);
        const initPrevDow = (initialDow + 6) % 7;
        const initTel = evaluateAircraftLiveState(
          tripsByDow.get(initialDow) ?? [],
          initFrac * 24,
          tripsByDow.get(initPrevDow) ?? [],
          fallbackTrip
        )!;
        const planeMarker = L.marker(points[0], { icon, interactive: true, zIndexOffset: 500 });
        const trailLine = L.polyline([], {
          color: isLightMap ? '#0284c7' : '#38bdf8',
          weight: 3.2,
          opacity: 0.92,
          interactive: false,
        }).addTo(trailLayer);

        planeMarker.bindTooltip(
          `${ac.registration} · ${ac.modelName} | ${route.originIata}↔${route.destIata} | ${route.monthlyProfit >= 0 ? '+' : ''}${formatCurrency(route.monthlyProfit, 'USD', true)}/mo`,
          { direction: 'top', offset: [0, -14] }
        );
        planeMarker.bindPopup(buildPopup(initTel), { className: 'dark-popup', maxWidth: 280 });
        planeLayer.addLayer(planeMarker);
        planeMarkersByKeyRef.current.set(key, planeMarker);

        const el = planeMarker.getElement();
        const rotEl = (el?.querySelector('.plane-rotator') as HTMLElement | null) ?? null;
        const svgPathEl = (el?.querySelector('.plane-body') as SVGPathElement | null) ?? null;
        const labelEl = (el?.querySelector('.plane-label') as HTMLElement | null) ?? null;

        const planeEntry: AnimatedPlane = {
          key,
          points,
          legPoints: acLegPoints,
          marker: planeMarker,
          trailLine,
          rotEl,
          svgPathEl,
          labelEl,
          tripsByDow,
          fallbackTrip,
          routeProfit: route.monthlyProfit,
          routeRevenue: route.monthlyRevenue,
          routeExpenses: route.monthlyExpenses,
          routeLoadFactor: route.loadFactor,
          originIata: route.originIata,
          destIata: route.destIata,
          categoryLabel: ac.category,
          buildPopup,
          lastTel: initTel,
        };

        planeMarker.on('click', () => {
          trackerOptsRef.current.onSelectAircraft?.(key);
        });

        planeMarker.on('popupopen', () => {
          if (planeEntry.lastTel) {
            planeMarker.setPopupContent(planeEntry.buildPopup(planeEntry.lastTel));
          }
        });

        activePlanes.push(planeEntry);
        planeByAcId.set(ac.id, planeEntry);
      });
    });

    if (activePlanes.length === 0) return;

    let frameId = 0;
    let lastPopupSyncMs = 0;
    let lastFollowPanMs = 0;

    const animate = (now: number) => {
      const { isPaused: paused, isRunning: running, gameSpeed: speed, gameDate: activeGameDate } = simRef.current;
      const { showCallsigns: displayLabels, followAircraftKey: followKey } = trackerOptsRef.current;
      const dayFrac = sampleDayFraction(paused, running, speed, GAME_CONFIG.realSecondsPerGameDay);
      const currentHour = dayFrac * 24;
      const activeDow = new Date(activeGameDate).getDay();
      const prevDow = (activeDow + 6) % 7;
      const shouldSyncPopups = now - lastPopupSyncMs > 450;
      if (shouldSyncPopups) lastPopupSyncMs = now;

      for (const p of activePlanes) {
        const tel = evaluateAircraftLiveState(
          p.tripsByDow.get(activeDow) ?? [],
          currentHour,
          p.tripsByDow.get(prevDow) ?? [],
          p.fallbackTrip
        );
        if (!tel) continue;
        p.lastTel = tel;

        const segPts = p.legPoints.get(`${tel.fromIata}-${tel.toIata}`) ?? p.points;
        const totalPts = segPts.length - 1;
        const t = tel.isAirborne ? tel.legProgress : 0;
        const isReturn = tel.phase === 'return';

        const exactIdx = t * totalPts;
        const i0 = Math.min(totalPts - 1, Math.floor(exactIdx));
        const frac = exactIdx - i0;
        const p0 = segPts[i0];
        const p1 = segPts[i0 + 1] ?? p0;

        const lat = p0[0] + (p1[0] - p0[0]) * frac;
        const lng = p0[1] + (p1[1] - p0[1]) * frac;
        p.marker.setLatLng([lat, lng]);

        if (tel.isAirborne && segPts.length >= 2) {
          const travelled = segPts.slice(0, i0 + 1);
          travelled.push([lat, lng]);
          p.trailLine.setLatLngs(travelled);
          const nextTrailCol = isReturn ? (isLightMap ? '#0891b2' : '#22d3ee') : (isLightMap ? '#0284c7' : '#38bdf8');
          if (p.trailColor !== nextTrailCol) {
            p.trailColor = nextTrailCol;
            p.trailLine.setStyle({ color: nextTrailCol, opacity: 0.9 });
          }
        } else {
          p.trailLine.setLatLngs([]);
        }

        const midLatRad = ((p0[0] + p1[0]) * 0.5 * Math.PI) / 180;
        const dx = (p1[1] - p0[1]) * Math.cos(midLatRad);
        const dy = p1[0] - p0[0];
        const angleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;

        if (!p.rotEl || !p.svgPathEl || !p.labelEl) {
          const el = p.marker.getElement();
          p.rotEl = (el?.querySelector('.plane-rotator') as HTMLElement | null) ?? null;
          p.svgPathEl = (el?.querySelector('.plane-body') as SVGPathElement | null) ?? null;
          p.labelEl = (el?.querySelector('.plane-label') as HTMLElement | null) ?? null;
        }
        if (p.rotEl) {
          p.rotEl.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
          p.rotEl.style.opacity = tel.isAirborne ? '1' : '0.68';
        }
        if (p.labelEl) {
          p.labelEl.style.display = displayLabels ? 'inline-block' : 'none';
          if (displayLabels) {
            const labelTxt = `${tel.activeFlightNumber} ${tel.isAirborne ? '✈' : '⏸'}`;
            if (p.labelEl.textContent !== labelTxt) {
              p.labelEl.textContent = labelTxt;
            }
          }
        }
        if (p.svgPathEl) {
          const fillCol = !tel.isAirborne
            ? '#f59e0b'
            : isReturn
              ? (isLightMap ? '#0891b2' : '#22d3ee')
              : (isLightMap ? '#0284c7' : '#38bdf8');
          p.svgPathEl.setAttribute('fill', fillCol);
        }

        if (followKey === p.key && mapRef.current && now - lastFollowPanMs > 550) {
          lastFollowPanMs = now;
          mapRef.current.panTo([lat, lng], { animate: true, duration: 0.45 });
        }

        if (shouldSyncPopups && p.marker.isPopupOpen()) {
          p.marker.setPopupContent(p.buildPopup(tel));
        }
      }
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frameId);
  }, [showPlayerRoutes, routes, fleet, isLightMap, language]);

  // Focus selected aircraft from Live Radar
  useEffect(() => {
    if (!focusAircraftKey || !mapRef.current) return;
    const marker = planeMarkersByKeyRef.current.get(focusAircraftKey);
    if (!marker) return;
    const pos = marker.getLatLng();
    mapRef.current.flyTo(pos, Math.max(mapRef.current.getZoom(), 5), { duration: 0.7 });
    marker.openPopup();
  }, [focusAircraftKey]);

  // Competitor routes + optional live AI traffic planes
  useEffect(() => {
    const routeLayer = layersRef.current.competitorRoutes;
    const compPlaneLayer = layersRef.current.competitorPlanes;
    routeLayer.clearLayers();
    compPlaneLayer.clearLayers();
    if (!showCompetitorRoutes && !showCompetitorTraffic) return;

    interface CompFlight {
      points: [number, number][];
      marker: L.Marker;
      rotEl: HTMLElement | null;
      departHour: number;
      flightHours: number;
      turnaroundHours: number;
    }

    const compFlights: CompFlight[] = [];
    const activeComps = competitors.filter(c => c.isActive);

    activeComps.forEach((comp) => {
      comp.routes.forEach((routeCode, idx) => {
        const [origCode, destCode] = routeCode.split('-');
        const origin = AIRPORTS_BY_IATA[origCode];
        const dest = AIRPORTS_BY_IATA[destCode];
        if (!origin || !dest) return;

        const points = greatCirclePoints([origin.lat, origin.lng], [dest.lat, dest.lng], 28);
        if (showCompetitorRoutes) {
          L.polyline(points, {
            color: comp.color,
            weight: 1.4,
            opacity: isLightMap ? 0.55 : 0.35,
            dashArray: '4, 8',
          }).addTo(routeLayer);
        }

        // Scheduled live competitor traffic based on real route distance, departure time, turnaround, and overnight parking
        if (showCompetitorTraffic && idx < 6) {
          let hash = 0;
          for (let i = 0; i < routeCode.length; i++) {
            hash = (hash * 31 + routeCode.charCodeAt(i)) % 997;
          }
          const distKm = calculateDistance(origin.lat, origin.lng, dest.lat, dest.lng);
          const flightHours = Math.max(0.75, Math.min(10.5, distKm / 820 + 0.4));
          const departHour = 5 + ((hash * 7 + idx * 3) % 14); // 05:00 .. 18:00
          const turnaroundHours = 0.75; // 45 min turnaround at destination

          const formatH = (hr: number) => {
            const norm = ((hr % 24) + 24) % 24;
            const hh = Math.floor(norm);
            const mm = Math.floor((norm - hh) * 60);
            return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
          };

          const icon = L.divIcon({
            className: 'comp-plane-icon',
            iconSize: [16, 16],
            iconAnchor: [8, 8],
            html: `<div class="comp-rot" style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;opacity:0.85;">
              <svg width="13" height="13" viewBox="0 0 24 24" stroke="#ffffff" stroke-width="1.2">
                <path fill="${comp.color}" d="M12 2L14.5 9.5L22 12L14.5 14L14.5 19.5L17.5 21.5L12 20L6.5 21.5L9.5 19.5L9.5 14L2 12L9.5 9.5Z"/>
              </svg>
            </div>`,
          });
          const marker = L.marker(points[0], { icon, interactive: true, zIndexOffset: 200 });
          const flightNo = `${comp.iataCode}${100 + ((hash % 850) + idx)}`;
          const retDep = departHour + flightHours + turnaroundHours;
          marker.bindTooltip(
            `${comp.name} · ${flightNo} (${origCode}↔${destCode}) · ${formatH(departHour)} & ${formatH(retDep)}`,
            { direction: 'top', offset: [0, -8] }
          );
          compPlaneLayer.addLayer(marker);
          compFlights.push({
            points,
            marker,
            rotEl: null,
            departHour,
            flightHours,
            turnaroundHours,
          });
        }
      });
    });

    if (compFlights.length === 0) return;

    const evalScheduleWindow = (h: number, start: number, dur: number): number | null => {
      for (const cand of [h, h + 24]) {
        if (cand >= start && cand < start + dur) {
          return (cand - start) / dur;
        }
      }
      return null;
    };

    let frameId = 0;
    const animateComp = () => {
      const { isPaused: paused, isRunning: running, gameSpeed: speed } = simRef.current;
      const dayFrac = sampleDayFraction(paused, running, speed, GAME_CONFIG.realSecondsPerGameDay);
      const currentHour = dayFrac * 24;

      for (const cf of compFlights) {
        const outStart = cf.departHour;
        const turnStart = outStart + cf.flightHours;
        const retStart = turnStart + cf.turnaroundHours;

        const outP = evalScheduleWindow(currentHour, outStart, cf.flightHours);
        const turnP = outP === null ? evalScheduleWindow(currentHour, turnStart, cf.turnaroundHours) : null;
        const retP = outP === null && turnP === null ? evalScheduleWindow(currentHour, retStart, cf.flightHours) : null;

        let isAirborne = false;
        let goingReturn = false;
        let progress = 0;

        if (outP !== null) {
          isAirborne = true;
          goingReturn = false;
          progress = outP;
        } else if (turnP !== null) {
          isAirborne = false;
          goingReturn = false;
          progress = 1; // Parked at destination during turnaround
        } else if (retP !== null) {
          isAirborne = true;
          goingReturn = true;
          progress = retP;
        } else {
          isAirborne = false;
          goingReturn = false;
          progress = 0; // Parked at origin awaiting next departure
        }

        const totalPts = cf.points.length - 1;
        const exactIdx = (goingReturn ? 1 - progress : progress) * totalPts;
        const i0 = Math.max(0, Math.min(totalPts - 1, Math.floor(exactIdx)));
        const frac = exactIdx - i0;
        const p0 = cf.points[i0];
        const p1 = cf.points[i0 + 1] ?? p0;

        const lat = p0[0] + (p1[0] - p0[0]) * frac;
        const lng = p0[1] + (p1[1] - p0[1]) * frac;
        cf.marker.setLatLng([lat, lng]);

        const fromP = goingReturn ? p1 : p0;
        const toP = goingReturn ? p0 : p1;
        const midLatRad = ((fromP[0] + toP[0]) * 0.5 * Math.PI) / 180;
        const angleDeg = (Math.atan2((toP[1] - fromP[1]) * Math.cos(midLatRad), toP[0] - fromP[0]) * 180) / Math.PI;
        if (!cf.rotEl) {
          cf.rotEl = (cf.marker.getElement()?.querySelector('.comp-rot') as HTMLElement | null) ?? null;
        }
        if (cf.rotEl) {
          cf.rotEl.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
          cf.rotEl.style.opacity = isAirborne ? '0.92' : '0.42';
        }
      }
      frameId = requestAnimationFrame(animateComp);
    };
    frameId = requestAnimationFrame(animateComp);
    return () => cancelAnimationFrame(frameId);
  }, [showCompetitorRoutes, showCompetitorTraffic, competitors, isLightMap]);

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
