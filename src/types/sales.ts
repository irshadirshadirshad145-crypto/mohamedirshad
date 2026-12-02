export interface SalesRecord {
  id: string;
  date: string; // YYYY-MM-DD
  product: string;
  category: string;
  region: string;
  channel: string;
  salesRep: string;
  customer: string;
  units: number;
  unitPrice: number;
  revenue: number;
  cost: number;
  profit: number;
  discount: number; // 0 to 100 percentage
}

export type DatasetSource =
  | 'Sample'
  | 'CSV'
  | 'Excel'
  | 'SQL Dump'
  | 'JSON'
  | 'Database API';

export interface DatasetMeta {
  id: string;
  name: string;
  source: DatasetSource;
  importedAt: string;
  rowCount: number;
  hasEstimatedCost?: boolean;
}

export interface FilterState {
  dateStart: string;
  dateEnd: string;
  regions: string[];
  categories: string[];
  channels: string[];
  products: string[];
  salesReps: string[];
  search: string;
}

export type TimeGranularity = 'day' | 'week' | 'month' | 'quarter';

export type NavSection = 'overview' | 'products' | 'insights' | 'ledger';

export interface ColumnMapping {
  date: string;
  product: string;
  category: string;
  region: string;
  channel: string;
  salesRep: string;
  customer: string;
  units: string;
  unitPrice: string;
  revenue: string;
  cost: string;
  discount: string;
  id: string;
}

export interface KpiSummary {
  totalRevenue: number;
  totalProfit: number;
  grossMarginPct: number;
  totalOrders: number;
  totalUnits: number;
  averageOrderValue: number;
  avgUnitsPerOrder: number;
  avgDiscountPct: number;
  revenueDeltaPct: number | null;
  profitDeltaPct: number | null;
  ordersDeltaPct: number | null;
  aovDeltaPct: number | null;
  comparisonLabel: string;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  revenue: number;
  profit: number;
  cost: number;
  orders: number;
  units: number;
  marginPct: number;
  cumulativeRevenue: number;
}

export interface DimensionMetric {
  name: string;
  category?: string;
  revenue: number;
  profit: number;
  cost: number;
  marginPct: number;
  orders: number;
  units: number;
  aov: number;
  sharePct: number;
}

export interface BusinessInsight {
  id: string;
  domain: 'Concentration' | 'Momentum' | 'Margin' | 'Regional' | 'Channel' | 'Anomaly';
  tone: 'positive' | 'neutral' | 'warning';
  title: string;
  summary: string;
  metricLabel: string;
  metricValue: string;
  recommendation: string;
}
