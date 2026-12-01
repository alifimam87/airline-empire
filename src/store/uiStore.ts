// src/store/uiStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type ActiveView =
  | 'dashboard'
  | 'fleet'
  | 'routes'
  | 'flight-schedule'
  | 'airports'
  | 'finance'
  | 'world-map'
  | 'competitors'
  | 'company';

export type TicketCurrency = 'USD' | 'IDR';
export type ThemeMode = 'dark' | 'light';
export type MapStyle = 'dark' | 'osm' | 'light' | 'satellite';
export type UILanguage = 'en' | 'id';

interface UIStore {
  currentView: ActiveView;
  selectedAircraftId: string | null;
  selectedRouteId: string | null;
  selectedAirportIata: string | null;
  selectedCompetitorId: string | null;
  preselectedOriginIata: string | null;
  ticketCurrency: TicketCurrency;
  theme: ThemeMode;
  mapStyle: MapStyle;
  language: UILanguage;
  modals: {
    purchaseAircraft: boolean;
    openRoute: boolean;
    maintenance: boolean;
    saveLoad: boolean;
  };
  sidebarCollapsed: boolean;
  notifOpen: boolean;

  setView: (view: ActiveView) => void;
  setTicketCurrency: (currency: TicketCurrency) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setMapStyle: (style: MapStyle) => void;
  setLanguage: (lang: UILanguage) => void;
  toggleLanguage: () => void;
  openModal: (modal: keyof UIStore['modals']) => void;
  closeModal: (modal: keyof UIStore['modals']) => void;
  selectAircraft: (id: string | null) => void;
  selectRoute: (id: string | null) => void;
  selectAirport: (iata: string | null) => void;
  selectCompetitor: (id: string | null) => void;
  startOpenRouteFrom: (originIata: string) => void;
  clearPreselectedOrigin: () => void;
  setNotifOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

export function applyThemeToDom(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
}

export const useUIStore = create<UIStore>()(
  persist(
    (set, get) => ({
      currentView: 'dashboard',
      selectedAircraftId: null,
      selectedRouteId: null,
      selectedAirportIata: null,
      selectedCompetitorId: null,
      preselectedOriginIata: null,
      ticketCurrency: 'USD',
      theme: 'dark',
      mapStyle: 'dark',
      language: 'id',
      modals: {
        purchaseAircraft: false,
        openRoute: false,
        maintenance: false,
        saveLoad: false,
      },
      sidebarCollapsed: false,
      notifOpen: false,

      setView: (view) => set({ currentView: view }),
      setTicketCurrency: (ticketCurrency) => set({ ticketCurrency }),
      setTheme: (theme) => {
        applyThemeToDom(theme);
        set({ theme });
      },
      toggleTheme: () => {
        const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
        applyThemeToDom(next);
        // If user switches to light mode and map was dark, switch map to OpenStreetMap Classic automatically
        const curMap = get().mapStyle;
        const nextMap: MapStyle = next === 'light' && curMap === 'dark'
          ? 'osm'
          : next === 'dark' && curMap === 'light'
            ? 'dark'
            : curMap;
        set({ theme: next, mapStyle: nextMap });
      },
      setMapStyle: (mapStyle) => set({ mapStyle }),
      setLanguage: (language) => set({ language }),
      toggleLanguage: () => set((s) => ({ language: s.language === 'id' ? 'en' : 'id' })),
      openModal: (modal) => set((s) => ({ modals: { ...s.modals, [modal]: true } })),
      closeModal: (modal) => set((s) => ({ modals: { ...s.modals, [modal]: false } })),
      selectAircraft: (id) => set({ selectedAircraftId: id }),
      selectRoute: (id) => set({ selectedRouteId: id }),
      selectAirport: (iata) => set({ selectedAirportIata: iata }),
      selectCompetitor: (id) => set({ selectedCompetitorId: id }),
      startOpenRouteFrom: (originIata) =>
        set((s) => ({
          currentView: 'routes',
          preselectedOriginIata: originIata,
          modals: { ...s.modals, openRoute: true },
        })),
      clearPreselectedOrigin: () => set({ preselectedOriginIata: null }),
      setNotifOpen: (open) => set({ notifOpen: open }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
    }),
    {
      name: 'airline-empire-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        mapStyle: state.mapStyle,
        ticketCurrency: state.ticketCurrency,
        language: state.language,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.theme) applyThemeToDom(state.theme);
      },
    }
  )
);
