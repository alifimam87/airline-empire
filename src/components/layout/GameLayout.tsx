'use client';
// src/components/layout/GameLayout.tsx
import { useState } from 'react';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import NotificationPanel from './NotificationPanel';
import SaveLoadModal from './SaveLoadModal';
import LevelUpToast from './LevelUpToast';
import RouteCoverageAlertModal from '../routes/RouteCoverageAlertModal';
import WorldScenarioModal from '../dashboard/WorldScenarioModal';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useTranslation } from '../../lib/i18n';
import { useSimulation } from '../../hooks/useSimulation';
import { DashboardScreen } from '../screens/DashboardScreen';
import { FleetScreen } from '../screens/FleetScreen';
import { RouteScreen } from '../screens/RouteScreen';
import { FlightScheduleScreen } from '../screens/FlightScheduleScreen';
import { AirportScreen } from '../screens/AirportScreen';
import { FinanceScreen } from '../screens/FinanceScreen';
import { MapScreen } from '../screens/MapScreen';
import { CompetitorScreen } from '../screens/CompetitorScreen';
import { CompanyScreen } from '../screens/CompanyScreen';
import { Button } from '../ui/Button';

export default function GameLayout() {
  // Keep simulation loop active across all screens (single ticker owner)
  useSimulation(true);
  const { t } = useTranslation();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const currentView = useUIStore((s) => s.currentView);
  const setView = useUIStore((s) => s.setView);
  const notifOpen = useUIStore((s) => s.notifOpen);
  const setNotifOpen = useUIStore((s) => s.setNotifOpen);
  const modals = useUIStore((s) => s.modals);
  const openModal = useUIStore((s) => s.openModal);
  const closeModal = useUIStore((s) => s.closeModal);

  const notifications = useGameStore((s) => s.notifications);
  const dismissNotification = useGameStore((s) => s.dismissNotification);
  const markAllNotificationsRead = useGameStore((s) => s.markAllNotificationsRead);
  const resetGame = useGameStore((s) => s.resetGame);
  const isBankrupt = useGameStore((s) => s.isBankrupt);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const renderScreen = () => {
    switch (currentView) {
      case 'dashboard': return <DashboardScreen />;
      case 'fleet': return <FleetScreen />;
      case 'routes': return <RouteScreen />;
      case 'flight-schedule': return <FlightScheduleScreen />;
      case 'airports': return <AirportScreen />;
      case 'finance': return <FinanceScreen />;
      case 'world-map': return <MapScreen />;
      case 'competitors': return <CompetitorScreen />;
      case 'company': return <CompanyScreen />;
      default: return <DashboardScreen />;
    }
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#081126] aviation-grid">
      <Sidebar
        activeScreen={currentView}
        onNavigate={setView}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <TopBar
          unreadNotifications={unreadCount}
          onToggleNotifications={() => setNotifOpen(!notifOpen)}
          onOpenSaveLoad={() => openModal('saveLoad')}
          onNewGame={resetGame}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
        />

        {isBankrupt && (
          <div className="bg-red-950/90 border-b border-red-700 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-red-200 font-semibold">
              {t('bankruptcyBanner')}
            </span>
            <Button size="sm" variant="danger" onClick={resetGame}>
              {t('startNewAirline')}
            </Button>
          </div>
        )}

        <main className="flex-1 min-w-0 overflow-y-auto relative">
          {renderScreen()}
        </main>
      </div>

      <NotificationPanel
        open={notifOpen}
        notifications={notifications}
        onDismiss={dismissNotification}
        onMarkAllRead={markAllNotificationsRead}
        onClose={() => setNotifOpen(false)}
      />

      <SaveLoadModal
        isOpen={modals.saveLoad}
        onClose={() => closeModal('saveLoad')}
      />

      <LevelUpToast />
      <RouteCoverageAlertModal />
      <WorldScenarioModal />
    </div>
  );
}
