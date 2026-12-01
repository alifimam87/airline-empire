'use client';
// src/components/screens/MapScreen.tsx
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Map, Plane, Building2, Layers } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useUIStore, type MapStyle } from '../../store/uiStore';
import { cn } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

const WorldMap = dynamic(() => import('../map/WorldMap'), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-[#0a0f1e]">
      <div className="text-center text-slate-600">
        <Map className="w-12 h-12 mx-auto mb-3 animate-pulse opacity-50" />
        <p className="text-sm">Loading interactive world map...</p>
      </div>
    </div>
  ),
});

const MAP_STYLES: { id: MapStyle; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'osm', label: 'OpenStreetMap' },
  { id: 'light', label: 'Light' },
  { id: 'satellite', label: 'Satellite' },
];

export function MapScreen() {
  const { t } = useTranslation();
  const [showPlayerRoutes, setShowPlayerRoutes] = useState(true);
  const [showCompetitorRoutes, setShowCompetitorRoutes] = useState(false);
  const [showAllAirports, setShowAllAirports] = useState(true);

  const routes = useGameStore((s) => s.routes);
  const hubs = useGameStore((s) => s.hubs);
  const mapStyle = useUIStore((s) => s.mapStyle);
  const setMapStyle = useUIStore((s) => s.setMapStyle);

  return (
    <div className="flex flex-col h-full relative">
      {/* Top overlay controls */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap gap-2 pointer-events-auto">
          <button
            onClick={() => setShowPlayerRoutes(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showPlayerRoutes ? 'bg-blue-600/90 border-blue-500 text-white' : 'bg-[#0d1529]/85 border-[#1e293b] text-slate-300 hover:text-white'
            )}
          >
            <Plane className="w-3 h-3 inline mr-1" />{t('myRoutes')} ({routes.filter(r => r.status === 'active').length})
          </button>
          <button
            onClick={() => setShowCompetitorRoutes(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showCompetitorRoutes ? 'bg-purple-600/90 border-purple-500 text-white' : 'bg-[#0d1529]/85 border-[#1e293b] text-slate-300 hover:text-white'
            )}
          >
            {t('competitorNetworks')}
          </button>
          <button
            onClick={() => setShowAllAirports(v => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-sm transition-all',
              showAllAirports ? 'bg-cyan-600/90 border-cyan-500 text-white' : 'bg-[#0d1529]/85 border-[#1e293b] text-slate-300 hover:text-white'
            )}
          >
            <Building2 className="w-3 h-3 inline mr-1" />{t('allAirportsMap')}
          </button>

          {/* Map style selector (zero API key) */}
          <div className="flex items-center gap-1 bg-[#0d1529]/90 backdrop-blur-sm border border-[#1e293b] rounded-lg p-1">
            <Layers className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
            {MAP_STYLES.map(ms => (
              <button
                key={ms.id}
                onClick={() => setMapStyle(ms.id)}
                className={cn(
                  'px-2.5 py-1 rounded text-xs font-medium transition-all',
                  mapStyle === ms.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                )}
              >
                {ms.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#0d1529]/90 backdrop-blur-sm border border-[#1e293b] rounded-lg px-3 py-1.5 text-xs text-slate-300 pointer-events-auto flex items-center gap-3">
          <span>Hubs: <b className="text-blue-400">{hubs.map(h => h.iata).join(', ')}</b></span>
          <span className="text-slate-500">|</span>
          <span className="text-slate-400">{t('clickAirportHint')}</span>
        </div>
      </div>

      {/* Map */}
      <div className="flex-1" style={{ minHeight: 'calc(100vh - 60px)' }}>
        <WorldMap
          showPlayerRoutes={showPlayerRoutes}
          showCompetitorRoutes={showCompetitorRoutes}
          showAllAirports={showAllAirports}
          mapStyle={mapStyle}
        />
      </div>
    </div>
  );
}

export default MapScreen;
