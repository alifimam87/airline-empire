'use client';
// src/hooks/useFleet.ts
import { useMemo } from 'react';
import { useGameStore } from '../store/gameStore';
import { formatCurrency } from '../lib/utils';

export function useFleet() {
  const fleet = useGameStore((s) => s.fleet);
  const routes = useGameStore((s) => s.routes);

  const enrichedFleet = useMemo(() => {
    return fleet.map((aircraft) => {
      const assignedRoute = routes.find(
        r => (r.assignedAircraftIds ?? []).includes(aircraft.id) || r.assignedAircraftId === aircraft.id
      );
      const conditionPercent = Math.round(aircraft.condition * 100);
      const needsMaintenance = aircraft.condition <= 0.80;
      const mustGround = aircraft.condition <= 0.05;

      return {
        ...aircraft,
        assignedRoute,
        conditionPercent,
        needsMaintenance,
        mustGround,
        currentValueFormatted: formatCurrency(aircraft.currentValue, 'USD', true),
      };
    });
  }, [fleet, routes]);

  const stats = useMemo(() => {
    const totalSeats = fleet.reduce((s, a) => s + a.totalSeats, 0);
    const totalCargo = fleet.reduce((s, a) => s + a.cargoCapacity, 0);
    const avgAge = fleet.length > 0
      ? fleet.reduce((s, a) => s + a.ageYears, 0) / fleet.length
      : 0;
    const avgUtilization = fleet.length > 0
      ? fleet.reduce((s, a) => s + a.utilizationRate, 0) / fleet.length
      : 0;
    const avgCondition = fleet.length > 0
      ? fleet.reduce((s, a) => s + a.condition, 0) / fleet.length
      : 1;
    const needingMaintenance = fleet.filter(a => a.condition <= 0.80).length;
    const totalFleetValue = fleet.filter(a => a.ownership === 'owned').reduce((s, a) => s + a.currentValue, 0);
    const monthlyLeaseTotal = fleet.filter(a => a.ownership === 'leased').reduce((s, a) => s + a.monthlyLeaseCost, 0);

    return {
      total: fleet.length,
      active: fleet.filter(a => a.status === 'active').length,
      idle: fleet.filter(a => a.status === 'idle').length,
      maintenance: fleet.filter(a => a.status === 'maintenance').length,
      grounded: fleet.filter(a => a.status === 'grounded').length,
      owned: fleet.filter(a => a.ownership === 'owned').length,
      leased: fleet.filter(a => a.ownership === 'leased').length,
      totalSeats,
      totalCargo: Math.round(totalCargo),
      avgAge: Math.round(avgAge * 10) / 10,
      avgUtilization: Math.round(avgUtilization),
      avgCondition,
      needingMaintenance,
      totalFleetValue,
      monthlyLeaseTotal,
      totalFleetValueFormatted: formatCurrency(totalFleetValue, 'USD', true),
    };
  }, [fleet]);

  const maintenanceAlerts = useMemo(() => {
    return enrichedFleet
      .filter(a => a.needsMaintenance)
      .sort((a, b) => a.condition - b.condition);
  }, [enrichedFleet]);

  return { fleet: enrichedFleet, stats, maintenanceAlerts };
}
