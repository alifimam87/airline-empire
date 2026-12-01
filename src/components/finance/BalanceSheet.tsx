'use client';
// src/components/finance/BalanceSheet.tsx
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { formatCurrency, cn } from '../../lib/utils';

interface BalanceSheetProps {
  cash: number;
  fleetBookValue: number;
  totalLoanDebt: number;
  monthlyNetProfit: number;
}

export default function BalanceSheet({
  cash,
  fleetBookValue,
  totalLoanDebt,
  monthlyNetProfit,
}: BalanceSheetProps) {
  const workingCapitalAssets = Math.max(0, Math.round(cash * 0.05));
  const totalAssets = Math.max(0, cash) + fleetBookValue + workingCapitalAssets;
  const shortTermPayables = Math.round(totalLoanDebt * 0.15);
  const longTermDebt = totalLoanDebt;
  const overdraftLiabilities = cash < 0 ? Math.abs(cash) : 0;
  const totalLiabilities = shortTermPayables + longTermDebt + overdraftLiabilities;
  const equity = totalAssets - totalLiabilities;

  const debtToEquity = equity > 0 ? (totalLiabilities / equity).toFixed(2) : 'N/A';
  const currentRatio = shortTermPayables + overdraftLiabilities > 0
    ? ((Math.max(0, cash) + workingCapitalAssets) / (shortTermPayables + overdraftLiabilities)).toFixed(2)
    : '∞';
  const roa = totalAssets > 0 ? (((monthlyNetProfit * 12) / totalAssets) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle>Assets</CardTitle></CardHeader>
          <CardBody className="space-y-2 text-sm">
            <div className="flex justify-between py-1.5 border-b border-[#1e293b]">
              <span className="text-slate-400">Cash & Equivalents</span>
              <span className="font-mono text-emerald-400">{formatCurrency(Math.max(0, cash), 'USD', true)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#1e293b]">
              <span className="text-slate-400">Prepaid Airport & Fuel Reserves</span>
              <span className="font-mono text-slate-200">{formatCurrency(workingCapitalAssets, 'USD', true)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#1e293b]">
              <span className="text-slate-400">Flight Equipment (Owned Book Value)</span>
              <span className="font-mono text-blue-400">{formatCurrency(fleetBookValue, 'USD', true)}</span>
            </div>
            <div className="flex justify-between pt-2 font-bold">
              <span className="text-slate-100">Total Assets</span>
              <span className="font-mono text-white">{formatCurrency(totalAssets, 'USD', true)}</span>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader><CardTitle>Liabilities & Equity</CardTitle></CardHeader>
          <CardBody className="space-y-2 text-sm">
            <div className="flex justify-between py-1.5 border-b border-[#1e293b]">
              <span className="text-slate-400">Short-Term Payables & Credit Line</span>
              <span className="font-mono text-amber-400">{formatCurrency(shortTermPayables + overdraftLiabilities, 'USD', true)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#1e293b]">
              <span className="text-slate-400">Long-Term Aviation Loans</span>
              <span className="font-mono text-red-400">{formatCurrency(longTermDebt, 'USD', true)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#1e293b]">
              <span className="text-slate-400">Shareholders&apos; Equity</span>
              <span className={cn('font-mono font-semibold', equity >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                {formatCurrency(equity, 'USD', true)}
              </span>
            </div>
            <div className="flex justify-between pt-2 font-bold">
              <span className="text-slate-100">Total Liabilities & Equity</span>
              <span className="font-mono text-white">{formatCurrency(totalAssets, 'USD', true)}</span>
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardBody className="p-4">
            <p className="text-xs text-slate-500">Debt-to-Equity Ratio</p>
            <p className="text-xl font-bold font-mono text-slate-100 mt-1">{debtToEquity}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="p-4">
            <p className="text-xs text-slate-500">Current Ratio</p>
            <p className="text-xl font-bold font-mono text-cyan-400 mt-1">{currentRatio}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="p-4">
            <p className="text-xs text-slate-500">Annualized ROA</p>
            <p className={cn('text-xl font-bold font-mono mt-1', Number(roa) >= 0 ? 'text-emerald-400' : 'text-red-400')}>
              {roa}%
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
