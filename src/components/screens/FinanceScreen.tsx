'use client';
// src/components/screens/FinanceScreen.tsx
import { useState } from 'react';
import { TrendingUp, CreditCard, PieChart, BarChart3, Scale, DollarSign, Wallet, ArrowUpRight, ArrowDownRight, Fuel, ShieldCheck } from 'lucide-react';
import {
  BarChart, Bar, PieChart as RPieChart, Pie, Cell,
  Tooltip as RTooltip, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Legend,
} from 'recharts';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { StatCard } from '../ui/StatCard';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ProgressBar } from '../ui/ProgressBar';
import BalanceSheet from '../finance/BalanceSheet';
import { useFinancials } from '../../hooks/useFinancials';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { formatCurrency, formatPercentage, cn } from '../../lib/utils';
import { LOAN_OPTIONS } from '../../data/gameConfig';
import { useTranslation } from '../../lib/i18n';

export function FinanceScreen() {
  const { t, language } = useTranslation();
  const isId = language === 'id';
  const [activeTab, setActiveTab] = useState('pl');
  const [confirmPayoffLoanId, setConfirmPayoffLoanId] = useState<string | null>(null);

  const tabs = [
    { id: 'pl', label: t('tabPL'), icon: TrendingUp },
    { id: 'cashflow', label: t('tabCashFlow'), icon: BarChart3 },
    { id: 'loans', label: t('tabLoans'), icon: CreditCard },
    { id: 'expenses', label: t('tabExpenses'), icon: PieChart },
    { id: 'balance', label: t('tabBalance'), icon: Scale },
  ];
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [loanAmount, setLoanAmount] = useState(5_000_000);
  const [loanTermIdx, setLoanTermIdx] = useState(1);

  const {
    totalRevenue,
    totalExpenses,
    netProfit,
    cashFlowData,
    expenseBreakdown,
    totalLoanDebt,
    monthlyLoanPayment,
    fleetBookValue,
    loans,
    currentMonthReport,
    previousMonthReport,
    companyValuation,
    cash,
    acc,
  } = useFinancials();
  const { takeLoan, repayLoan, purchaseFuelHedge } = useGameStore();
  const routes = useGameStore((s) => s.routes);
  const fuelPrice = useGameStore((s) => s.fuelPrice);
  const fuelHedge = useGameStore((s) => s.fuelHedge);
  const monthlyReports = useGameStore((s) => s.monthlyReports);
  const setView = useUIStore((s) => s.setView);
  const selectRoute = useUIStore((s) => s.selectRoute);

  const operatingMarginPct = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0;
  const debtRatio = (cash + fleetBookValue) > 0 ? totalLoanDebt / Math.max(1, cash + fleetBookValue) : 1;
  const profitableCount = monthlyReports.filter(m => m.netProfit > 0).length;
  const creditRating =
    debtRatio < 0.12 && cash > 25_000_000 && profitableCount >= 3 ? 'AAA'
    : debtRatio < 0.25 && cash > 10_000_000 ? 'AA'
    : debtRatio < 0.45 && cash > 2_000_000 ? 'A'
    : debtRatio < 0.7 ? 'BBB' : 'BB';
  const creditDiscount = creditRating === 'AAA' ? 0.015 : creditRating === 'AA' ? 0.01 : creditRating === 'A' ? 0.005 : 0;
  const selectedTerm = LOAN_OPTIONS[loanTermIdx];
  const effectiveLoanApr = Math.max(0.035, selectedTerm.interestRate - creditDiscount);
  const sortedRoutesByProfit = [...routes]
    .filter((r) => r.status === 'active')
    .sort((a, b) => b.monthlyProfit - a.monthlyProfit);
  const payoffLoan = loans.find((l) => l.id === confirmPayoffLoanId) ?? null;

  const monthlyPayment =
    (loanAmount * (effectiveLoanApr / 12)) /
    (1 - Math.pow(1 + effectiveLoanApr / 12, -selectedTerm.months));

  const paxRev = currentMonthReport?.passengerRevenue ?? acc.passengerRevenue;
  const cargoRev = currentMonthReport?.cargoRevenue ?? acc.cargoRevenue;
  const ancRev = currentMonthReport?.ancillaryRevenue ?? acc.ancillaryRevenue;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1E4ED8] to-[#2563EB] flex items-center justify-center shadow-[0_6px_18px_rgba(37,99,235,0.4)] shrink-0">
            <Scale className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-100 tracking-tight">{t('financeTitle')}</h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              {t('companyValuation')}: <span className="text-[#60A5FA] font-mono font-bold">{formatCurrency(companyValuation, 'USD', true)}</span>
              {' · '}
              <span>{isId ? 'Margin Operasi' : 'Operating Margin'}: </span>
              <span className={cn('font-mono font-bold', operatingMarginPct >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                {operatingMarginPct >= 0 ? '+' : ''}{operatingMarginPct}%
              </span>
              {' · '}
              <span>Credit: </span>
              <span className="font-mono font-extrabold text-[#FBBF24]">{creditRating}</span>
            </p>
          </div>
        </div>
        <Button variant="primary" onClick={() => setShowLoanModal(true)}>
          <CreditCard className="w-4 h-4" /> {t('takeLoanBtn')}
        </Button>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label={t('kpiCash')}
          value={formatCurrency(cash, 'USD', true)}
          icon={<Wallet className="w-5 h-5 text-emerald-400" />}
          iconBg="bg-emerald-950/60 border border-emerald-500/35"
          valueColor={cash >= 0 ? 'text-emerald-400' : 'text-red-400'}
        />
        <StatCard
          label={t('kpiRevenue')}
          value={formatCurrency(totalRevenue, 'USD', true)}
          icon={<TrendingUp className="w-5 h-5 text-[#60A5FA]" />}
          iconBg="bg-[#1E4ED8]/25 border border-[#3B82F6]/35"
          valueColor="text-[#60A5FA]"
        />
        <StatCard
          label={t('kpiExpenses')}
          value={formatCurrency(totalExpenses, 'USD', true)}
          icon={<BarChart3 className="w-5 h-5 text-rose-400" />}
          iconBg="bg-rose-950/60 border border-rose-500/35"
          valueColor="text-rose-400"
        />
        <StatCard
          label={t('kpiNetProfit')}
          value={`${netProfit >= 0 ? '+' : ''}${formatCurrency(netProfit, 'USD', true)}`}
          icon={<DollarSign className="w-5 h-5 text-[#FBBF24]" />}
          iconBg="bg-amber-950/60 border border-[#FBBF24]/35"
          valueColor={netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-[#0A1328] border border-[#1E2D4F] p-1 rounded-xl w-fit">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all',
              activeTab === tab.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200 hover:bg-[#1e293b]'
            )}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* P&L + Per-Route Profitability Desk */}
      {activeTab === 'pl' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Profit & Loss Statement</CardTitle>
              <span className="text-xs text-slate-500">
                {currentMonthReport ? currentMonthReport.monthLabel : 'Current Run-Rate Estimate'}
              </span>
            </CardHeader>
            <CardBody className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1e293b]">
                  <th className="text-left px-5 py-3 text-slate-500 font-medium text-xs uppercase">Line Item</th>
                  <th className="text-right px-5 py-3 text-slate-500 font-medium text-xs uppercase">Current</th>
                  <th className="text-right px-5 py-3 text-slate-500 font-medium text-xs uppercase">Prior Month</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#1e293b]/50 bg-blue-900/5">
                  <td className="px-5 py-2.5 text-blue-400 font-semibold text-xs uppercase tracking-wider" colSpan={3}>REVENUE</td>
                </tr>
                {[
                  { label: 'Passenger Ticket Revenue', cur: paxRev, prev: previousMonthReport?.passengerRevenue ?? 0 },
                  { label: 'Cargo & Freight Revenue', cur: cargoRev, prev: previousMonthReport?.cargoRevenue ?? 0 },
                  { label: 'Ancillary & Onboard Revenue', cur: ancRev, prev: previousMonthReport?.ancillaryRevenue ?? 0 },
                ].map(item => (
                  <tr key={item.label} className="border-b border-[#1e293b]/30 hover:bg-[#1e293b]/30">
                    <td className="px-5 py-2 text-slate-300 pl-8">{item.label}</td>
                    <td className="px-5 py-2 text-right font-mono text-slate-200">{formatCurrency(item.cur, 'USD', true)}</td>
                    <td className="px-5 py-2 text-right font-mono text-slate-500">{formatCurrency(item.prev, 'USD', true)}</td>
                  </tr>
                ))}
                <tr className="border-b border-[#1e293b] bg-blue-900/10">
                  <td className="px-5 py-2.5 font-semibold text-slate-200">Total Revenue</td>
                  <td className="px-5 py-2.5 text-right font-mono font-bold text-blue-400">{formatCurrency(totalRevenue, 'USD', true)}</td>
                  <td className="px-5 py-2.5 text-right font-mono text-slate-400">{formatCurrency(previousMonthReport?.revenue ?? 0, 'USD', true)}</td>
                </tr>

                <tr className="border-b border-[#1e293b]/50 bg-red-900/5">
                  <td className="px-5 py-2.5 text-red-400 font-semibold text-xs uppercase tracking-wider" colSpan={3}>OPERATING EXPENSES</td>
                </tr>
                {[
                  { label: 'Aviation Fuel', cur: currentMonthReport?.expenses.fuel ?? acc.fuelExpense, prev: previousMonthReport?.expenses.fuel ?? 0 },
                  { label: 'Aircraft Maintenance', cur: currentMonthReport?.expenses.maintenance ?? acc.maintenanceExpense, prev: previousMonthReport?.expenses.maintenance ?? 0 },
                  { label: 'Employee Salaries & Crew', cur: currentMonthReport?.expenses.salaries ?? 0, prev: previousMonthReport?.expenses.salaries ?? 0 },
                  { label: 'Airport Fees & Ground Handling', cur: currentMonthReport?.expenses.airport ?? acc.airportExpense, prev: previousMonthReport?.expenses.airport ?? 0 },
                  { label: 'Aircraft Leasing', cur: currentMonthReport?.expenses.leasing ?? 0, prev: previousMonthReport?.expenses.leasing ?? 0 },
                  { label: 'Depreciation', cur: currentMonthReport?.expenses.depreciation ?? 0, prev: previousMonthReport?.expenses.depreciation ?? 0 },
                  { label: 'Loan Interest', cur: currentMonthReport?.expenses.loanInterest ?? 0, prev: previousMonthReport?.expenses.loanInterest ?? 0 },
                  { label: 'Corporate Taxes (21%)', cur: currentMonthReport?.expenses.taxes ?? 0, prev: previousMonthReport?.expenses.taxes ?? 0 },
                ].map(item => (
                  <tr key={item.label} className="border-b border-[#1e293b]/30 hover:bg-[#1e293b]/30">
                    <td className="px-5 py-2 text-slate-300 pl-8">{item.label}</td>
                    <td className="px-5 py-2 text-right font-mono text-slate-300">{formatCurrency(item.cur, 'USD', true)}</td>
                    <td className="px-5 py-2 text-right font-mono text-slate-500">{formatCurrency(item.prev, 'USD', true)}</td>
                  </tr>
                ))}
                <tr className="border-b border-[#1e293b] bg-red-900/10">
                  <td className="px-5 py-2.5 font-semibold text-slate-200">Total Expenses</td>
                  <td className="px-5 py-2.5 text-right font-mono font-bold text-red-400">{formatCurrency(totalExpenses, 'USD', true)}</td>
                  <td className="px-5 py-2.5 text-right font-mono text-slate-400">{formatCurrency(previousMonthReport?.totalExpenses ?? 0, 'USD', true)}</td>
                </tr>
                <tr className={cn('border-b-2', netProfit >= 0 ? 'border-emerald-700/50 bg-emerald-900/15' : 'border-red-700/50 bg-red-900/15')}>
                  <td className="px-5 py-3 font-bold text-slate-100">Net Profit / Loss</td>
                  <td className={cn('px-5 py-3 text-right font-mono font-bold text-lg', netProfit >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                    {netProfit >= 0 ? '+' : ''}{formatCurrency(netProfit, 'USD', true)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-slate-400">
                    {formatCurrency(previousMonthReport?.netProfit ?? 0, 'USD', true)}
                  </td>
                </tr>
              </tbody>
            </table>
            </CardBody>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>{isId ? 'Kontribusi Profit per Rute' : 'Route Profitability Ranking'}</CardTitle>
              <span className="text-xs font-mono text-slate-400">{sortedRoutesByProfit.length} {isId ? 'rute aktif' : 'active'}</span>
            </CardHeader>
            <CardBody className="space-y-2.5 max-h-[520px] overflow-y-auto">
              {sortedRoutesByProfit.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">
                  {isId ? 'Belum ada rute aktif untuk dianalisis.' : 'No active routes to analyze yet.'}
                </p>
              ) : (
                sortedRoutesByProfit.map((r) => {
                  const isProfit = r.monthlyProfit >= 0;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        selectRoute(r.id);
                        setView('routes');
                      }}
                      className="w-full text-left rounded-xl bg-[#0A1328] border border-[#1E2D4F] hover:border-[#3B82F6]/60 p-3 transition-all flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#60A5FA]">{r.flightNumber}</span>
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {r.originIata} → {r.destIata}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          LF {Math.round(r.loadFactor * 100)}% · Rev {formatCurrency(r.monthlyRevenue, 'USD', true)}/mo
                        </p>
                      </div>
                      <div className="text-right shrink-0 flex items-center gap-1.5">
                        {isProfit ? (
                          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
                        )}
                        <span className={cn('font-mono text-xs font-bold', isProfit ? 'text-emerald-400' : 'text-rose-400')}>
                          {isProfit ? '+' : ''}{formatCurrency(r.monthlyProfit, 'USD', true)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </CardBody>
          </Card>

          {/* Monthly Executive Board Report */}
          <Card className="lg:col-span-12">
            <CardHeader>
              <CardTitle>
                {isId ? 'Laporan Eksekutif Bulanan (Board Report)' : 'Monthly Executive Board Report'}
              </CardTitle>
              <span className="text-xs font-mono text-slate-400">
                {monthlyReports[0]?.monthLabel ?? (isId ? 'Bulan Berjalan' : 'Current Month')}
              </span>
            </CardHeader>
            <CardBody className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-3.5">
                <p className="text-[11px] text-slate-400">{isId ? 'Rute Paling Untung' : 'Top Performing Route'}</p>
                {sortedRoutesByProfit[0] ? (
                  <>
                    <p className="font-bold text-slate-100 mt-1">
                      {sortedRoutesByProfit[0].originIata} ↔ {sortedRoutesByProfit[0].destIata}
                    </p>
                    <p className="font-mono font-bold text-emerald-400 mt-0.5">
                      +{formatCurrency(sortedRoutesByProfit[0].monthlyProfit, 'USD', true)}/mo
                    </p>
                  </>
                ) : (
                  <p className="text-slate-500 mt-1">-</p>
                )}
              </div>

              <div className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-3.5">
                <p className="text-[11px] text-slate-400">{isId ? 'Rute Perlu Evaluasi' : 'Route Attention Needed'}</p>
                {(() => {
                  const worst = sortedRoutesByProfit[sortedRoutesByProfit.length - 1];
                  if (!worst) return <p className="text-slate-500 mt-1">-</p>;
                  return (
                    <>
                      <p className="font-bold text-slate-100 mt-1">{worst.originIata} ↔ {worst.destIata}</p>
                      <p className={cn('font-mono font-bold mt-0.5', worst.monthlyProfit >= 0 ? 'text-slate-300' : 'text-rose-400')}>
                        {worst.monthlyProfit >= 0 ? '+' : ''}{formatCurrency(worst.monthlyProfit, 'USD', true)}/mo
                      </p>
                      {worst.monthlyProfit < 0 && (
                        <p className="text-[10px] text-amber-400 mt-0.5">
                          {isId ? 'Saran: Aktifkan Promo 14d atau Auto-Pricing Undercut' : 'Tip: Try 14d Promo or Undercut Auto-Pricing'}
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-3.5">
                <p className="text-[11px] text-slate-400">{isId ? 'Penghematan Fuel Hedge' : 'Fuel Hedging Savings'}</p>
                <p className="font-mono font-bold text-sky-400 text-base mt-1">
                  {formatCurrency(fuelHedge?.totalSaved ?? 0, 'USD', true)}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {fuelHedge
                    ? `${Math.round(fuelHedge.coveragePct * 100)}% @ $${fuelHedge.lockedPricePerLiter.toFixed(2)}/L (${fuelHedge.daysRemaining}d)`
                    : (isId ? 'Belum ada kontrak aktif' : 'No active hedge')}
                </p>
              </div>

              <div className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-3.5">
                <p className="text-[11px] text-slate-400">{isId ? 'Peringkat Kredit & Margin' : 'Credit Rating & Margin'}</p>
                <p className="font-mono font-bold text-[#FBBF24] text-base mt-1">
                  {creditRating} · {operatingMarginPct >= 0 ? '+' : ''}{operatingMarginPct}%
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {isId ? `Diskon bunga pinjaman: -${(creditDiscount * 100).toFixed(1)}% APR` : `Loan APR discount: -${(creditDiscount * 100).toFixed(1)}%`}
                </p>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* Cash Flow */}
      {activeTab === 'cashflow' && (
        <Card>
          <CardHeader><CardTitle>Cash Flow</CardTitle><span className="text-xs text-slate-500">Last 12 months</span></CardHeader>
          <CardBody>
            {cashFlowData.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-sm">
                Monthly cash flow charts appear after your first in-game month closes.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={cashFlowData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false}
                    tickFormatter={(v) => formatCurrency(v, 'USD', true)} width={65} />
                  <RTooltip
                    contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px', color: 'var(--text-primary)' }}
                    itemStyle={{ color: 'var(--text-primary)' }}
                    labelStyle={{ color: 'var(--text-secondary)' }}
                    formatter={(v: any) => formatCurrency(v, 'USD', true)}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }} formatter={(v) => <span style={{ color: '#94a3b8' }}>{v}</span>} />
                  <Bar dataKey="inflow" name="Cash In" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="outflow" name="Cash Out" fill="#ef4444" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>
      )}

      {/* Loans */}
      {activeTab === 'loans' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Total Debt', value: formatCurrency(totalLoanDebt, 'USD', true), color: 'text-red-400' },
              { label: 'Monthly Payment', value: formatCurrency(monthlyLoanPayment, 'USD', true), color: 'text-amber-400' },
              { label: 'Active Loans', value: loans.length, color: 'text-slate-300' },
            ].map(s => (
              <Card key={s.label}><CardBody className="p-4">
                <p className="text-xs text-slate-500 mb-1">{s.label}</p>
                <p className={cn('text-xl font-bold font-mono', s.color)}>{s.value}</p>
              </CardBody></Card>
            ))}
          </div>
          {loans.length === 0 ? (
            <Card><CardBody className="text-center py-10 text-slate-600">
              <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No active loans. Your airline is debt-free!</p>
            </CardBody></Card>
          ) : (
            loans.map(loan => (
              <Card key={loan.id}>
                <CardBody className="p-5 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <p className="font-semibold text-slate-200">{loan.lender}</p>
                      <p className="text-xs text-slate-500">
                        Rate: {(loan.interestRate * 100).toFixed(1)}% APR · Original: {formatCurrency(loan.originalAmount, 'USD', true)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-sm font-bold text-red-400 font-mono">{formatCurrency(loan.remainingBalance, 'USD', true)}</p>
                        <p className="text-xs text-slate-500">remaining</p>
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={cash < Math.min(1_000_000, loan.remainingBalance)}
                        onClick={() => repayLoan(loan.id, Math.min(1_000_000, loan.remainingBalance))}
                      >
                        Repay $1M
                      </Button>
                      <Button
                        size="xs"
                        variant="success"
                        disabled={cash < loan.remainingBalance}
                        onClick={() => setConfirmPayoffLoanId(loan.id)}
                      >
                        Pay Off
                      </Button>
                    </div>
                  </div>
                  <ProgressBar
                    value={loan.originalAmount - loan.remainingBalance}
                    max={loan.originalAmount}
                    color="green"
                    size="sm"
                    label={`${formatCurrency(loan.monthlyPayment, 'USD', true)}/mo · ${loan.remainingMonths} months left`}
                    showValue
                  />
                </CardBody>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Expenses Breakdown + Fuel Hedging Desk */}
      {activeTab === 'expenses' && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle icon={<Fuel className="w-4 h-4 text-[#FBBF24]" />}>
                {isId ? 'Fuel Hedging (Kontrak Kunci Harga Avtur)' : 'Fuel Hedging Desk'}
              </CardTitle>
              <span className="text-xs font-mono text-slate-400">
                {isId ? 'Harga Spot:' : 'Spot:'} <b className="text-slate-200">${fuelPrice.toFixed(2)}/L</b>
              </span>
            </CardHeader>
            <CardBody>
              {fuelHedge ? (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-emerald-950/25 border border-emerald-500/35 p-4 text-xs">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-100 text-sm">
                        {isId ? 'Kontrak Hedge Aktif' : 'Active Fuel Hedge'}: ${fuelHedge.lockedPricePerLiter.toFixed(2)}/L ({Math.round(fuelHedge.coveragePct * 100)}% {isId ? 'konsumsi' : 'coverage'})
                      </p>
                      <p className="text-slate-400 mt-0.5">
                        {fuelHedge.daysRemaining} / {fuelHedge.totalDays} {isId ? 'hari tersisa' : 'days remaining'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-400">{isId ? 'Total Penghematan' : 'Total Saved'}</p>
                    <p className="font-mono text-base font-extrabold text-emerald-400">
                      +${formatCurrency(fuelHedge.totalSaved, 'USD', true)}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-400">
                    {isId
                      ? 'Lindungi maskapai dari lonjakan harga avtur (perang / krisis energi) dengan mengunci harga saat ini.'
                      : 'Protect your airline against sudden jet fuel spikes by locking in today’s spot price.'}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { days: 30 as const, cov: 0.5 as const, fee: 350_000, label: isId ? '30 Hari · 50% Proteksi' : '30 Days · 50% Cover' },
                      { days: 60 as const, cov: 0.5 as const, fee: 620_000, label: isId ? '60 Hari · 50% Proteksi' : '60 Days · 50% Cover' },
                      { days: 90 as const, cov: 0.8 as const, fee: Math.round(880_000 * 1.35), label: isId ? '90 Hari · 80% Proteksi' : '90 Days · 80% Cover' },
                    ].map((opt) => (
                      <div key={opt.days} className="rounded-xl bg-[#0A1328] border border-[#1E2D4F] p-3.5 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold text-slate-100">{opt.label}</p>
                          <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                            Lock @ ${fuelPrice.toFixed(2)}/L · Fee {formatCurrency(opt.fee, 'USD', true)}
                          </p>
                        </div>
                        <Button
                          size="xs"
                          variant="primary"
                          disabled={cash < opt.fee}
                          onClick={() => purchaseFuelHedge(opt.days, opt.cov)}
                        >
                          {isId ? 'Kunci' : 'Hedge'}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
          <CardHeader><CardTitle>Expense Breakdown</CardTitle><span className="text-xs text-slate-500">Current Period</span></CardHeader>
          <CardBody>
            {expenseBreakdown.length === 0 ? (
              <div className="text-center py-10 text-slate-600">
                <PieChart className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Operate routes or acquire aircraft to see expense breakdown.</p>
              </div>
            ) : (
              <div className="flex flex-col md:flex-row items-center gap-8">
                <ResponsiveContainer width={260} height={260}>
                  <RPieChart>
                    <Pie data={expenseBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} innerRadius={60}>
                      {expenseBreakdown.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <RTooltip
                      contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px', color: 'var(--text-primary)' }}
                      itemStyle={{ color: 'var(--text-primary)' }}
                      formatter={(v: any) => formatCurrency(v, 'USD', true)}
                    />
                  </RPieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2 w-full">
                  {expenseBreakdown.map(item => {
                    const sumExp = expenseBreakdown.reduce((s, e) => s + e.value, 0) || 1;
                    return (
                      <div key={item.name} className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="text-sm text-slate-300 flex-1">{item.name}</span>
                        <span className="font-mono text-sm text-slate-200">{formatCurrency(item.value, 'USD', true)}</span>
                        <span className="text-xs text-slate-500 w-12 text-right">{formatPercentage(item.value / sumExp)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardBody>
        </Card>
        </div>
      )}

      {/* Balance Sheet */}
      {activeTab === 'balance' && (
        <BalanceSheet
          cash={cash}
          fleetBookValue={fleetBookValue}
          totalLoanDebt={totalLoanDebt}
          monthlyNetProfit={netProfit}
        />
      )}

      {/* Confirm Early Loan Payoff */}
      <ConfirmModal
        isOpen={!!payoffLoan}
        onClose={() => setConfirmPayoffLoanId(null)}
        onConfirm={() => {
          if (payoffLoan) repayLoan(payoffLoan.id, payoffLoan.remainingBalance);
        }}
        title={isId ? 'Lunasi Pinjaman Sekaligus?' : 'Pay Off Loan in Full?'}
        description={
          payoffLoan
            ? `Melunasi pinjaman dari ${payoffLoan.lender} akan langsung memotong saldo kas Anda sebesar sisa pokok pinjaman.`
            : ''
        }
        confirmLabel={isId ? 'Ya, Lunasi Pinjaman' : 'Confirm Pay Off'}
        variant="amber"
        impacts={
          payoffLoan
            ? [
                { label: isId ? 'Total Pelunasan' : 'Payoff Amount', value: `-${formatCurrency(payoffLoan.remainingBalance)}`, tone: 'loss' },
                { label: isId ? 'Penghematan Cicilan/Bln' : 'Monthly Payment Freed', value: `+${formatCurrency(payoffLoan.monthlyPayment)}/mo`, tone: 'gain' },
              ]
            : []
        }
      />

      {/* Loan Modal */}
      <Modal
        isOpen={showLoanModal}
        onClose={() => setShowLoanModal(false)}
        title="Take Aviation Financing Loan"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setShowLoanModal(false)}>Cancel</Button>
            <Button onClick={() => { takeLoan(loanAmount, effectiveLoanApr, selectedTerm.months); setShowLoanModal(false); }}>
              Confirm Loan ({(effectiveLoanApr * 100).toFixed(1)}% APR · {creditRating})
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">
              Loan Amount: <span className="text-blue-400 font-bold">{formatCurrency(loanAmount)}</span>
            </label>
            <input
              type="range" min={1_000_000} max={500_000_000} step={1_000_000}
              value={loanAmount}
              onChange={e => setLoanAmount(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
            <div className="flex justify-between text-xs text-slate-500 mt-1"><span>$1M</span><span>$500M</span></div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Loan Term</label>
            <div className="grid grid-cols-5 gap-2">
              {LOAN_OPTIONS.map((opt, i) => (
                <button
                  key={i}
                  onClick={() => setLoanTermIdx(i)}
                  className={cn(
                    'py-2 px-1 rounded-lg text-xs font-medium border transition-all',
                    loanTermIdx === i ? 'bg-blue-900/50 border-blue-600 text-blue-300' : 'bg-[#0a0f1e] border-[#1e293b] text-slate-400 hover:border-slate-600'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="bg-[#0a0f1e] rounded-xl p-4 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-400">Principal</span><span className="text-slate-200 font-mono">{formatCurrency(loanAmount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Interest Rate</span><span className="text-slate-200">{(selectedTerm.interestRate * 100).toFixed(1)}% APR</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Term</span><span className="text-slate-200">{selectedTerm.months} months</span></div>
            <div className="border-t border-[#1e293b] pt-2 flex justify-between font-semibold">
              <span className="text-slate-300">Monthly Payment</span>
              <span className="text-amber-400 font-mono">{formatCurrency(monthlyPayment)}</span>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default FinanceScreen;
