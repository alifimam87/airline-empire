'use client';
// src/components/screens/FinanceScreen.tsx
import { useState } from 'react';
import { TrendingUp, CreditCard, PieChart, BarChart3, Scale } from 'lucide-react';
import {
  BarChart, Bar, PieChart as RPieChart, Pie, Cell,
  Tooltip as RTooltip, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Legend,
} from 'recharts';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ProgressBar } from '../ui/ProgressBar';
import BalanceSheet from '../finance/BalanceSheet';
import { useFinancials } from '../../hooks/useFinancials';
import { useGameStore } from '../../store/gameStore';
import { formatCurrency, formatPercentage, cn } from '../../lib/utils';
import { LOAN_OPTIONS } from '../../data/gameConfig';
import { useTranslation } from '../../lib/i18n';

export function FinanceScreen() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('pl');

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
  const { takeLoan, repayLoan } = useGameStore();

  const selectedTerm = LOAN_OPTIONS[loanTermIdx];
  const monthlyPayment =
    (loanAmount * (selectedTerm.interestRate / 12)) /
    (1 - Math.pow(1 + selectedTerm.interestRate / 12, -selectedTerm.months));

  const paxRev = currentMonthReport?.passengerRevenue ?? acc.passengerRevenue;
  const cargoRev = currentMonthReport?.cargoRevenue ?? acc.cargoRevenue;
  const ancRev = currentMonthReport?.ancillaryRevenue ?? acc.ancillaryRevenue;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100">{t('financeTitle')}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {t('companyValuation')}: <span className="text-blue-400 font-semibold">{formatCurrency(companyValuation, 'USD', true)}</span>
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowLoanModal(true)}>
          <CreditCard className="w-4 h-4" /> {t('takeLoanBtn')}
        </Button>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: t('kpiCash'), value: formatCurrency(cash, 'USD', true), color: cash >= 0 ? 'text-emerald-400' : 'text-red-400' },
          { label: t('kpiRevenue'), value: formatCurrency(totalRevenue, 'USD', true), color: 'text-blue-400' },
          { label: t('kpiExpenses'), value: formatCurrency(totalExpenses, 'USD', true), color: 'text-red-400' },
          { label: t('kpiNetProfit'), value: formatCurrency(netProfit, 'USD', true), color: netProfit >= 0 ? 'text-emerald-400' : 'text-red-400' },
        ].map(s => (
          <Card key={s.label}>
            <CardBody className="p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{s.label}</p>
              <p className={cn('text-xl font-bold font-mono', s.color)}>{s.value}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-[#111827] border border-[#1e293b] p-1 rounded-xl w-fit">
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

      {/* P&L */}
      {activeTab === 'pl' && (
        <Card>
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
                        onClick={() => repayLoan(loan.id, loan.remainingBalance)}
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

      {/* Expenses Breakdown */}
      {activeTab === 'expenses' && (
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

      {/* Loan Modal */}
      <Modal
        isOpen={showLoanModal}
        onClose={() => setShowLoanModal(false)}
        title="Take Aviation Financing Loan"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setShowLoanModal(false)}>Cancel</Button>
            <Button onClick={() => { takeLoan(loanAmount, selectedTerm.interestRate, selectedTerm.months); setShowLoanModal(false); }}>
              Confirm Loan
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
