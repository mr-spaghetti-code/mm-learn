import { memo, useCallback, useState } from 'react';
import { Quote } from '../simulation/types';
import { SkewAdvice } from '../simulation/skewAdvisor';
import { InfoTooltip } from './Tooltip';

interface QuoteControlsProps {
  quote: Quote;
  currentPrice: number;
  inventory: number;
  onQuoteChange: (spread: number, offset: number) => void;
  skewAdvice?: SkewAdvice | null;
}

const FLATTEN_OFFSET = 0.15; // Aggressive offset to flatten position
const FLATTEN_THRESHOLD = 100; // Minimum inventory to show flatten button

// Visual indicator showing quote positions relative to true price
function QuoteLadder({ quote, currentPrice }: { quote: Quote; currentPrice: number }) {
  const halfSpread = quote.spread / 2;
  const isExtremeSkew = Math.abs(quote.offset) > halfSpread;
  
  // Calculate positions as percentages (center = true price)
  // Scale: -30¢ to +30¢ mapped to 0% to 100%
  const scale = 0.30; // 30 cents total range
  const toPercent = (offset: number) => Math.max(0, Math.min(100, 50 + (offset / scale) * 50));
  
  const bidOffset = quote.bid - currentPrice;
  const offerOffset = quote.offer - currentPrice;
  
  const bidPos = toPercent(bidOffset);
  const offerPos = toPercent(offerOffset);
  const midPos = toPercent(quote.offset);
  
  // Determine fill pressure based on skew
  // Positive offset = bid is high = sellers hit it = you BUY more
  // Negative offset = offer is low = buyers lift it = you SELL more
  const buyPressure = quote.offset > 0.02;
  const sellPressure = quote.offset < -0.02;
  
  return (
    <div className="py-3 space-y-2">
      <div className="flex justify-between text-xs text-terminal-muted mb-1">
        <span>-30¢</span>
        <span className="text-terminal-blue">True Price</span>
        <span>+30¢</span>
      </div>
      
      {/* The ladder visualization */}
      <div className="relative h-10 bg-terminal-bg rounded border border-terminal-border">
        {/* Center line (true price) */}
        <div 
          className="absolute top-0 bottom-0 w-px bg-terminal-blue"
          style={{ left: '50%' }}
        />
        <div 
          className="absolute -top-1 text-xs text-terminal-blue font-mono"
          style={{ left: '50%', transform: 'translateX(-50%)' }}
        >
          ▼
        </div>
        
        {/* Bid marker */}
        <div 
          className="absolute top-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${bidPos}%`, transform: `translateX(-50%) translateY(-50%)` }}
        >
          <div className="w-3 h-6 bg-terminal-green/80 rounded-sm border border-terminal-green" />
          <span className="text-[10px] text-terminal-green mt-0.5 font-mono">BID</span>
        </div>
        
        {/* Offer marker */}
        <div 
          className="absolute top-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${offerPos}%`, transform: `translateX(-50%) translateY(-50%)` }}
        >
          <div className="w-3 h-6 bg-terminal-red/80 rounded-sm border border-terminal-red" />
          <span className="text-[10px] text-terminal-red mt-0.5 font-mono">ASK</span>
        </div>
        
        {/* Mid marker (subtle) */}
        <div 
          className="absolute top-1 bottom-1 w-px bg-white/30"
          style={{ left: `${midPos}%` }}
        />
      </div>
      
      {/* Fill pressure indicator */}
      <div className="flex items-center justify-center gap-2 text-xs">
        {buyPressure && (
          <span className="flex items-center gap-1 text-terminal-green animate-pulse">
            <span>←</span>
            <span>Buying pressure (fills hit your bid)</span>
          </span>
        )}
        {sellPressure && (
          <span className="flex items-center gap-1 text-terminal-red animate-pulse">
            <span>Selling pressure (fills lift your offer)</span>
            <span>→</span>
          </span>
        )}
        {!buyPressure && !sellPressure && (
          <span className="text-terminal-muted">Balanced (fills on both sides)</span>
        )}
      </div>
      
      {/* Extreme skew warning */}
      {isExtremeSkew && (
        <div className="flex items-center justify-center gap-1 text-xs text-terminal-yellow bg-terminal-yellow/10 rounded px-2 py-1">
          <span>⚠️</span>
          <span>Extreme skew! One-sided fills likely.</span>
        </div>
      )}
    </div>
  );
}

function QuoteControlsComponent({ quote, currentPrice, inventory, onQuoteChange, skewAdvice }: QuoteControlsProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const [showAdviceTooltip, setShowAdviceTooltip] = useState(false);

  const handleSpreadChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newSpread = parseFloat(e.target.value);
      onQuoteChange(newSpread, quote.offset);
    },
    [quote.offset, onQuoteChange]
  );

  const handleOffsetChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newOffset = parseFloat(e.target.value);
      onQuoteChange(quote.spread, newOffset);
    },
    [quote.spread, onQuoteChange]
  );

  const handleQuickFlatten = useCallback(() => {
    // Set offset to attract the opposite side
    // If long (positive inventory), set negative offset to attract sellers
    // If short (negative inventory), set positive offset to attract buyers
    const flattenOffset = inventory > 0 ? -FLATTEN_OFFSET : FLATTEN_OFFSET;
    onQuoteChange(quote.spread, flattenOffset);
  }, [inventory, quote.spread, onQuoteChange]);

  const handleResetOffset = useCallback(() => {
    onQuoteChange(quote.spread, 0);
  }, [quote.spread, onQuoteChange]);

  const handleApplyAdvice = useCallback(() => {
    if (!skewAdvice) return;
    const newSpread = skewAdvice.suggestedSpread ?? quote.spread;
    const newOffset = skewAdvice.suggestedOffset ?? quote.offset;
    onQuoteChange(newSpread, newOffset);
  }, [skewAdvice, quote.spread, quote.offset, onQuoteChange]);

  // Calculate where the mid is relative to current price
  const midDiff = quote.mid - currentPrice;
  const midDiffSign = midDiff >= 0 ? '+' : '';
  
  // Show flatten button when inventory is significant
  const showFlattenButton = Math.abs(inventory) >= FLATTEN_THRESHOLD;

  return (
    <div className="bg-terminal-surface rounded-lg border border-terminal-border p-4 space-y-5">
      <h2 className="text-sm font-semibold text-terminal-muted uppercase tracking-wider">
        Quote Controls
      </h2>

      {/* Spread Control */}
      <div className="space-y-2" data-tutorial-target="spread">
        <div className="flex justify-between items-center">
          <label className="text-sm text-gray-400 flex items-center gap-1">
            Spread
            <InfoTooltip 
              position="right"
              content={
                <div className="space-y-1.5">
                  <div className="font-medium text-gray-200">Bid-Ask Spread</div>
                  <p className="text-terminal-muted">The gap between your buy (bid) and sell (offer) prices. Half of this is your theoretical profit per trade.</p>
                  <div className="text-[10px] pt-1 border-t border-terminal-border/50 text-amber-500/80">
                    💡 Wider spreads deter uninformed traders more than informed traders — a wide spread doesn't guarantee profit.
                  </div>
                </div>
              }
            />
          </label>
          <span className="text-lg font-mono font-bold text-terminal-blue">
            ${quote.spread.toFixed(2)}
          </span>
        </div>
        <input
          type="range"
          min="0.01"
          max="0.50"
          step="0.01"
          value={quote.spread}
          onChange={handleSpreadChange}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-terminal-muted">
          <span>1¢</span>
          <span>50¢</span>
        </div>
      </div>

      {/* Offset Control */}
      <div className="space-y-2" data-tutorial-target="offset">
        <div className="flex justify-between items-center">
          <label className="text-sm text-gray-400 flex items-center gap-1">
            Offset (Skew)
            <InfoTooltip 
              position="right"
              content={
                <div className="space-y-1.5">
                  <div className="font-medium text-gray-200">Quote Skew</div>
                  <p className="text-terminal-muted">Shifts both bid and offer away from fair value. This is the primary tool for inventory management.</p>
                  <div className="text-[10px] space-y-1 pt-1 border-t border-terminal-border/50">
                    <div><span className="text-terminal-red">Negative offset</span> = lower prices = you SELL more</div>
                    <div><span className="text-terminal-green">Positive offset</span> = higher prices = you BUY more</div>
                  </div>
                  <div className="text-[10px] text-amber-500/80 mt-1">
                    💡 When long, skew negative to flatten. When short, skew positive.
                  </div>
                </div>
              }
            />
          </label>
          <span className={`text-lg font-mono font-bold ${
            quote.offset > 0 ? 'text-terminal-green' : 
            quote.offset < 0 ? 'text-terminal-red' : 
            'text-white'
          }`}>
            {quote.offset >= 0 ? '+' : ''}{quote.offset.toFixed(2)}¢
          </span>
        </div>
        <input
          type="range"
          min="-0.25"
          max="0.25"
          step="0.01"
          value={quote.offset}
          onChange={handleOffsetChange}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-terminal-muted">
          <span className="text-terminal-red">-25¢ (sell more)</span>
          <span className="text-terminal-green">+25¢ (buy more)</span>
        </div>
        
        {/* Quick action buttons - always visible for stable layout */}
        <div className="flex gap-2 pt-2">
          <div className="relative flex-1">
            <button
              onClick={handleQuickFlatten}
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
              disabled={!showFlattenButton}
              className={`w-full px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                !showFlattenButton
                  ? 'bg-terminal-bg/50 text-gray-600 border border-terminal-border cursor-not-allowed'
                  : inventory > 0
                  ? 'bg-terminal-red/20 text-terminal-red hover:bg-terminal-red/30 border border-terminal-red/30'
                  : 'bg-terminal-green/20 text-terminal-green hover:bg-terminal-green/30 border border-terminal-green/30'
              }`}
            >
              {inventory >= 0 ? '⚡ Quick Sell (Flatten)' : '⚡ Quick Buy (Flatten)'}
            </button>
            {showTooltip && showFlattenButton && (
              <div className="absolute bottom-full left-0 mb-2 w-48 p-2 bg-terminal-bg border border-terminal-border rounded-lg shadow-lg text-xs text-gray-300 z-10">
                Sets offset to {inventory > 0 ? '-15¢' : '+15¢'} to aggressively {inventory > 0 ? 'SELL' : 'BUY'} and reduce your {inventory > 0 ? 'long' : 'short'} position.
              </div>
            )}
          </div>
          <button
            onClick={handleResetOffset}
            disabled={quote.offset === 0}
            className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              quote.offset === 0
                ? 'bg-terminal-bg/50 text-gray-600 cursor-not-allowed'
                : 'bg-terminal-bg text-gray-400 hover:text-white hover:bg-terminal-border'
            }`}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Visual Quote Ladder */}
      <QuoteLadder quote={quote} currentPrice={currentPrice} />

      {/* Quote Display */}
      <div className="pt-3 border-t border-terminal-border space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-sm text-terminal-green">Bid</span>
          <span className="text-xl font-mono font-bold text-terminal-green">
            ${quote.bid.toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-sm text-terminal-red">Offer</span>
          <span className="text-xl font-mono font-bold text-terminal-red">
            ${quote.offer.toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between items-center text-sm">
          <span className="text-terminal-muted">Mid</span>
          <span className="font-mono text-gray-400">
            ${quote.mid.toFixed(2)} ({midDiffSign}{midDiff.toFixed(2)} vs price)
          </span>
        </div>
      </div>

      {/* Skew Advisor */}
      {skewAdvice && (
        <div 
          className={`p-3 rounded-lg border ${
            skewAdvice.type === 'danger' 
              ? 'bg-red-500/10 border-red-500/30' 
              : skewAdvice.type === 'warning'
              ? 'bg-amber-500/10 border-amber-500/30'
              : 'bg-blue-500/10 border-blue-500/30'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <div className={`text-sm font-medium flex items-center gap-1.5 ${
                skewAdvice.type === 'danger' 
                  ? 'text-red-400' 
                  : skewAdvice.type === 'warning'
                  ? 'text-amber-400'
                  : 'text-blue-400'
              }`}>
                {skewAdvice.type === 'danger' && '⛔'}
                {skewAdvice.type === 'warning' && '⚠️'}
                {skewAdvice.type === 'info' && '💡'}
                {skewAdvice.message}
              </div>
              <div 
                className="text-xs text-terminal-muted mt-1 cursor-help"
                onMouseEnter={() => setShowAdviceTooltip(true)}
                onMouseLeave={() => setShowAdviceTooltip(false)}
              >
                {skewAdvice.reason}
                {showAdviceTooltip && (skewAdvice.suggestedSpread || skewAdvice.suggestedOffset !== undefined) && (
                  <div className="absolute mt-1 p-2 bg-terminal-bg border border-terminal-border rounded shadow-lg z-10 text-xs">
                    {skewAdvice.suggestedSpread && (
                      <div>Suggested spread: ${skewAdvice.suggestedSpread.toFixed(2)}</div>
                    )}
                    {skewAdvice.suggestedOffset !== undefined && (
                      <div>Suggested offset: {skewAdvice.suggestedOffset >= 0 ? '+' : ''}{skewAdvice.suggestedOffset.toFixed(2)}¢</div>
                    )}
                  </div>
                )}
              </div>
            </div>
            {(skewAdvice.suggestedSpread || skewAdvice.suggestedOffset !== undefined) && (
              <button
                onClick={handleApplyAdvice}
                className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                  skewAdvice.type === 'danger'
                    ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                    : skewAdvice.type === 'warning'
                    ? 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30'
                    : 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30'
                }`}
              >
                Apply
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

export const QuoteControls = memo(QuoteControlsComponent);

