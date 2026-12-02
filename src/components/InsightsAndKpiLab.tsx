import React from 'react';
import { BusinessInsight, DimensionMetric, KpiSummary } from '../types/sales';
import { formatCurrency, formatNumber, formatPercent } from '../utils/analytics';

interface InsightsAndKpiLabProps {
  insights: BusinessInsight[];
  kpis: KpiSummary;
  products: DimensionMetric[];
}

export function InsightsAndKpiLab({ insights, kpis, products }: InsightsAndKpiLabProps) {
  const totalCost = Math.max(0, kpis.totalRevenue - kpis.totalProfit);
  const topQuartileCount = Math.max(1, Math.ceil(products.length * 0.25));
  const topQuartileRev = products
    .slice(0, topQuartileCount)
    .reduce((sum, p) => sum + p.revenue, 0);
  const concentrationPct = kpis.totalRevenue > 0 ? (topQuartileRev / kpis.totalRevenue) * 100 : 0;

  const formulas = [
    {
      name: '01. Net Revenue',
      formula: 'Σ (Units × Unit Price × (1 − Discount %))',
      liveCalculation: `${formatNumber(kpis.totalOrders)} orders across ${formatNumber(kpis.totalUnits)} units = ${formatCurrency(kpis.totalRevenue)}`,
      interpretation:
        'Measures top-line commercial demand after promotional discounts. Always track alongside Gross Margin to ensure growth is profitable.',
    },
    {
      name: '02. Gross Profit & Gross Margin %',
      formula: '((Total Revenue − Cost of Goods Sold) / Total Revenue) × 100',
      liveCalculation: `((${formatCurrency(kpis.totalRevenue)} − ${formatCurrency(totalCost)}) / ${formatCurrency(kpis.totalRevenue)}) × 100 = ${formatPercent(kpis.grossMarginPct)}`,
      interpretation:
        'Shows how many cents of every revenue dollar remain after direct product or delivery costs. Margin shifts often reveal channel mix or discounting pressure.',
    },
    {
      name: '03. Average Order Value (AOV)',
      formula: 'Total Revenue / Total Closed Orders',
      liveCalculation: `${formatCurrency(kpis.totalRevenue)} / ${formatNumber(kpis.totalOrders)} orders = ${formatCurrency(kpis.averageOrderValue)}`,
      interpretation:
        'Quantifies typical transaction size. Lifting AOV through product bundles or enterprise tiers grows revenue without increasing customer acquisition volume.',
    },
    {
      name: '04. Period-over-Period Momentum',
      formula: '((Current Period Revenue − Prior Period Revenue) / Prior Period Revenue) × 100',
      liveCalculation:
        kpis.revenueDeltaPct !== null
          ? `${kpis.comparisonLabel} = ${kpis.revenueDeltaPct >= 0 ? '+' : ''}${kpis.revenueDeltaPct.toFixed(1)}%`
          : 'Select a date range spanning at least 14 days to compare halves.',
      interpretation:
        'Normalizes growth into a relative rate so different quarters, regions, or product lines can be benchmarked fairly.',
    },
    {
      name: '05. Top-Quartile Revenue Concentration (Pareto)',
      formula: '(Revenue of Top 25% Products / Total Revenue) × 100',
      liveCalculation: `(${formatCurrency(topQuartileRev)} from top ${topQuartileCount} of ${products.length} products / ${formatCurrency(kpis.totalRevenue)}) × 100 = ${formatPercent(concentrationPct)}`,
      interpretation:
        'Identifies revenue dependency risk. Concentration above 65% signals strong hero products but also exposure if demand shifts.',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Automated Insights Section */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Automated Business Insights
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Deterministic statistical findings computed directly from your active filter slice. Adjust slicers above to test hypotheses across regions, categories, or quarters.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {insights.map((ins) => (
            <article
              key={ins.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {ins.domain} Analysis
                  </span>
                  <div className="text-right">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {ins.metricLabel}:{' '}
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        ins.tone === 'positive'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : ins.tone === 'warning'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {ins.metricValue}
                    </span>
                  </div>
                </div>

                <h3 className="mt-3.5 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {ins.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {ins.summary}
                </p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Recommended action:{' '}
                </span>
                {ins.recommendation}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Live KPI Formula Reference Lab */}
      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            KPI Formula Reference &amp; Live Math
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Every KPI in this workbench is calculated transparently below using your current filtered dataset.
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {formulas.map((item) => (
            <div
              key={item.name}
              className="grid grid-cols-1 gap-4 px-5 py-4 lg:grid-cols-12"
            >
              <div className="lg:col-span-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {item.interpretation}
                </p>
              </div>
              <div className="flex flex-col justify-center gap-1.5 lg:col-span-8">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Formula:{' '}
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {item.formula}
                  </span>
                </div>
                <div className="rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 tabular-nums dark:bg-slate-950 dark:text-slate-100">
                  {item.liveCalculation}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
