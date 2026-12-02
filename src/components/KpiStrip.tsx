import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { KpiSummary } from '../types/sales';
import { formatCurrency, formatNumber, formatPercent } from '../utils/analytics';

interface KpiStripProps {
  kpis: KpiSummary;
  hasEstimatedCost?: boolean;
}

function DeltaReadout({ value, suffix }: { value: number | null; suffix: string }) {
  if (value === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
        <Minus className="h-3 w-3" />
        <span>{suffix}</span>
      </span>
    );
  }
  const isPositive = value > 0.05;
  const isNegative = value < -0.05;

  const toneClass = isPositive
    ? 'text-emerald-700 dark:text-emerald-400'
    : isNegative
    ? 'text-red-700 dark:text-red-400'
    : 'text-slate-600 dark:text-slate-400';

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${toneClass}`}>
      {isPositive ? (
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
      ) : isNegative ? (
        <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Minus className="h-3.5 w-3.5 shrink-0" />
      )}
      <span className="font-mono tabular-nums">
        {value > 0 ? '+' : ''}
        {value.toFixed(1)}%
      </span>
      <span className="font-normal text-slate-500 dark:text-slate-400">{suffix}</span>
    </span>
  );
}

export function KpiStrip({ kpis, hasEstimatedCost }: KpiStripProps) {
  const items = [
    {
      label: 'Total Revenue',
      value: formatCurrency(kpis.totalRevenue),
      delta: kpis.revenueDeltaPct,
      deltaSuffix: kpis.comparisonLabel,
      secondary: `${formatNumber(kpis.totalOrders)} closed orders`,
    },
    {
      label: hasEstimatedCost ? 'Gross Profit (Est.)' : 'Gross Profit',
      value: formatCurrency(kpis.totalProfit),
      delta: kpis.profitDeltaPct,
      deltaSuffix: kpis.comparisonLabel,
      secondary: `${formatPercent(kpis.grossMarginPct)} gross margin`,
    },
    {
      label: 'Total Units Sold',
      value: formatNumber(kpis.totalUnits),
      delta: kpis.ordersDeltaPct,
      deltaSuffix: 'order volume',
      secondary: `${kpis.avgUnitsPerOrder.toFixed(1)} avg units / order`,
    },
    {
      label: 'Average Order Value',
      value: formatCurrency(kpis.averageOrderValue),
      delta: kpis.aovDeltaPct,
      deltaSuffix: kpis.comparisonLabel,
      secondary: `${formatPercent(kpis.avgDiscountPct)} avg discount`,
    },
  ];

  return (
    <section
      aria-label="Key Performance Indicators"
      className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 sm:divide-x xl:grid-cols-4 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
    >
      {items.map((item, idx) => (
        <div
          key={item.label}
          className={`flex flex-col justify-between px-5 py-4 ${
            idx >= 2 ? 'sm:border-t sm:border-slate-200 xl:border-t-0 dark:sm:border-slate-800' : ''
          }`}
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {item.label}
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
            {item.value}
          </div>
          <div className="mt-2.5 flex flex-col gap-0.5">
            <DeltaReadout value={item.delta} suffix={item.deltaSuffix} />
            <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {item.secondary}
            </span>
          </div>
        </div>
      ))}
    </section>
  );
}
