'use client';
// src/hooks/useFinancials.ts
import { useMemo } from 'react';
import { useGameStore } from '../store/gameStore';
import { formatCurrency } from '../lib/utils';
import { financialEngine } from '../engine/FinancialEngine';

export function useFinancials() {
  const cash = useGameStore((s) => s.cash);
  const transactions = useGameStore((s) => s.transactions);
  const monthlyReports = useGameStore((s) => s.monthlyReports);
  const routes = useGameStore((s) => s.routes);
  const fleet = useGameStore((s) => s.fleet);
  const loans = useGameStore((s) => s.loans);
  const acc = useGameStore((s) => s.currentMonthAccumulator);
  const airline = useGameStore((s) => s.airline);
  const hubs = useGameStore((s) => s.hubs);

  const currentMonthReport = useMemo(() => {
    if (monthlyReports.length === 0) return null;
    return monthlyReports[monthlyReports.length - 1];
  }, [monthlyReports]);

  const previousMonthReport = useMemo(() => {
    if (monthlyReports.length < 2) return null;
    return monthlyReports[monthlyReports.length - 2];
  }, [monthlyReports]);

  // Live run-rate estimate (if no closed month yet, use rolling route totals + fixed costs)
  const liveMonthlyRevenue = useMemo(() => {
    const routeRev = routes.filter(r => r.status === 'active').reduce((s, r) => s + r.monthlyRevenue, 0);
    if (routeRev > 0) return routeRev;
    if (currentMonthReport) return currentMonthReport.revenue;
    return acc.passengerRevenue + acc.cargoRevenue + acc.ancillaryRevenue;
  }, [routes, currentMonthReport, acc]);

  const liveMonthlyExpenses = useMemo(() => {
    const routeExp = routes.filter(r => r.status === 'active').reduce((s, r) => s + r.monthlyExpenses, 0);
    const leases = fleet.filter(a => a.ownership === 'leased').reduce((s, a) => s + a.monthlyLeaseCost, 0);
    const payroll = airline?.staff.monthlyPayroll ?? 0;
    const hubFees = hubs.reduce((s, h) => s + h.monthlyHubCost, 0);
    const est = routeExp + leases + payroll + hubFees;
    if (est > 0) return est;
    return currentMonthReport?.totalExpenses ?? 0;
  }, [routes, fleet, airline, hubs, currentMonthReport]);

  const totalRevenue = currentMonthReport ? currentMonthReport.revenue : liveMonthlyRevenue;
  const totalExpenses = currentMonthReport ? currentMonthReport.totalExpenses : liveMonthlyExpenses;
  const netProfit = totalRevenue - totalExpenses;

  const revenueChange = useMemo(() => {
    if (!previousMonthReport || previousMonthReport.revenue === 0) return 0;
    return (totalRevenue - previousMonthReport.revenue) / previousMonthReport.revenue;
  }, [totalRevenue, previousMonthReport]);

  const profitChange = useMemo(() => {
    if (!previousMonthReport) return 0;
    const prevProfit = previousMonthReport.netProfit;
    if (prevProfit === 0) return 0;
    return (netProfit - prevProfit) / Math.abs(prevProfit);
  }, [netProfit, previousMonthReport]);

  const chartData = useMemo(() => {
    return monthlyReports.slice(-12).map((report) => ({
      month: report.monthLabel,
      revenue: report.revenue,
      expenses: report.totalExpenses,
      profit: report.netProfit,
    }));
  }, [monthlyReports]);

  const cashFlowData = useMemo(() => {
    return monthlyReports.slice(-12).map((report) => ({
      month: report.monthLabel,
      inflow: report.revenue,
      outflow: report.totalExpenses,
      net: report.netProfit,
      endingCash: report.endingCash,
    }));
  }, [monthlyReports]);

  const expenseBreakdown = useMemo(() => {
    const exp = currentMonthReport?.expenses;
    if (!exp) {
      const leases = fleet.filter(a => a.ownership === 'leased').reduce((s, a) => s + a.monthlyLeaseCost, 0);
      const payroll = airline?.staff.monthlyPayroll ?? 0;
      const fuel = acc.fuelExpense;
      const airport = acc.airportExpense;
      const maint = acc.maintenanceExpense;
      return [
        { name: 'Fuel', value: fuel, color: '#ef4444' },
        { name: 'Maintenance', value: maint, color: '#f59e0b' },
        { name: 'Salaries', value: payroll, color: '#3b82f6' },
        { name: 'Airport Fees', value: airport, color: '#8b5cf6' },
        { name: 'Leasing', value: leases, color: '#06b6d4' },
      ].filter(e => e.value > 0);
    }
    return [
      { name: 'Fuel', value: exp.fuel, color: '#ef4444' },
      { name: 'Maintenance', value: exp.maintenance, color: '#f59e0b' },
      { name: 'Salaries', value: exp.salaries, color: '#3b82f6' },
      { name: 'Airport Fees', value: exp.airport, color: '#8b5cf6' },
      { name: 'Leasing', value: exp.leasing, color: '#06b6d4' },
      { name: 'Depreciation', value: exp.depreciation, color: '#64748b' },
      { name: 'Loan Interest', value: exp.loanInterest, color: '#ec4899' },
      { name: 'Taxes', value: exp.taxes, color: '#a855f7' },
      { name: 'Other', value: exp.other, color: '#6b7280' },
    ].filter((e) => e.value > 0);
  }, [currentMonthReport, fleet, airline, acc]);

  const totalLoanDebt = useMemo(() => {
    return loans.reduce((sum, l) => sum + l.remainingBalance, 0);
  }, [loans]);

  const monthlyLoanPayment = useMemo(() => {
    return loans.reduce((sum, l) => sum + l.monthlyPayment, 0);
  }, [loans]);

  const fleetBookValue = useMemo(() => {
    return fleet.filter(a => a.ownership === 'owned').reduce((sum, a) => sum + a.currentValue, 0);
  }, [fleet]);

  const companyValuation = useMemo(() => {
    return financialEngine.calculateCompanyValuation(cash, fleet, routes, loans, monthlyReports);
  }, [cash, fleet, routes, loans, monthlyReports]);

  return {
    cash,
    totalRevenue,
    totalExpenses,
    netProfit,
    liveMonthlyRevenue,
    liveMonthlyExpenses,
    revenueChange,
    profitChange,
    chartData,
    cashFlowData,
    expenseBreakdown,
    totalLoanDebt,
    monthlyLoanPayment,
    fleetBookValue,
    companyValuation,
    loans,
    transactions,
    monthlyReports,
    currentMonthReport,
    previousMonthReport,
    acc,
    cashFormatted: formatCurrency(cash, 'USD', true),
    revenueFormatted: formatCurrency(totalRevenue, 'USD', true),
    expensesFormatted: formatCurrency(totalExpenses, 'USD', true),
    profitFormatted: formatCurrency(netProfit, 'USD', true),
    valuationFormatted: formatCurrency(companyValuation, 'USD', true),
  };
}
