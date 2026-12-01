'use client';
// src/hooks/useRoutes.ts
import { useMemo } from 'react';
import { useGameStore } from '../store/gameStore';
import { formatCurrency, formatDuration, loadFactorColor } from '../lib/utils';
import { AIRPORTS_BY_IATA } from '../data/airports';

export function useRoutes() {
  const routes = useGameStore((s) => s.routes);
  const fleet = useGameStore((s) => s.fleet);
  const competitors = useGameStore((s) => s.competitors);

  const enrichedRoutes = useMemo(() => {
    const fleetMap = new Map(fleet.map(a => [a.id, a]));
    return routes.map((route) => {
      const origin = AIRPORTS_BY_IATA[route.originIata];
      const dest = AIRPORTS_BY_IATA[route.destIata];
      const acIds = route.assignedAircraftIds?.length
        ? route.assignedAircraftIds
        : route.assignedAircraftId ? [route.assignedAircraftId] : [];
      const aircraftList = acIds
        .map(id => fleetMap.get(id))
        .filter((a): a is NonNullable<typeof a> => !!a);
      const aircraft = aircraftList[0];
      const totalSeatsPerFlight = aircraftList.reduce((s, a) => s + a.totalSeats, 0);

      const competingAirlines = competitors.filter(
        c => c.isActive && (c.routes.includes(`${route.originIata}-${route.destIata}`) || c.routes.includes(`${route.destIata}-${route.originIata}`))
      );

      return {
        ...route,
        assignedAircraftIds: acIds,
        origin,
        dest,
        aircraft,
        aircraftList,
        totalSeatsPerFlight,
        competingAirlines,
        isProfitable: route.monthlyProfit >= 0,
        loadFactorColor: loadFactorColor(route.loadFactor),
        distanceFormatted: `${Math.round(route.distanceKm).toLocaleString()} km`,
        flightTimeFormatted: formatDuration(route.flightDurationHours),
        revenueFormatted: formatCurrency(route.monthlyRevenue, 'USD', true),
        expensesFormatted: formatCurrency(route.monthlyExpenses, 'USD', true),
        profitFormatted: formatCurrency(route.monthlyProfit, 'USD', true),
      };
    });
  }, [routes, fleet, competitors]);

  const stats = useMemo(() => {
    const active = enrichedRoutes.filter(r => r.status === 'active');
    const totalRevenue = active.reduce((s, r) => s + r.monthlyRevenue, 0);
    const totalExpenses = active.reduce((s, r) => s + r.monthlyExpenses, 0);
    const avgLoadFactor = active.length > 0
      ? active.reduce((s, r) => s + r.loadFactor, 0) / active.length
      : 0;
    return {
      total: routes.length,
      active: active.length,
      suspended: routes.filter(r => r.status === 'suspended').length,
      profitable: active.filter(r => r.isProfitable).length,
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses,
      avgLoadFactor,
    };
  }, [enrichedRoutes, routes]);

  return { routes: enrichedRoutes, stats };
}
