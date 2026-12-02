import { DatasetMeta, SalesRecord } from '../types/sales';

// Deterministic PRNG (Mulberry32) so sample datasets are reproducible and crisp
function createSeededRandom(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(items: { item: T; weight: number }[], rand: () => number): T {
  const total = items.reduce((sum, x) => sum + x.weight, 0);
  let r = rand() * total;
  for (const entry of items) {
    r -= entry.weight;
    if (r <= 0) return entry.item;
  }
  return items[items.length - 1].item;
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

interface ProductSpec {
  name: string;
  category: string;
  basePrice: number;
  costRatio: number;
  weight: number;
}

function generateDataset(config: {
  seed: number;
  count: number;
  idPrefix: string;
  year: number;
  products: ProductSpec[];
  regions: { item: string; weight: number; priceMult: number }[];
  channels: { item: string; weight: number; marginAdj: number }[];
  reps: string[];
  customers: string[];
  monthlySeasonality: number[]; // length 12
}): SalesRecord[] {
  const rand = createSeededRandom(config.seed);
  const records: SalesRecord[] = [];
  const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  // Build weighted month slots from seasonality
  const monthWeights = config.monthlySeasonality.map((w, idx) => ({ item: idx, weight: w }));

  for (let i = 0; i < config.count; i++) {
    const monthIdx = pickWeighted(monthWeights, rand);
    const day = 1 + Math.floor(rand() * daysInMonth[monthIdx]);
    const date = `${config.year}-${pad2(monthIdx + 1)}-${pad2(day)}`;

    const product = pickWeighted(
      config.products.map((p) => ({ item: p, weight: p.weight })),
      rand
    );
    const regionObj = pickWeighted(
      config.regions.map((r) => ({ item: r, weight: r.weight })),
      rand
    );
    const channelObj = pickWeighted(
      config.channels.map((c) => ({ item: c, weight: c.weight })),
      rand
    );

    const rep = config.reps[Math.floor(rand() * config.reps.length)];
    const customer = config.customers[Math.floor(rand() * config.customers.length)];

    // Units skewed realistically (mostly 1-8, occasional enterprise batch orders)
    const isBulk = rand() > 0.87;
    const units = isBulk ? 10 + Math.floor(rand() * 24) : 1 + Math.floor(rand() * 7);

    // Slight growth drift across the year (+14% from Jan to Dec)
    const growthMult = 0.94 + (monthIdx / 11) * 0.16;
    const priceJitter = 0.96 + rand() * 0.08;
    const unitPrice = Math.round(product.basePrice * regionObj.priceMult * growthMult * priceJitter * 100) / 100;

    // Discount varies by channel and order size
    const rawDiscount = isBulk ? 8 + rand() * 10 : rand() > 0.65 ? 2 + rand() * 6 : 0;
    const discount = Math.round(rawDiscount * 10) / 10;

    const grossRevenue = units * unitPrice;
    const revenue = Math.round(grossRevenue * (1 - discount / 100) * 100) / 100;

    const effectiveCostRatio = Math.min(0.88, Math.max(0.18, product.costRatio + channelObj.marginAdj + (rand() - 0.5) * 0.04));
    const cost = Math.round(revenue * effectiveCostRatio * 100) / 100;
    const profit = Math.round((revenue - cost) * 100) / 100;

    records.push({
      id: `${config.idPrefix}-${String(10001 + i)}`,
      date,
      product: product.name,
      category: product.category,
      region: regionObj.item,
      channel: channelObj.item,
      salesRep: rep,
      customer,
      units,
      unitPrice,
      revenue,
      cost,
      profit,
      discount,
    });
  }

  return records.sort((a, b) => a.date.localeCompare(b.date));
}

export interface SampleDatasetBundle {
  meta: DatasetMeta;
  description: string;
  tableName: string;
  records: SalesRecord[];
}

export const SAMPLE_DATASETS: SampleDatasetBundle[] = [
  {
    meta: {
      id: 'enterprise-tech-2026',
      name: 'Enterprise Hardware & Cloud FY2026',
      source: 'Sample',
      importedAt: '2026-12-01',
      rowCount: 380,
    },
    description: 'B2B infrastructure, edge hardware, software licenses, and managed support across 4 global regions.',
    tableName: 'enterprise_sales_fy2026',
    records: generateDataset({
      seed: 202601,
      count: 380,
      idPrefix: 'ENT',
      year: 2026,
      products: [
        { name: 'RackScale Compute Node X4', category: 'Core Infrastructure', basePrice: 4850, costRatio: 0.54, weight: 16 },
        { name: 'VaultCore NVMe Array 64TB', category: 'Core Infrastructure', basePrice: 6200, costRatio: 0.58, weight: 11 },
        { name: 'NetFabric 100G Switch', category: 'Core Infrastructure', basePrice: 2950, costRatio: 0.52, weight: 12 },
        { name: 'StrataOS Enterprise License', category: 'Enterprise Software', basePrice: 3400, costRatio: 0.21, weight: 18 },
        { name: 'TelemetryIQ Analytics Suite', category: 'Enterprise Software', basePrice: 2150, costRatio: 0.24, weight: 15 },
        { name: 'ZeroTrust Identity Gateway', category: 'Enterprise Software', basePrice: 1890, costRatio: 0.26, weight: 11 },
        { name: 'FieldPulse Industrial Sensor', category: 'Edge Hardware', basePrice: 680, costRatio: 0.61, weight: 14 },
        { name: 'EdgeLink LTE Router Pro', category: 'Edge Hardware', basePrice: 920, costRatio: 0.63, weight: 10 },
        { name: 'ThermalGrid Monitor Kit', category: 'Edge Hardware', basePrice: 1240, costRatio: 0.59, weight: 8 },
        { name: '24/7 Dedicated SLA Retainer', category: 'Managed Services', basePrice: 2600, costRatio: 0.36, weight: 10 },
        { name: 'Cloud Migration Audit Pack', category: 'Managed Services', basePrice: 4100, costRatio: 0.42, weight: 7 },
        { name: 'Quarterly Security Compliance', category: 'Managed Services', basePrice: 1750, costRatio: 0.34, weight: 8 },
      ],
      regions: [
        { item: 'North America', weight: 40, priceMult: 1.06 },
        { item: 'Europe', weight: 29, priceMult: 1.02 },
        { item: 'Asia-Pacific', weight: 21, priceMult: 0.96 },
        { item: 'Latin America', weight: 10, priceMult: 0.9 },
      ],
      channels: [
        { item: 'Direct Sales', weight: 42, marginAdj: -0.03 },
        { item: 'Partner Reseller', weight: 28, marginAdj: 0.06 },
        { item: 'Self-Serve Portal', weight: 18, marginAdj: -0.05 },
        { item: 'Cloud Marketplace', weight: 12, marginAdj: 0.04 },
      ],
      reps: [
        'Hannah Lin',
        'Marcus Vance',
        'Priya Nair',
        'David Okafor',
        'Elena Rostova',
        'Claire Dubois',
        'Tomas Herrera',
        'Kenji Sato',
      ],
      customers: [
        'Northstar Logistics',
        'Meridian Health Systems',
        'Vanguard Manufacturing',
        'Helios Energy Corp',
        'Clearwater Financial',
        'Atlas Aerospace',
        'Redwood Retail Group',
        'Nordic Freight Lines',
        'Solstice Pharma',
        'Pacific Telecom',
        'Crestview Media',
        'Aegis Defense Tech',
      ],
      monthlySeasonality: [0.76, 0.8, 0.98, 0.88, 0.92, 1.08, 0.86, 0.9, 1.12, 1.05, 1.18, 1.42],
    }),
  },
  {
    meta: {
      id: 'omnichannel-retail-2026',
      name: 'Omnichannel Consumer Retail FY2026',
      source: 'Sample',
      importedAt: '2026-12-01',
      rowCount: 340,
    },
    description: 'Direct-to-consumer and wholesale sales across acoustic gear, home workspace furniture, and travel essentials.',
    tableName: 'retail_omnichannel_fy2026',
    records: generateDataset({
      seed: 202609,
      count: 340,
      idPrefix: 'RTL',
      year: 2026,
      products: [
        { name: 'StudioLine ANC Headphones', category: 'Audio & Acoustics', basePrice: 349, costRatio: 0.48, weight: 18 },
        { name: 'MonoBlock Bookshelf Speaker', category: 'Audio & Acoustics', basePrice: 520, costRatio: 0.53, weight: 12 },
        { name: 'PocketDAC Studio Interface', category: 'Audio & Acoustics', basePrice: 189, costRatio: 0.44, weight: 10 },
        { name: 'PosturePro Standing Desk', category: 'Workspace Furniture', basePrice: 890, costRatio: 0.56, weight: 15 },
        { name: 'MeshForm Task Chair', category: 'Workspace Furniture', basePrice: 640, costRatio: 0.52, weight: 14 },
        { name: 'Walnut Monitor Riser', category: 'Workspace Furniture', basePrice: 165, costRatio: 0.39, weight: 11 },
        { name: 'AeroShell Carry-On 42L', category: 'Travel Gear', basePrice: 310, costRatio: 0.46, weight: 15 },
        { name: 'WeatherGuard Tech Pack', category: 'Travel Gear', basePrice: 195, costRatio: 0.41, weight: 14 },
        { name: 'Modular Cable Folio', category: 'Travel Gear', basePrice: 68, costRatio: 0.31, weight: 12 },
        { name: 'Halo Task Lamp Brass', category: 'Lighting', basePrice: 245, costRatio: 0.45, weight: 11 },
        { name: 'Linear Desk Bar LED', category: 'Lighting', basePrice: 135, costRatio: 0.38, weight: 10 },
      ],
      regions: [
        { item: 'United States', weight: 46, priceMult: 1.0 },
        { item: 'United Kingdom', weight: 20, priceMult: 1.04 },
        { item: 'DACH Europe', weight: 19, priceMult: 1.03 },
        { item: 'Australia & NZ', weight: 15, priceMult: 0.98 },
      ],
      channels: [
        { item: 'Online Store', weight: 45, marginAdj: -0.04 },
        { item: 'Flagship Retail', weight: 22, marginAdj: 0.03 },
        { item: 'Wholesale Partners', weight: 20, marginAdj: 0.11 },
        { item: 'Mobile App', weight: 13, marginAdj: -0.06 },
      ],
      reps: [
        'Amelia Brooks',
        'Liam Chen',
        'Sofia Lindqvist',
        'Noah Patel',
        'Grace Kim',
        'Owen Gallagher',
      ],
      customers: [
        'Direct Consumer Batch',
        'Urban Living Collective',
        'DesignDistrict Retailers',
        'Nordic Home Furnishings',
        'Apex Workspace Outfitters',
        'Harbor Dept Stores',
        'Studio Loft Partners',
        'Metro Boutique Group',
      ],
      monthlySeasonality: [0.82, 0.74, 0.86, 0.92, 0.96, 1.02, 0.94, 1.05, 1.0, 1.08, 1.48, 1.62],
    }),
  },
  {
    meta: {
      id: 'b2b-saas-ledger-2026',
      name: 'B2B SaaS Subscriptions Ledger FY2026',
      source: 'Sample',
      importedAt: '2026-12-01',
      rowCount: 280,
    },
    description: 'Recurring SaaS plan bookings, seat expansions, API consumption overages, and onboarding engagements.',
    tableName: 'saas_subscriptions_fy2026',
    records: generateDataset({
      seed: 202677,
      count: 280,
      idPrefix: 'SAS',
      year: 2026,
      products: [
        { name: 'Enterprise Annual Plan', category: 'Core Subscriptions', basePrice: 12000, costRatio: 0.16, weight: 15 },
        { name: 'Growth Annual Plan', category: 'Core Subscriptions', basePrice: 4200, costRatio: 0.19, weight: 22 },
        { name: 'Team Monthly Plan', category: 'Core Subscriptions', basePrice: 1150, costRatio: 0.22, weight: 20 },
        { name: 'Seat Expansion Pack (25)', category: 'Expansion', basePrice: 2400, costRatio: 0.14, weight: 16 },
        { name: 'Dedicated SSO & Audit Add-on', category: 'Expansion', basePrice: 1800, costRatio: 0.15, weight: 12 },
        { name: 'API High-Volume Tier', category: 'Usage & Overages', basePrice: 1650, costRatio: 0.31, weight: 13 },
        { name: 'Data Warehouse Sync Credits', category: 'Usage & Overages', basePrice: 980, costRatio: 0.28, weight: 11 },
        { name: 'White-Glove Onboarding', category: 'Professional Services', basePrice: 5500, costRatio: 0.54, weight: 9 },
        { name: 'Custom ERP Integration', category: 'Professional Services', basePrice: 8200, costRatio: 0.58, weight: 6 },
      ],
      regions: [
        { item: 'North America', weight: 52, priceMult: 1.05 },
        { item: 'EMEA', weight: 30, priceMult: 1.0 },
        { item: 'APAC', weight: 18, priceMult: 0.94 },
      ],
      channels: [
        { item: 'Inbound Self-Serve', weight: 38, marginAdj: -0.02 },
        { item: 'Enterprise AE', weight: 36, marginAdj: 0.01 },
        { item: 'Solutions Partner', weight: 16, marginAdj: 0.07 },
        { item: 'Referral Network', weight: 10, marginAdj: 0.02 },
      ],
      reps: [
        'Rachel Meyer',
        'Daniel Park',
        'Maya Al-Mansoor',
        'Lucas Oliveira',
        'Chloe Bennett',
      ],
      customers: [
        'Stratos Robotics',
        'Kestrel BioLabs',
        'FinBridge Holdings',
        'Veridian Cloud',
        'Cobalt Logistics',
        'Juniper Commerce',
        'Keystone Ventures',
        'Summit Healthcare',
        'SignalPath Media',
      ],
      monthlySeasonality: [0.88, 0.91, 1.12, 0.94, 0.98, 1.16, 0.95, 0.99, 1.18, 1.06, 1.14, 1.35],
    }),
  },
];

export function buildSampleSqlDump(records: SalesRecord[], tableName = 'sales_transactions'): string {
  const sample = records.slice(0, 60);
  const lines = [
    `-- RevLedger SQL Export (${tableName})`,
    `-- Rows: ${sample.length}`,
    '',
  ];
  for (const r of sample) {
    const esc = (s: string) => s.replace(/'/g, "''");
    lines.push(
      `INSERT INTO ${tableName} (order_id, order_date, product, category, region, channel, sales_rep, customer, units, unit_price, revenue, cost, discount) VALUES ('${esc(r.id)}', '${r.date}', '${esc(r.product)}', '${esc(r.category)}', '${esc(r.region)}', '${esc(r.channel)}', '${esc(r.salesRep)}', '${esc(r.customer)}', ${r.units}, ${r.unitPrice}, ${r.revenue}, ${r.cost}, ${r.discount});`
    );
  }
  return lines.join('\n');
}
