import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Clock,
  Coins,
  Copy,
  Crown,
  Diamond,
  ExternalLink,
  Gem,
  Hammer,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { getTimeUntilDailyReset } from '../game/gearSystem';
import type { PersistentSave } from '../game/types';
import { MarketAnalytics } from './MarketAnalytics';
import heroBannerImg from '../assets/images/loading_hourglass_sanctum_sand_1797862808144.jpg';

const DISCORD_MARKET_URL = 'https://discord.gg/rnPNbWQfB4';

type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD';
type MarketCategory = 'all' | 'crystals' | 'bundles' | 'supplies';

interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  rate: number;
  label: string;
}

const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  USD: { code: 'USD', symbol: '$', rate: 1, label: 'USD $' },
  EUR: { code: 'EUR', symbol: '€', rate: 0.92, label: 'EUR €' },
  GBP: { code: 'GBP', symbol: '£', rate: 0.79, label: 'GBP £' },
  CAD: { code: 'CAD', symbol: 'CA$', rate: 1.37, label: 'CAD $' },
};

interface MarketOffer {
  id: string;
  name: string;
  subtitle: string;
  category: Exclude<MarketCategory, 'all'>;
  priceUsd: number;
  compareAtUsd?: number;
  badge?: string;
  badgeTone?: 'gold' | 'emerald' | 'violet' | 'crimson';
  accent: string;
  crystals?: number;
  bonusCrystals?: number;
  essence?: number;
  perks: string[];
  icon: 'diamond' | 'crown' | 'package' | 'gem' | 'hammer' | 'sparkles';
  featured?: boolean;
  oneTime?: boolean;
}

const MARKET_OFFERS: MarketOffer[] = [
  {
    id: 'founders_sovereign',
    name: "Founder's Sovereign Pack",
    subtitle: 'Complete veteran bundle with Ancestral gear & vault crystals',
    category: 'bundles',
    priceUsd: 19.99,
    compareAtUsd: 34.99,
    badge: 'Best Value · 43% Off',
    badgeTone: 'gold',
    accent: '#fbbf24',
    crystals: 2200,
    bonusCrystals: 500,
    essence: 5000,
    perks: [
      '2,200 Crystals + 500 Bonus',
      '5,000 Essence & 5 Pure Stones',
      '1 Guaranteed Ancestral Gear Piece',
      '2nd Companion Slot Voucher',
    ],
    icon: 'crown',
    featured: true,
    oneTime: true,
  },
  {
    id: 'crystals_pouch',
    name: 'Crystal Pouch',
    subtitle: 'Quick top-up for Forge & Companion unlocks',
    category: 'crystals',
    priceUsd: 2.99,
    accent: '#38bdf8',
    crystals: 250,
    bonusCrystals: 25,
    perks: ['250 Crystals', '+25 Bonus Crystals (10%)', 'Instant Discord ticket credit'],
    icon: 'diamond',
  },
  {
    id: 'crystals_satchel',
    name: 'Crystal Satchel',
    subtitle: 'Steady supply for upgrading heroes and pets',
    category: 'crystals',
    priceUsd: 5.99,
    accent: '#0ea5e9',
    crystals: 600,
    bonusCrystals: 90,
    perks: ['600 Crystals', '+90 Bonus Crystals (15%)', 'Ideal for Forge boosts'],
    icon: 'diamond',
  },
  {
    id: 'crystals_chest',
    name: 'Crystal War Chest',
    subtitle: 'Player favorite for major progression leaps',
    category: 'crystals',
    priceUsd: 12.99,
    badge: 'Most Popular',
    badgeTone: 'emerald',
    accent: '#34d399',
    crystals: 1400,
    bonusCrystals: 280,
    perks: ['1,400 Crystals', '+280 Bonus Crystals (20%)', 'Covers multiple unlocks & gems'],
    icon: 'diamond',
  },
  {
    id: 'crystals_vault',
    name: 'Sovereign Crystal Vault',
    subtitle: 'Massive hoard with maximum bonus ratio',
    category: 'crystals',
    priceUsd: 29.99,
    compareAtUsd: 39.99,
    badge: '30% Bonus',
    badgeTone: 'violet',
    accent: '#c084fc',
    crystals: 3600,
    bonusCrystals: 1080,
    perks: ['3,600 Crystals', '+1,080 Bonus Crystals (30%)', 'Best price per Crystal'],
    icon: 'diamond',
  },
  {
    id: 'starter_vigil',
    name: 'Starter Vigil Bundle',
    subtitle: 'Jump-start your first climbs through Hard & Hell',
    category: 'bundles',
    priceUsd: 4.99,
    compareAtUsd: 9.99,
    badge: 'One-Time Deal',
    badgeTone: 'emerald',
    accent: '#10b981',
    crystals: 500,
    essence: 1200,
    perks: [
      '500 Crystals & 1,200 Essence',
      '3 Rough + 2 Cut Forging Stones',
      '1 Guaranteed Rare Weapon',
    ],
    icon: 'package',
    oneTime: true,
  },
  {
    id: 'hourglass_pass',
    name: 'Hourglass Season Pass',
    subtitle: '30-day Vigil patronage packed with bonus rewards',
    category: 'bundles',
    priceUsd: 9.99,
    badge: '30 Days',
    badgeTone: 'gold',
    accent: '#f59e0b',
    crystals: 900,
    essence: 2000,
    perks: [
      '900 Crystals + 2,000 Essence',
      '1 Epic Relic Chest',
      'Exclusive Patron Discord Role',
    ],
    icon: 'sparkles',
  },
  {
    id: 'smith_crate',
    name: "Master Smith's Crate",
    subtitle: 'Heavy stone & gem delivery for weapon forging',
    category: 'supplies',
    priceUsd: 6.99,
    accent: '#f97316',
    perks: [
      '8 Rough, 5 Cut & 2 Pure Stones',
      '2 Random Tier II Elemental Gems',
      '1,000 Bonus Essence',
    ],
    icon: 'hammer',
  },
  {
    id: 'spirit_feast',
    name: 'Companion Spirit Feast',
    subtitle: 'Accelerate pet leveling and shiny progression',
    category: 'supplies',
    priceUsd: 7.99,
    accent: '#38bdf8',
    crystals: 600,
    essence: 2500,
    perks: [
      '600 Crystals & 2,500 Essence',
      'Bulk Spirit Stones for pet leveling',
      'Includes Shiny roll eligibility boost',
    ],
    icon: 'sparkles',
  },
  {
    id: 'gem_reliquary',
    name: 'Grand Gem Reliquary',
    subtitle: 'High-tier socketed gems to illuminate your blades',
    category: 'supplies',
    priceUsd: 11.99,
    badge: 'High Tier',
    badgeTone: 'crimson',
    accent: '#f43f5e',
    crystals: 1000,
    perks: [
      '3 Guaranteed Tier III Gems',
      '1,000 Bonus Crystals',
      'Choice of elemental infusion via ticket',
    ],
    icon: 'gem',
  },
];

function formatPrice(usd: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency];
  const converted = usd * meta.rate;
  return `${meta.symbol}${converted.toFixed(2)}`;
}

function getOfferIcon(icon: MarketOffer['icon']) {
  switch (icon) {
    case 'crown':
      return Crown;
    case 'package':
      return Package;
    case 'gem':
      return Gem;
    case 'hammer':
      return Hammer;
    case 'sparkles':
      return Sparkles;
    default:
      return Diamond;
  }
}

function getBadgeClasses(tone: MarketOffer['badgeTone']) {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50';
    case 'violet':
      return 'bg-purple-500/20 text-purple-200 border-purple-400/50';
    case 'crimson':
      return 'bg-rose-500/20 text-rose-200 border-rose-400/50';
    default:
      return 'bg-amber-500/20 text-amber-200 border-amber-400/55';
  }
}

function generateOrderRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'DT-';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

interface MarketPanelProps {
  save: PersistentSave;
  onBack?: () => void;
}

export function MarketPanel({ save, onBack }: MarketPanelProps) {
  const [category, setCategory] = useState<MarketCategory>('all');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [resetLabel, setResetLabel] = useState(() => getTimeUntilDailyReset());
  const [cartIds, setCartIds] = useState<string[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderRef, setOrderRef] = useState(() => generateOrderRef());
  const [copied, setCopied] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setResetLabel(getTimeUntilDailyReset()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const featuredOffer = MARKET_OFFERS[0];

  const filteredOffers = useMemo(() => {
    const list = category === 'all' ? MARKET_OFFERS.slice(1) : MARKET_OFFERS.filter((o) => o.category === category);
    return list;
  }, [category]);

  const cartItems = useMemo(
    () =>
      cartIds
        .map((id) => MARKET_OFFERS.find((o) => o.id === id))
        .filter((o): o is MarketOffer => Boolean(o)),
    [cartIds]
  );

  const totalUsd = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.priceUsd, 0),
    [cartItems]
  );

  const addToCartAndOpen = (offerId: string) => {
    setCartIds((prev) => (prev.includes(offerId) ? prev : [...prev, offerId]));
    setOrderRef(generateOrderRef());
    setCopied(false);
    setCheckoutOpen(true);
  };

  const toggleCartItem = (offerId: string) => {
    setCartIds((prev) =>
      prev.includes(offerId) ? prev.filter((id) => id !== offerId) : [...prev, offerId]
    );
  };

  const openBag = () => {
    setOrderRef(generateOrderRef());
    setCopied(false);
    setCheckoutOpen(true);
  };

  const orderSummaryText = useMemo(() => {
    const lines = [
      `DemonTime Market Order`,
      `Order Ref: ${orderRef}`,
      `Currency: ${currency}`,
      `Total: ${formatPrice(totalUsd, currency)}`,
      `Items:`,
      ...cartItems.map((it) => `- ${it.name} (${formatPrice(it.priceUsd, currency)})`),
      `Player Stats: ${save.totalKills.toLocaleString()} kills · ${save.clearedBiomes.length}/6 realms cleared`,
    ];
    return lines.join('\n');
  }, [orderRef, currency, totalUsd, cartItems, save.totalKills, save.clearedBiomes.length]);

  const handleCopyOrder = async () => {
    try {
      await navigator.clipboard.writeText(orderSummaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <motion.div
      key="market"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-6xl mx-auto space-y-6"
    >
      {/* Top Storefront Bar */}
      <div className="lumanto-panel rounded-2xl p-5 sm:p-6 border border-[#f59e0b]/30 shadow-[0_22px_60px_rgba(0,0,0,0.55)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-[#fde68a] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Play</span>
                </button>
              )}
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#fbbf24]">
                <Store className="w-4 h-4" />
                <span>Real-Currency Market</span>
              </div>
            </div>
            <h2 className="font-display text-3xl sm:text-[34px] font-extrabold tracking-tight text-[#fff5dc] leading-tight mt-0.5">
              Vigil Royal Exchange
            </h2>
            <p className="text-xs sm:text-[13px] text-[#c4b89f] mt-1 max-w-2xl">
              Build your order in real currency and complete secure checkout directly with our staff inside the official Discord Market.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {/* Live Currency Selector */}
            <label className="sr-only" htmlFor="market-currency">
              Currency
            </label>
            <select
              id="market-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="rounded-lg px-3 py-2 bg-[#11151a] border border-white/15 text-[#f6e8c8] font-mono-nums font-semibold cursor-pointer focus:outline-none focus:border-[#fbbf24]"
            >
              {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCIES[code].label}
                </option>
              ))}
            </select>

            <div className="px-3 py-2 rounded-lg bg-[#0d1419] border border-[#38bdf8]/35 text-[#8ce7ff] font-mono-nums flex items-center gap-1.5">
              <Diamond className="w-3.5 h-3.5" />
              <span>{save.crystals.toLocaleString()}</span>
            </div>

            <div className="px-3 py-2 rounded-lg bg-[#19150b] border border-[#fbbf24]/35 text-[#fde68a] font-mono-nums flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5" />
              <span>{save.essence.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={openBag}
              className="px-3.5 py-2 rounded-lg font-display font-bold text-[#1a1102] flex items-center gap-2 cursor-pointer transition-all hover:brightness-110 shadow-[0_6px_18px_rgba(245,158,11,0.3)]"
              style={{
                background: 'linear-gradient(135deg, #fde68a 0%, #f59e0b 60%, #d97706 100%)',
              }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Order Bag ({cartIds.length})</span>
            </button>
          </div>
        </div>

        {/* Category Filters & Reset Countdown */}
        <div className="mt-5 pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Offers' },
                { id: 'crystals', label: 'Crystal Packs' },
                { id: 'bundles', label: 'Bundles & Passes' },
                { id: 'supplies', label: 'Supplies & Gems' },
              ] as Array<{ id: MarketCategory; label: string }>
            ).map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-[#1a1102] shadow-[0_0_14px_rgba(245,158,11,0.3)]'
                      : 'bg-white/[0.04] text-[#c7bda6] hover:text-white hover:bg-white/[0.08] border border-white/[0.08]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs font-mono-nums text-[#c7bda6]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#fbbf24]" />
              Featured rotation in {resetLabel}
            </span>
            <a
              href={DISCORD_MARKET_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#8ea1ff] hover:text-white font-semibold transition-colors"
            >
              <span>Discord Desk</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Featured Hero Offer Banner */}
      {category === 'all' && (
        <section className="relative rounded-2xl overflow-hidden border border-[#fbbf24]/55 shadow-[0_24px_64px_rgba(245,158,11,0.16)]">
          {!heroImgFailed && (
            <img
              src={heroBannerImg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center brightness-[0.46] saturate-[1.08]"
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background: heroImgFailed
                ? 'linear-gradient(125deg, #2a1808 0%, #161018 65%, #0c0d12 100%)'
                : 'linear-gradient(105deg, rgba(16,10,4,0.92) 0%, rgba(16,12,8,0.74) 48%, rgba(8,9,14,0.45) 100%)',
            }}
          />

          <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider bg-[#fbbf24]/20 border border-[#fbbf24]/60 text-[#fde68a]">
                  <Crown className="w-3.5 h-3.5" />
                  {featuredOffer.badge}
                </span>
                <span className="text-[11px] font-mono-nums text-[#e6d7b4]">
                  Featured Spotlight · One-Time Per Account
                </span>
              </div>
              <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#fff8e6] tracking-tight leading-none">
                {featuredOffer.name}
              </h3>
              <p className="text-sm text-[#e6d7b4]/90 leading-relaxed">
                {featuredOffer.subtitle}. Includes an instant order reference ready to redeem inside our Discord Market desk.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 pt-1 text-xs text-[#fff2cc]">
                {featuredOffer.perks.map((perk) => (
                  <div key={perk} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                    <span>{perk}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0">
              <div className="text-left lg:text-right">
                {featuredOffer.compareAtUsd && (
                  <div className="text-xs font-mono-nums text-[#c4b59a] line-through">
                    {formatPrice(featuredOffer.compareAtUsd, currency)}
                  </div>
                )}
                <div className="font-display text-4xl font-extrabold text-[#fde68a] font-mono-nums">
                  {formatPrice(featuredOffer.priceUsd, currency)}
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => addToCartAndOpen(featuredOffer.id)}
                  className="px-6 py-3 rounded-xl font-display text-sm font-extrabold tracking-wide text-[#1a1102] cursor-pointer transition-all hover:brightness-110 active:scale-[0.98] shadow-[0_8px_28px_rgba(245,158,11,0.4)]"
                  style={{
                    background: 'linear-gradient(135deg, #fef08a 0%, #f59e0b 55%, #d97706 100%)',
                  }}
                >
                  Order Pack
                </button>
                <button
                  type="button"
                  onClick={() => toggleCartItem(featuredOffer.id)}
                  className="px-3.5 py-3 rounded-xl text-xs font-semibold border border-white/25 bg-black/45 text-[#fff4d6] hover:border-[#fbbf24] cursor-pointer transition-colors"
                >
                  {cartIds.includes(featuredOffer.id) ? 'In Bag' : '+ Bag'}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Interactive Recharts Market Trend & Pack Efficiency Analytics */}
      <MarketAnalytics
        offers={MARKET_OFFERS}
        currencyCode={currency}
        currencySymbol={CURRENCIES[currency].symbol}
        currencyRate={CURRENCIES[currency].rate}
        onSelectOffer={addToCartAndOpen}
      />

      {/* Offers Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredOffers.map((offer, idx) => {
          const Icon = getOfferIcon(offer.icon);
          const inBag = cartIds.includes(offer.id);

          return (
            <motion.div
              key={offer.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.03 }}
              className="relative rounded-2xl overflow-hidden border border-white/[0.11] hover:border-[#fbbf24]/55 flex flex-col justify-between transition-all shadow-[0_12px_32px_rgba(0,0,0,0.42)]"
              style={{
                background:
                  'linear-gradient(160deg, rgba(20, 22, 28, 0.96) 0%, rgba(11, 14, 18, 0.98) 100%)',
              }}
            >
              <div
                className="h-[2px] w-full"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${offer.accent} 50%, transparent 100%)`,
                }}
              />

              <div className="p-5 space-y-4 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center border shrink-0"
                    style={{
                      background: `radial-gradient(circle at 30% 25%, ${offer.accent}3a 0%, rgba(8,10,14,0.95) 80%)`,
                      borderColor: `${offer.accent}55`,
                    }}
                  >
                    <Icon className="w-6 h-6" style={{ color: offer.accent }} />
                  </div>
                  {offer.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${getBadgeClasses(
                        offer.badgeTone
                      )}`}
                    >
                      {offer.badge}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-display text-xl font-bold text-[#fff5dc] leading-snug">
                    {offer.name}
                  </h3>
                  <p className="text-xs text-[#bfb59f] mt-1 leading-relaxed">{offer.subtitle}</p>
                </div>

                <ul className="space-y-1.5 text-xs text-[#dfd6c3]">
                  {offer.perks.map((perk) => (
                    <li key={perk} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: offer.accent }} />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="px-5 py-3.5 bg-black/35 border-t border-white/[0.08] flex items-center justify-between gap-3">
                <div>
                  {offer.compareAtUsd && (
                    <div className="text-[11px] font-mono-nums text-[#9c927d] line-through leading-none mb-0.5">
                      {formatPrice(offer.compareAtUsd, currency)}
                    </div>
                  )}
                  <div className="font-display text-xl font-extrabold text-[#fde68a] font-mono-nums leading-none">
                    {formatPrice(offer.priceUsd, currency)}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleCartItem(offer.id)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      inBag
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/15 bg-white/[0.04] text-slate-300 hover:text-white hover:border-white/30'
                    }`}
                  >
                    {inBag ? 'Added' : '+ Bag'}
                  </button>
                  <button
                    type="button"
                    onClick={() => addToCartAndOpen(offer.id)}
                    className="px-3.5 py-2 rounded-lg text-xs font-extrabold text-[#1a1102] cursor-pointer transition-all hover:brightness-110 active:scale-[0.97]"
                    style={{
                      background: 'linear-gradient(135deg, #fde68a 0%, #f59e0b 65%, #d97706 100%)',
                    }}
                  >
                    Order
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* Buyer Protection & Discord Fulfillment Footer */}
      <section className="lumanto-panel rounded-2xl p-5 border border-white/[0.09] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#34d399] shrink-0 mt-0.5" />
          <div>
            <div className="font-display text-sm font-bold text-[#f6e8c8]">No In-App Card Entry</div>
            <p className="text-[#b8ae99] mt-0.5 leading-relaxed">
              This page never asks for card numbers. Orders generate a reference ID to complete safely via our Discord Market desk.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Clock className="w-5 h-5 text-[#fbbf24] shrink-0 mt-0.5" />
          <div>
            <div className="font-display text-sm font-bold text-[#f6e8c8]">Fast Verified Fulfillment</div>
            <p className="text-[#b8ae99] mt-0.5 leading-relaxed">
              Copy your order summary and open a ticket in Discord. Staff verify payment and deliver rewards directly to your save.
            </p>
          </div>
        </div>
        <div className="flex items-start justify-between md:justify-start gap-3">
          <Store className="w-5 h-5 text-[#8ea1ff] shrink-0 mt-0.5" />
          <div>
            <div className="font-display text-sm font-bold text-[#f6e8c8]">Questions or Custom Trades?</div>
            <p className="text-[#b8ae99] mt-0.5 leading-relaxed">
              Visit the official{' '}
              <a
                href={DISCORD_MARKET_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8ea1ff] hover:text-white underline font-semibold"
              >
                DemonTime Discord Market
              </a>{' '}
              for support, live deals, and community trading.
            </p>
          </div>
        </div>
      </section>

      {/* Order Bag & Discord Checkout Modal */}
      <AnimatePresence>
        {checkoutOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            onClick={() => setCheckoutOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-[#fbbf24]/45 shadow-[0_28px_80px_rgba(0,0,0,0.8)] overflow-hidden"
              style={{
                background: 'linear-gradient(165deg, #16181f 0%, #0d1014 100%)',
              }}
            >
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono-nums text-[#fbbf24] uppercase tracking-wider">
                    Order Ref: {orderRef}
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-[#fff5dc]">
                    Checkout Summary
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  aria-label="Close order summary"
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto lumanto-scroll">
                {cartItems.length === 0 ? (
                  <p className="text-sm text-[#bfb59f] text-center py-6">
                    Your Order Bag is empty. Add any Crystal pack, bundle, or supply crate to prepare a Discord checkout ticket.
                  </p>
                ) : (
                  <>
                    <div className="space-y-2.5">
                      {cartItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.04] border border-white/[0.08]"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#fff4d8] truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-[#bfb59f] truncate">
                              {item.perks[0]}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-nums text-sm font-bold text-[#fde68a]">
                              {formatPrice(item.priceUsd, currency)}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleCartItem(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-white/10">
                      <span className="text-sm text-[#c7bda6]">Estimated Total ({currency})</span>
                      <span className="font-display text-2xl font-extrabold text-[#fde68a] font-mono-nums">
                        {formatPrice(totalUsd, currency)}
                      </span>
                    </div>

                    <div className="rounded-xl p-3.5 bg-black/45 border border-white/10 space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#fbbf24]">
                        How to Complete Your Order
                      </div>
                      <p className="text-xs text-[#cfc5b0] leading-relaxed">
                        1. Copy your order summary below.<br />
                        2. Click <strong>Open Discord Market</strong> to join our server.<br />
                        3. Paste the summary in a ticket channel for verified payment &amp; delivery.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handleCopyOrder}
                        className="py-3 px-4 rounded-xl border border-white/20 bg-white/[0.06] hover:bg-white/[0.12] text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        {copied ? <Check className="w-4 h-4 text-[#34d399]" /> : <Copy className="w-4 h-4" />}
                        <span>{copied ? 'Order Copied!' : 'Copy Summary'}</span>
                      </button>
                      <a
                        href={DISCORD_MARKET_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-3 px-4 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-sm font-extrabold text-white flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(88,101,242,0.4)] transition-colors"
                      >
                        <span>Open Discord Market</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
