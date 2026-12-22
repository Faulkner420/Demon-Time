import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BarChart3, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';

export interface AnalyticsOfferInput {
  id: string;
  name: string;
  category: 'crystals' | 'bundles' | 'supplies';
  priceUsd: number;
  compareAtUsd?: number;
  crystals?: number;
  bonusCrystals?: number;
  accent: string;
}

interface MarketAnalyticsProps {
  offers: AnalyticsOfferInput[];
  currencyCode: string;
  currencySymbol: string;
  currencyRate: number;
  onSelectOffer: (offerId: string) => void;
}

type Timeframe = '7D' | '30D' | '90D';
type TrendMetric = 'crystalsPerUnit' | 'demandIndex' | 'avgOrderValue';

interface TrendPoint {
  label: string;
  crystalsPerUnit: number;
  demandIndex: number;
  avgOrderValue: number;
}

function buildTrendSeries(timeframe: Timeframe, currencyRate: number): TrendPoint[] {
  const count = timeframe === '7D' ? 7 : timeframe === '30D' ? 12 : 12;
  const labels7 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const labels30 = ['W1', 'D4', 'D7', 'D10', 'D13', 'D16', 'D19', 'D22', 'D25', 'D27', 'D29', 'Now'];
  const labels90 = ['Jan', 'W3', 'W5', 'Feb', 'W8', 'W10', 'Mar', 'W12', 'W14', 'W16', 'W18', 'Now'];
  const labels = timeframe === '7D' ? labels7 : timeframe === '30D' ? labels30 : labels90;
  const seed = timeframe === '7D' ? 1.1 : timeframe === '30D' ? 2.4 : 3.9;

  return Array.from({ length: count }, (_, i) => {
    const t = i / Math.max(1, count - 1);
    const wave = Math.sin(i * 0.85 + seed) * 6 + Math.cos(i * 0.45 - seed) * 4;
    const baseRate = 112 + t * 28 + wave; // Crystals per $1 USD baseline
    const crystalsPerUnit = Number((baseRate / Math.max(0.2, currencyRate)).toFixed(1));
    const demandIndex = Math.round(58 + t * 34 + Math.sin(i * 1.1 + seed) * 9 + (i === count - 1 ? 8 : 0));
    const avgOrderValue = Number(((11.2 + t * 5.6 + Math.cos(i * 0.7 + seed) * 1.4) * currencyRate).toFixed(2));
    return {
      label: labels[i] ?? `P${i + 1}`,
      crystalsPerUnit,
      demandIndex,
      avgOrderValue,
    };
  });
}

function shortOfferName(name: string): string {
  return name
    .replace("Founder's Sovereign Pack", 'Founder')
    .replace('Sovereign Crystal Vault', 'Vault')
    .replace('Crystal War Chest', 'War Chest')
    .replace('Crystal Satchel', 'Satchel')
    .replace('Crystal Pouch', 'Pouch')
    .replace('Starter Vigil Bundle', 'Starter')
    .replace('Hourglass Season Pass', 'Season Pass')
    .replace("Master Smith's Crate", 'Smith Crate')
    .replace('Companion Spirit Feast', 'Spirit Feast')
    .replace('Grand Gem Reliquary', 'Reliquary');
}

const METRIC_META: Record<
  TrendMetric,
  { label: string; color: string; gradId: string; description: string }
> = {
  crystalsPerUnit: {
    label: 'Crystal Rate',
    color: '#38bdf8',
    gradId: 'dt-grad-crystals',
    description: 'Crystals per unit of currency',
  },
  demandIndex: {
    label: 'Demand Index',
    color: '#fbbf24',
    gradId: 'dt-grad-demand',
    description: 'Relative order volume (0–100)',
  },
  avgOrderValue: {
    label: 'Avg Order',
    color: '#34d399',
    gradId: 'dt-grad-aov',
    description: 'Average basket size',
  },
};

const CATEGORY_COLORS: Record<AnalyticsOfferInput['category'], { label: string; color: string }> = {
  crystals: { label: 'Crystal Packs', color: '#38bdf8' },
  bundles: { label: 'Bundles & Passes', color: '#fbbf24' },
  supplies: { label: 'Supplies & Gems', color: '#34d399' },
};

export function MarketAnalytics({
  offers,
  currencyCode,
  currencySymbol,
  currencyRate,
  onSelectOffer,
}: MarketAnalyticsProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('30D');
  const [metric, setMetric] = useState<TrendMetric>('crystalsPerUnit');
  const [activeCategoryIdx, setActiveCategoryIdx] = useState<number | null>(null);

  const trendData = useMemo(
    () => buildTrendSeries(timeframe, currencyRate),
    [timeframe, currencyRate]
  );

  const efficiencyData = useMemo(() => {
    return offers
      .filter((o) => (o.crystals ?? 0) > 0)
      .map((o) => {
        const localPrice = o.priceUsd * currencyRate;
        const basePerUnit = (o.crystals ?? 0) / Math.max(0.01, localPrice);
        const bonusPerUnit = (o.bonusCrystals ?? 0) / Math.max(0.01, localPrice);
        return {
          id: o.id,
          name: shortOfferName(o.name),
          fullName: o.name,
          base: Number(basePerUnit.toFixed(1)),
          bonus: Number(bonusPerUnit.toFixed(1)),
          total: Number((basePerUnit + bonusPerUnit).toFixed(1)),
          priceLabel: `${currencySymbol}${localPrice.toFixed(2)}`,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [offers, currencyRate, currencySymbol]);

  const categoryData = useMemo(() => {
    const totals: Record<AnalyticsOfferInput['category'], { count: number; valueUsd: number }> = {
      crystals: { count: 0, valueUsd: 0 },
      bundles: { count: 0, valueUsd: 0 },
      supplies: { count: 0, valueUsd: 0 },
    };
    for (const o of offers) {
      totals[o.category].count += 1;
      totals[o.category].valueUsd += o.priceUsd;
    }
    return (Object.keys(totals) as Array<AnalyticsOfferInput['category']>).map((key) => ({
      key,
      name: CATEGORY_COLORS[key].label,
      color: CATEGORY_COLORS[key].color,
      count: totals[key].count,
      value: Number((totals[key].valueUsd * currencyRate).toFixed(2)),
    }));
  }, [offers, currencyRate]);

  const bestPack = efficiencyData[0];
  const latest = trendData[trendData.length - 1];
  const first = trendData[0];
  const deltaPct = useMemo(() => {
    const startVal = first?.[metric] ?? 1;
    const endVal = latest?.[metric] ?? 1;
    return ((endVal - startVal) / Math.max(0.01, startVal)) * 100;
  }, [first, latest, metric]);

  const meta = METRIC_META[metric];
  const activeCat = activeCategoryIdx !== null ? categoryData[activeCategoryIdx] : null;

  return (
    <section
      aria-label="Market trend analytics"
      className="rounded-2xl border border-[#fbbf24]/25 overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.48)]"
      style={{
        background:
          'linear-gradient(165deg, rgba(16, 19, 25, 0.96) 0%, rgba(9, 13, 17, 0.98) 100%)',
      }}
    >
      {/* Header & Controls */}
      <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#fbbf24]/15 border border-[#fbbf24]/40 flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4 text-[#fbbf24]" />
          </div>
          <div>
            <h3 className="font-display text-lg font-extrabold text-[#fff5dc] leading-none">
              Market Value &amp; Trend Analytics
            </h3>
            <p className="text-[11px] text-[#b8ae99] mt-1">
              Live pack efficiency in {currencyCode} paired with illustrative {timeframe} market trend index
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/45 border border-white/[0.08]">
            {(Object.keys(METRIC_META) as TrendMetric[]).map((key) => {
              const active = metric === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMetric(key)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-all ${
                    active
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  style={active ? { color: METRIC_META[key].color } : undefined}
                >
                  {METRIC_META[key].label}
                </button>
              );
            })}
          </div>

          {/* Timeframe Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/45 border border-white/[0.08]">
            {(['7D', '30D', '90D'] as Timeframe[]).map((tf) => {
              const active = timeframe === tf;
              return (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono-nums font-bold cursor-pointer transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-[#1a1102]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tf}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-white/[0.08] divide-y lg:divide-y-0 divide-x divide-white/[0.06] bg-black/25">
        <div className="p-4">
          <div className="text-[10px] uppercase tracking-wider text-[#9c927d] font-semibold">
            {meta.label} ({timeframe})
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono-nums text-xl font-extrabold text-white">
              {metric === 'avgOrderValue'
                ? `${currencySymbol}${latest.avgOrderValue.toFixed(2)}`
                : latest[metric]}
            </span>
            <span
              className={`font-mono-nums text-[11px] font-bold ${
                deltaPct >= 0 ? 'text-[#34d399]' : 'text-rose-400'
              }`}
            >
              {deltaPct >= 0 ? '+' : ''}
              {deltaPct.toFixed(1)}%
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-[10px] uppercase tracking-wider text-[#9c927d] font-semibold">
            Best Crystal Rate
          </div>
          <div className="font-mono-nums text-xl font-extrabold text-[#38bdf8] mt-1">
            {bestPack ? `${bestPack.total} / ${currencySymbol}1` : '—'}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[10px] uppercase tracking-wider text-[#9c927d] font-semibold">
            Top Value Pack
          </div>
          <div className="font-display text-base font-bold text-[#fde68a] mt-1.5 truncate">
            {bestPack?.fullName ?? '—'}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[10px] uppercase tracking-wider text-[#9c927d] font-semibold">
            Active Store Offers
          </div>
          <div className="font-mono-nums text-xl font-extrabold text-[#34d399] mt-1">
            {offers.length} Packs
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Primary Area Trend Chart */}
        <div className="xl:col-span-7 rounded-xl p-4 bg-black/30 border border-white/[0.07]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f6e8c8]">
              <TrendingUp className="w-4 h-4" style={{ color: meta.color }} />
              <span>{meta.description}</span>
            </div>
            <span className="text-[10px] font-mono-nums text-[#9c927d]">Illustrative Index</span>
          </div>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id={meta.gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={meta.color} stopOpacity={0.42} />
                    <stop offset="95%" stopColor={meta.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0c1016',
                    border: `1px solid ${meta.color}66`,
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                  formatter={(value) => {
                    const num = Number(Array.isArray(value) ? value[0] : (value ?? 0));
                    if (metric === 'avgOrderValue') {
                      return [`${currencySymbol}${num.toFixed(2)}`, meta.label];
                    }
                    if (metric === 'crystalsPerUnit') {
                      return [`${num} Crystals/${currencySymbol}1`, meta.label];
                    }
                    return [`${num} / 100`, meta.label];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={metric}
                  stroke={meta.color}
                  strokeWidth={2.4}
                  fill={`url(#${meta.gradId})`}
                  activeDot={{ r: 5, fill: '#fff', stroke: meta.color, strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Mix Donut */}
        <div className="xl:col-span-5 rounded-xl p-4 bg-black/30 border border-white/[0.07] flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f6e8c8]">
              <PieChartIcon className="w-4 h-4 text-[#fbbf24]" />
              <span>Catalog Value Share ({currencyCode})</span>
            </div>
          </div>
          <div className="relative h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={4}
                  stroke="none"
                  onMouseEnter={(_, idx) => setActiveCategoryIdx(idx)}
                  onMouseLeave={() => setActiveCategoryIdx(null)}
                >
                  {categoryData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0c1016',
                    border: '1px solid rgba(251,191,36,0.45)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                  formatter={(value) => [
                    `${currencySymbol}${Number(Array.isArray(value) ? value[0] : (value ?? 0)).toFixed(2)}`,
                    'Catalog Sum',
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] uppercase tracking-wider text-[#9c927d]">
                {activeCat ? activeCat.name : 'Total Mix'}
              </span>
              <span className="font-mono-nums text-base font-extrabold text-[#fff5dc]">
                {activeCat
                  ? `${currencySymbol}${activeCat.value.toFixed(0)}`
                  : `${offers.length} Items`}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-[11px]">
            {categoryData.map((c) => (
              <div key={c.key} className="flex flex-col gap-0.5 min-w-0">
                <span className="flex items-center gap-1.5 text-[#dfd6c3] truncate">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                  <span className="truncate">{c.name.split(' ')[0]}</span>
                </span>
                <span className="font-mono-nums text-[#9c927d]">{c.count} offers</span>
              </div>
            ))}
          </div>
        </div>

        {/* Full-Width Pack Efficiency Stacked Bar Chart */}
        <div className="xl:col-span-12 rounded-xl p-4 bg-black/30 border border-white/[0.07]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f6e8c8]">
              <BarChart3 className="w-4 h-4 text-[#34d399]" />
              <span>Crystals per {currencySymbol}1 {currencyCode} (Base + Bonus)</span>
            </div>
            <span className="text-[11px] text-[#9c927d]">Click any bar to order that pack</span>
          </div>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={efficiencyData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                onClick={(state) => {
                  const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                  const row = idx >= 0 ? efficiencyData[idx] : undefined;
                  if (row) onSelectOffer(row.id);
                }}
              >
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#cbd5e1', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(251,191,36,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0c1016',
                    border: '1px solid rgba(56,189,248,0.45)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Bar
                  dataKey="base"
                  name={`Base / ${currencySymbol}1`}
                  stackId="val"
                  fill="#0ea5e9"
                  radius={[0, 0, 4, 4]}
                  className="cursor-pointer"
                />
                <Bar
                  dataKey="bonus"
                  name={`Bonus / ${currencySymbol}1`}
                  stackId="val"
                  fill="#fbbf24"
                  radius={[6, 6, 0, 0]}
                  className="cursor-pointer"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
