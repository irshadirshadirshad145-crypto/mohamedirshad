import {
  BusinessInsight,
  DimensionMetric,
  FilterState,
  KpiSummary,
  SalesRecord,
  TimeGranularity,
  TimeSeriesPoint,
} from '../types/sales';

export function getDateBounds(records: SalesRecord[]): { minDate: string; maxDate: string } {
  if (records.length === 0) return { minDate: '', maxDate: '' };
  let minDate = records[0].date;
  let maxDate = records[0].date;
  for (const r of records) {
    if (r.date < minDate) minDate = r.date;
    if (r.date > maxDate) maxDate = r.date;
  }
  return { minDate, maxDate };
}

export function createEmptyFilters(records: SalesRecord[]): FilterState {
  const { minDate, maxDate } = getDateBounds(records);
  return {
    dateStart: minDate,
    dateEnd: maxDate,
    regions: [],
    categories: [],
    channels: [],
    products: [],
    salesReps: [],
    search: '',
  };
}

export function getDistinctValues(records: SalesRecord[]) {
  const regions = new Set<string>();
  const categories = new Set<string>();
  const channels = new Set<string>();
  const products = new Set<string>();
  const salesReps = new Set<string>();

  for (const r of records) {
    regions.add(r.region);
    categories.add(r.category);
    channels.add(r.channel);
    products.add(r.product);
    salesReps.add(r.salesRep);
  }

  return {
    regions: Array.from(regions).sort(),
    categories: Array.from(categories).sort(),
    channels: Array.from(channels).sort(),
    products: Array.from(products).sort(),
    salesReps: Array.from(salesReps).sort(),
  };
}

export function applyFilters(records: SalesRecord[], filters: FilterState): SalesRecord[] {
  const q = filters.search.trim().toLowerCase();
  const hasRegions = filters.regions.length > 0;
  const hasCategories = filters.categories.length > 0;
  const hasChannels = filters.channels.length > 0;
  const hasProducts = filters.products.length > 0;
  const hasReps = filters.salesReps.length > 0;

  return records.filter((r) => {
    if (filters.dateStart && r.date < filters.dateStart) return false;
    if (filters.dateEnd && r.date > filters.dateEnd) return false;
    if (hasRegions && !filters.regions.includes(r.region)) return false;
    if (hasCategories && !filters.categories.includes(r.category)) return false;
    if (hasChannels && !filters.channels.includes(r.channel)) return false;
    if (hasProducts && !filters.products.includes(r.product)) return false;
    if (hasReps && !filters.salesReps.includes(r.salesRep)) return false;
    if (q) {
      const hay = `${r.id} ${r.product} ${r.category} ${r.region} ${r.channel} ${r.salesRep} ${r.customer}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function pctChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export function computeKpis(records: SalesRecord[]): KpiSummary {
  if (records.length === 0) {
    return {
      totalRevenue: 0,
      totalProfit: 0,
      grossMarginPct: 0,
      totalOrders: 0,
      totalUnits: 0,
      averageOrderValue: 0,
      avgUnitsPerOrder: 0,
      avgDiscountPct: 0,
      revenueDeltaPct: null,
      profitDeltaPct: null,
      ordersDeltaPct: null,
      aovDeltaPct: null,
      comparisonLabel: 'No comparison period',
    };
  }

  let totalRevenue = 0;
  let totalProfit = 0;
  let totalUnits = 0;
  let discountSum = 0;

  for (const r of records) {
    totalRevenue += r.revenue;
    totalProfit += r.profit;
    totalUnits += r.units;
    discountSum += r.discount;
  }

  const totalOrders = records.length;
  const grossMarginPct = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const avgUnitsPerOrder = totalOrders > 0 ? totalUnits / totalOrders : 0;
  const avgDiscountPct = totalOrders > 0 ? discountSum / totalOrders : 0;

  // Split chronologically at midpoint of selected date span for authentic period-over-period delta
  const { minDate, maxDate } = getDateBounds(records);
  const startMs = new Date(`${minDate}T00:00:00Z`).getTime();
  const endMs = new Date(`${maxDate}T00:00:00Z`).getTime();
  const spanDays = Math.round((endMs - startMs) / 86400000);

  let revenueDeltaPct: number | null = null;
  let profitDeltaPct: number | null = null;
  let ordersDeltaPct: number | null = null;
  let aovDeltaPct: number | null = null;
  let comparisonLabel = 'Single-day slice';

  if (spanDays >= 14) {
    const midMs = startMs + (endMs - startMs) / 2;
    const midDate = new Date(midMs).toISOString().slice(0, 10);

    let firstRev = 0;
    let secondRev = 0;
    let firstProf = 0;
    let secondProf = 0;
    let firstOrders = 0;
    let secondOrders = 0;

    for (const r of records) {
      if (r.date <= midDate) {
        firstRev += r.revenue;
        firstProf += r.profit;
        firstOrders += 1;
      } else {
        secondRev += r.revenue;
        secondProf += r.profit;
        secondOrders += 1;
      }
    }

    if (firstOrders > 0 && secondOrders > 0) {
      revenueDeltaPct = pctChange(secondRev, firstRev);
      profitDeltaPct = pctChange(secondProf, firstProf);
      ordersDeltaPct = pctChange(secondOrders, firstOrders);
      aovDeltaPct = pctChange(secondRev / secondOrders, firstRev / firstOrders);
      comparisonLabel = '2nd half vs 1st half';
    }
  }

  return {
    totalRevenue,
    totalProfit,
    grossMarginPct,
    totalOrders,
    totalUnits,
    averageOrderValue,
    avgUnitsPerOrder,
    avgDiscountPct,
    revenueDeltaPct,
    profitDeltaPct,
    ordersDeltaPct,
    aovDeltaPct,
    comparisonLabel,
  };
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getBucketKeyAndLabel(dateStr: string, granularity: TimeGranularity): { key: string; label: string } {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);

  if (granularity === 'day') {
    return { key: dateStr, label: `${MONTH_SHORT[m - 1]} ${d}` };
  }
  if (granularity === 'week') {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayOfWeek = dt.getUTCDay() || 7; // Mon=1..Sun=7
    dt.setUTCDate(dt.getUTCDate() - dayOfWeek + 1);
    const weekStart = dt.toISOString().slice(0, 10);
    const [, wm, wd] = weekStart.split('-');
    return { key: weekStart, label: `Wk ${MONTH_SHORT[Number(wm) - 1]} ${Number(wd)}` };
  }
  if (granularity === 'quarter') {
    const q = Math.ceil(m / 3);
    return { key: `${y}-Q${q}`, label: `Q${q} ${y}` };
  }
  // month
  return { key: `${yStr}-${mStr}`, label: `${MONTH_SHORT[m - 1]} ${yStr.slice(2)}` };
}

export function computeTimeSeries(
  records: SalesRecord[],
  granularity: TimeGranularity
): TimeSeriesPoint[] {
  const map = new Map<
    string,
    { key: string; label: string; revenue: number; profit: number; cost: number; orders: number; units: number }
  >();

  for (const r of records) {
    const { key, label } = getBucketKeyAndLabel(r.date, granularity);
    const existing = map.get(key);
    if (existing) {
      existing.revenue += r.revenue;
      existing.profit += r.profit;
      existing.cost += r.cost;
      existing.orders += 1;
      existing.units += r.units;
    } else {
      map.set(key, {
        key,
        label,
        revenue: r.revenue,
        profit: r.profit,
        cost: r.cost,
        orders: 1,
        units: r.units,
      });
    }
  }

  const sorted = Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  let running = 0;

  return sorted.map((p) => {
    running += p.revenue;
    return {
      key: p.key,
      label: p.label,
      revenue: Math.round(p.revenue * 100) / 100,
      profit: Math.round(p.profit * 100) / 100,
      cost: Math.round(p.cost * 100) / 100,
      orders: p.orders,
      units: p.units,
      marginPct: p.revenue > 0 ? Math.round((p.profit / p.revenue) * 1000) / 10 : 0,
      cumulativeRevenue: Math.round(running * 100) / 100,
    };
  });
}

export function computeDimensionBreakdown(
  records: SalesRecord[],
  dimension: 'product' | 'category' | 'region' | 'channel' | 'salesRep' | 'customer'
): DimensionMetric[] {
  const totalRevenue = records.reduce((s, r) => s + r.revenue, 0);
  const map = new Map<
    string,
    { name: string; category?: string; revenue: number; profit: number; cost: number; orders: number; units: number }
  >();

  for (const r of records) {
    const key = r[dimension];
    const existing = map.get(key);
    if (existing) {
      existing.revenue += r.revenue;
      existing.profit += r.profit;
      existing.cost += r.cost;
      existing.orders += 1;
      existing.units += r.units;
    } else {
      map.set(key, {
        name: key,
        category: dimension === 'product' ? r.category : undefined,
        revenue: r.revenue,
        profit: r.profit,
        cost: r.cost,
        orders: 1,
        units: r.units,
      });
    }
  }

  return Array.from(map.values())
    .map((m) => ({
      name: m.name,
      category: m.category,
      revenue: Math.round(m.revenue * 100) / 100,
      profit: Math.round(m.profit * 100) / 100,
      cost: Math.round(m.cost * 100) / 100,
      marginPct: m.revenue > 0 ? Math.round((m.profit / m.revenue) * 1000) / 10 : 0,
      orders: m.orders,
      units: m.units,
      aov: m.orders > 0 ? Math.round((m.revenue / m.orders) * 100) / 100 : 0,
      sharePct: totalRevenue > 0 ? Math.round((m.revenue / totalRevenue) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

export interface CrossTabResult {
  rows: string[];
  cols: string[];
  cells: Record<string, Record<string, { revenue: number; marginPct: number; orders: number }>>;
  maxRevenue: number;
}

export function computeCrossTab(
  records: SalesRecord[],
  rowDim: 'category' | 'region',
  colDim: 'channel' | 'region' | 'category'
): CrossTabResult {
  const rowSet = new Set<string>();
  const colSet = new Set<string>();
  const raw: Record<string, Record<string, { revenue: number; profit: number; orders: number }>> = {};

  for (const r of records) {
    const rk = r[rowDim];
    const ck = r[colDim];
    rowSet.add(rk);
    colSet.add(ck);
    if (!raw[rk]) raw[rk] = {};
    if (!raw[rk][ck]) raw[rk][ck] = { revenue: 0, profit: 0, orders: 0 };
    raw[rk][ck].revenue += r.revenue;
    raw[rk][ck].profit += r.profit;
    raw[rk][ck].orders += 1;
  }

  const rows = Array.from(rowSet).sort();
  const cols = Array.from(colSet).sort();
  const cells: CrossTabResult['cells'] = {};
  let maxRevenue = 0;

  for (const rk of rows) {
    cells[rk] = {};
    for (const ck of cols) {
      const entry = raw[rk]?.[ck] ?? { revenue: 0, profit: 0, orders: 0 };
      if (entry.revenue > maxRevenue) maxRevenue = entry.revenue;
      cells[rk][ck] = {
        revenue: Math.round(entry.revenue * 100) / 100,
        marginPct: entry.revenue > 0 ? Math.round((entry.profit / entry.revenue) * 1000) / 10 : 0,
        orders: entry.orders,
      };
    }
  }

  return { rows, cols, cells, maxRevenue };
}

export function generateBusinessInsights(
  records: SalesRecord[],
  kpis: KpiSummary
): BusinessInsight[] {
  if (records.length === 0) return [];

  const insights: BusinessInsight[] = [];
  const products = computeDimensionBreakdown(records, 'product');
  const categories = computeDimensionBreakdown(records, 'category');
  const regions = computeDimensionBreakdown(records, 'region');
  const channels = computeDimensionBreakdown(records, 'channel');
  const monthly = computeTimeSeries(records, 'month');

  // 1. Pareto Concentration Analysis
  if (products.length >= 2) {
    const topCount = Math.max(1, Math.ceil(products.length * 0.25));
    const topRev = products.slice(0, topCount).reduce((s, p) => s + p.revenue, 0);
    const share = kpis.totalRevenue > 0 ? (topRev / kpis.totalRevenue) * 100 : 0;
    const leader = products[0];
    insights.push({
      id: 'pareto-concentration',
      domain: 'Concentration',
      tone: share > 65 ? 'warning' : 'neutral',
      title: `Top ${topCount} product${topCount > 1 ? 's' : ''} generate ${share.toFixed(1)}% of total revenue`,
      summary: `${leader.name} leads all products with ${formatCurrency(leader.revenue)} (${leader.sharePct.toFixed(1)}% share) at a ${leader.marginPct.toFixed(1)}% gross margin across ${leader.orders} orders.`,
      metricLabel: 'Top-quartile share',
      metricValue: `${share.toFixed(1)}%`,
      recommendation:
        share > 60
          ? 'Revenue is heavily concentrated in top SKUs; evaluate cross-sell bundles to diversify mid-tier products.'
          : 'Product mix is well balanced across the catalog; prioritize inventory and sales capacity on top-margin leaders.',
    });
  }

  // 2. Period Momentum / Seasonality
  if (monthly.length >= 2) {
    const peak = [...monthly].sort((a, b) => b.revenue - a.revenue)[0];
    const trough = [...monthly].sort((a, b) => a.revenue - b.revenue)[0];
    const spreadRatio = trough.revenue > 0 ? peak.revenue / trough.revenue : 1;
    const delta = kpis.revenueDeltaPct;

    insights.push({
      id: 'revenue-momentum',
      domain: 'Momentum',
      tone: delta !== null ? (delta >= 5 ? 'positive' : delta <= -5 ? 'warning' : 'neutral') : 'neutral',
      title:
        delta !== null
          ? `Second-half revenue ${delta >= 0 ? 'expanded' : 'contracted'} ${Math.abs(delta).toFixed(1)}%`
          : `Peak demand recorded in ${peak.label}`,
      summary: `${peak.label} was the highest-grossing month at ${formatCurrency(peak.revenue)} (${peak.orders} orders), ${spreadRatio.toFixed(1)}x above the slowest month (${trough.label} at ${formatCurrency(trough.revenue)}).`,
      metricLabel: delta !== null ? 'Period delta' : 'Peak month',
      metricValue: delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%` : formatCompactCurrency(peak.revenue),
      recommendation:
        spreadRatio > 1.8
          ? `Strong seasonal variance detected around ${peak.label}; align quota pacing and promotional spend ahead of peak quarters.`
          : 'Monthly revenue cadence is relatively steady; focus on lifting average order value across all periods.',
    });
  }

  // 3. Category Margin Efficiency
  if (categories.length >= 2) {
    const byMargin = [...categories].sort((a, b) => b.marginPct - a.marginPct);
    const highestMargin = byMargin[0];
    const lowestMargin = byMargin[byMargin.length - 1];
    const gap = highestMargin.marginPct - lowestMargin.marginPct;

    insights.push({
      id: 'margin-efficiency',
      domain: 'Margin',
      tone: gap > 20 ? 'positive' : 'neutral',
      title: `${highestMargin.name} leads profitability at ${highestMargin.marginPct.toFixed(1)}% margin`,
      summary: `There is a ${gap.toFixed(1)} percentage-point gross margin spread between ${highestMargin.name} (${formatCurrency(highestMargin.profit)} profit) and ${lowestMargin.name} (${lowestMargin.marginPct.toFixed(1)}% margin).`,
      metricLabel: 'Margin spread',
      metricValue: `+${gap.toFixed(1)} pts`,
      recommendation: `Shifting even 5% of volume toward ${highestMargin.name} or reviewing unit costs in ${lowestMargin.name} will materially lift blended gross profit.`,
    });
  }

  // 4. Regional Yield & AOV
  if (regions.length >= 2) {
    const topRegion = regions[0];
    const byAov = [...regions].sort((a, b) => b.aov - a.aov);
    const bestAovRegion = byAov[0];
    const lowestAovRegion = byAov[byAov.length - 1];

    insights.push({
      id: 'regional-yield',
      domain: 'Regional',
      tone: 'neutral',
      title: `${topRegion.name} drives ${topRegion.sharePct.toFixed(1)}% of total sales`,
      summary: `${bestAovRegion.name} achieves the highest average order value at ${formatCurrency(bestAovRegion.aov)}, compared to ${formatCurrency(lowestAovRegion.aov)} in ${lowestAovRegion.name}.`,
      metricLabel: 'Top regional AOV',
      metricValue: formatCurrency(bestAovRegion.aov),
      recommendation: `Audit deal packaging and enterprise pricing tiers from ${bestAovRegion.name} to replicate larger basket sizes in ${lowestAovRegion.name}.`,
    });
  }

  // 5. Channel Mix & Economics
  if (channels.length >= 2) {
    const topChannel = channels[0];
    const bestMarginChannel = [...channels].sort((a, b) => b.marginPct - a.marginPct)[0];

    insights.push({
      id: 'channel-economics',
      domain: 'Channel',
      tone: bestMarginChannel.name === topChannel.name ? 'positive' : 'neutral',
      title: `${topChannel.name} accounts for ${topChannel.sharePct.toFixed(1)}% of bookings`,
      summary:
        bestMarginChannel.name === topChannel.name
          ? `${topChannel.name} is both the largest volume driver (${formatCurrency(topChannel.revenue)}) and the highest-margin channel (${topChannel.marginPct.toFixed(1)}%).`
          : `While ${topChannel.name} leads top-line volume (${formatCurrency(topChannel.revenue)}), ${bestMarginChannel.name} delivers stronger net efficiency at ${bestMarginChannel.marginPct.toFixed(1)}% margin.`,
      metricLabel: `${bestMarginChannel.name} margin`,
      metricValue: `${bestMarginChannel.marginPct.toFixed(1)}%`,
      recommendation:
        bestMarginChannel.name === topChannel.name
          ? `Continue investing acquisition budget into ${topChannel.name} while monitoring partner discount leakage.`
          : `Test steering renewal and repeat orders into ${bestMarginChannel.name} to recapture channel margin.`,
    });
  }

  // 6. Statistical Outlier / Anomaly Detection (Monthly Z-Score)
  if (monthly.length >= 4) {
    const mean = monthly.reduce((s, m) => s + m.revenue, 0) / monthly.length;
    const variance = monthly.reduce((s, m) => s + Math.pow(m.revenue - mean, 2), 0) / monthly.length;
    const std = Math.sqrt(variance);

    if (std > 0) {
      const scored = monthly
        .map((m) => ({ ...m, z: (m.revenue - mean) / std }))
        .sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
      const extreme = scored[0];
      const isSignificant = Math.abs(extreme.z) >= 1.45;

      insights.push({
        id: 'statistical-anomaly',
        domain: 'Anomaly',
        tone: isSignificant ? (extreme.z > 0 ? 'positive' : 'warning') : 'neutral',
        title: isSignificant
          ? `${extreme.label} revenue deviated ${extreme.z > 0 ? 'above' : 'below'} baseline (${extreme.z > 0 ? '+' : ''}${extreme.z.toFixed(1)}σ)`
          : 'Monthly revenue remained within normal variance bands',
        summary: isSignificant
          ? `${extreme.label} closed at ${formatCurrency(extreme.revenue)} against a monthly average of ${formatCurrency(mean)} (standard deviation ${formatCurrency(std)}).`
          : `All ${monthly.length} active months stayed within ±1.45 standard deviations of the ${formatCurrency(mean)} monthly mean.`,
        metricLabel: 'Peak z-score',
        metricValue: `${extreme.z >= 0 ? '+' : ''}${extreme.z.toFixed(2)}σ`,
        recommendation: isSignificant
          ? `Inspect individual orders in ${extreme.label} via the Data Ledger to separate repeatable demand from one-off bulk contracts.`
          : 'Predictable monthly variance supports high-confidence rolling revenue forecasting.',
      });
    }
  }

  return insights;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(value);
}

export function formatCurrencyExact(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompactCurrency(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `$${(value / 1_000).toFixed(1)}K`;
  }
  return `$${value.toFixed(0)}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}
