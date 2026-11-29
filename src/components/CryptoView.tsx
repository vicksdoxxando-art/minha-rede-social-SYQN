import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Search, Star } from 'lucide-react';
import type { CryptoAsset } from '@/store';
import { Sparkline } from '@/components/Sparkline';
import { Sheet } from '@/components/Sheet';
import { formatPrice } from '@/utils/format';

interface CryptoViewProps {
  assets: CryptoAsset[];
  onToggleStar: (id: string) => void;
}

export function CryptoView({ assets, onToggleStar }: CryptoViewProps) {
  const [filter, setFilter] = useState<'all' | 'watchlist'>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CryptoAsset | null>(null);
  const [usdAmount, setUsdAmount] = useState('1000');

  const visible = assets.filter((a) => {
    if (filter === 'watchlist' && !a.starred) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return a.name.toLowerCase().includes(q) || a.symbol.toLowerCase().includes(q);
  });

  const portfolioUsd = 48290.64;
  const portfolioDelta = 4.18;

  return (
    <div className="pb-24">
      <header className="sticky top-0 z-20 bg-[#0B0B0D]/90 px-4 pt-3.5 pb-3 backdrop-blur-md hairline-b">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold tracking-tight text-white">Markets</h1>
          <div className="flex items-center gap-1 rounded-lg bg-surface-1 p-1 hairline">
            {(['all', 'watchlist'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition whitespace-nowrap shrink-0 ${
                  filter === tab ? 'bg-white text-black' : 'text-text-2 hover:text-text'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-surface-1 px-3 py-2 hairline">
          <Search size={15} className="text-text-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search BTC, ETH, SOL…"
            className="w-full bg-transparent text-sm text-text outline-none placeholder:text-text-3"
          />
        </div>
      </header>

      {/* Portfolio Summary */}
      <div className="px-4 pt-4 pb-3">
        <div className="rounded-2xl bg-surface-1 p-4 hairline">
          <div className="text-xs text-text-2">Tracked Balance</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-white">
              ${portfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
            <span className="flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums text-up">
              <ArrowUpRight size={14} />+{portfolioDelta.toFixed(2)}% (24h)
            </span>
          </div>
        </div>
      </div>

      {/* Asset List */}
      <div className="divide-y divide-white/[0.06]">
        {visible.map((asset) => {
          const up = asset.change24h >= 0;
          return (
            <div
              key={asset.id}
              className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-surface-1/60"
            >
              <button
                onClick={() => setSelected(asset)}
                className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
              >
                <div className="min-w-[84px]">
                  <div className="text-sm font-semibold text-white">{asset.symbol}</div>
                  <div className="truncate text-xs text-text-3">{asset.name}</div>
                </div>

                <Sparkline data={asset.sparkline} up={up} width={78} height={28} />

                <div className="min-w-[92px] text-right">
                  <div className="font-mono text-sm font-medium tabular-nums text-white">
                    ${formatPrice(asset.price)}
                  </div>
                  <div
                    className={`flex items-center justify-end gap-0.5 font-mono text-xs tabular-nums ${
                      up ? 'text-up' : 'text-down'
                    }`}
                  >
                    {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                    {up ? '+' : ''}
                    {asset.change24h.toFixed(2)}%
                  </div>
                </div>
              </button>

              <button
                onClick={() => onToggleStar(asset.id)}
                aria-label={`Star ${asset.symbol}`}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                  asset.starred ? 'text-white' : 'text-text-3 hover:text-text-2'
                }`}
              >
                <Star size={16} fill={asset.starred ? 'currentColor' : 'none'} />
              </button>
            </div>
          );
        })}

        {visible.length === 0 && (
          <p className="py-12 text-center text-sm text-text-3">No matching assets in this view.</p>
        )}
      </div>

      {/* Asset Detail Sheet */}
      <Sheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.name} (${selected.symbol})` : ''}
      >
        {selected && (
          <div className="space-y-5 p-4 pb-8">
            <div className="flex items-baseline justify-between">
              <div className="font-mono text-3xl font-semibold tabular-nums text-white">
                ${formatPrice(selected.price)}
              </div>
              <div
                className={`flex items-center gap-1 font-mono text-sm font-medium tabular-nums ${
                  selected.change24h >= 0 ? 'text-up' : 'text-down'
                }`}
              >
                {selected.change24h >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                {selected.change24h >= 0 ? '+' : ''}
                {selected.change24h.toFixed(2)}%
              </div>
            </div>

            <div className="rounded-2xl bg-surface-2 p-4 hairline">
              <Sparkline
                data={selected.sparkline}
                up={selected.change24h >= 0}
                width={340}
                height={110}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-surface-2 p-3 hairline">
                <div className="text-text-3">Market Cap</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
                  {selected.marketCap}
                </div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3 hairline">
                <div className="text-text-3">24h Volume</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
                  {selected.volume24h}
                </div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3 hairline">
                <div className="text-text-3">24h High</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
                  ${formatPrice(selected.high24h)}
                </div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3 hairline">
                <div className="text-text-3">24h Low</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
                  ${formatPrice(selected.low24h)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-2 p-3.5 hairline">
              <div className="mb-2 text-xs font-medium text-text-2">Quick Converter</div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-1 items-center gap-1.5 rounded-lg bg-surface-3 px-3 py-2">
                  <span className="text-xs text-text-3">$</span>
                  <input
                    type="number"
                    min="0"
                    value={usdAmount}
                    onChange={(e) => setUsdAmount(e.target.value)}
                    className="w-full bg-transparent font-mono text-sm tabular-nums text-white outline-none"
                  />
                </div>
                <span className="text-xs text-text-3">=</span>
                <div className="flex-1 rounded-lg bg-surface-3 px-3 py-2 text-right font-mono text-sm tabular-nums text-white">
                  {(Number(usdAmount || 0) / selected.price).toFixed(4)} {selected.symbol}
                </div>
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
