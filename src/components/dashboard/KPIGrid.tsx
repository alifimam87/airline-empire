'use client';
// src/components/dashboard/KPIGrid.tsx
import { StatCard } from '../ui/StatCard';

interface KPI {
  label: string;
  value: string | number;
  change?: number;
  icon?: React.ReactNode;
  iconBg?: string;
  valueColor?: string;
}

interface KPIGridProps {
  kpis: KPI[];
}

export function KPIGrid({ kpis }: KPIGridProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
      {kpis.map((kpi) => (
        <StatCard
          key={kpi.label}
          label={kpi.label}
          value={kpi.value}
          change={kpi.change}
          icon={kpi.icon}
          iconBg={kpi.iconBg}
          valueColor={kpi.valueColor}
          size="sm"
        />
      ))}
    </div>
  );
}
