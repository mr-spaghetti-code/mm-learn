import { memo, useMemo } from 'react';
import { HedgeInstrumentState } from '../simulation/types';

interface HedgeControlsProps {
  hedgeInstrument: HedgeInstrumentState | null;
  inventory: number;
  enabled: boolean;
  estimatedCost: number;
  hedgePrice: number;
  onHedge: () => void;
}

function HedgeControlsComponent({
  hedgeInstrument,
  inventory,
  enabled,
  estimatedCost,
  hedgePrice,
  onHedge,
}: HedgeControlsProps) {
  if (!enabled || !hedgeInstrument) return null;

  const hasPosition = inventory !== 0;
  const isLong = inventory > 0;
  const positionType = isLong ? 'LONG' : inventory < 0 ? 'SHORT' : 'FLAT';
  const hedgeDirection = isLong ? 'Sell' : 'Buy';

  const costColor = useMemo(() => {
    if (estimatedCost === 0) return 'text-gray-400';
    if (estimatedCost < 10) return 'text-terminal-green';
    if (estimatedCost < 30) return 'text-terminal-yellow';
    return 'text-terminal-red';
  }, [estimatedCost]);

  return (
    <div className="bg-terminal-surface rounded-lg border border-terminal-border p-3 space-y-3">
      <div className="flex justify-between items-center">
        <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          Hedge Instrument (ETF)
        </h3>
        <div className="flex items-center gap-1.5">
          <div className={`w-2 h-2 rounded-full ${hedgeInstrument.available ? 'bg-terminal-green' : 'bg-terminal-red'}`} />
          <span className="text-xs text-terminal-muted">
            {hedgeInstrument.available ? 'Available' : 'Unavailable'}
          </span>
        </div>
      </div>

      {/* ETF Info */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-xs text-terminal-muted">Price</div>
          <div className="text-sm font-mono text-white">${hedgeInstrument.price.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-xs text-terminal-muted">Spread</div>
          <div className="text-sm font-mono text-terminal-yellow">${hedgeInstrument.spread.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-xs text-terminal-muted">Corr.</div>
          <div className="text-sm font-mono text-terminal-blue">{(hedgeInstrument.correlation * 100).toFixed(0)}%</div>
        </div>
      </div>

      {/* Hedge Action */}
      {hasPosition && (
        <div className="space-y-2 pt-2 border-t border-terminal-border">
          <div className="flex justify-between items-center text-xs">
            <span className="text-terminal-muted">Position:</span>
            <span className={isLong ? 'text-terminal-green' : 'text-terminal-red'}>
              {positionType} {Math.abs(inventory).toLocaleString()} shares
            </span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-terminal-muted">Hedge price:</span>
            <span className="text-white font-mono">${hedgePrice.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-terminal-muted">Est. cost:</span>
            <span className={`font-mono ${costColor}`}>-${estimatedCost.toFixed(2)}</span>
          </div>
        </div>
      )}

      {/* Hedge Button */}
      <button
        onClick={onHedge}
        disabled={!hasPosition || !hedgeInstrument.available}
        className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-all ${
          hasPosition && hedgeInstrument.available
            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-500/20'
            : 'bg-terminal-border text-gray-500 cursor-not-allowed'
        }`}
      >
        {hasPosition ? (
          <>
            <span className="mr-1">⚡</span>
            Emergency Hedge ({hedgeDirection} {Math.abs(inventory)})
          </>
        ) : (
          'No Position to Hedge'
        )}
      </button>

      {/* Warning */}
      {hasPosition && estimatedCost > 20 && (
        <div className="text-xs text-center text-terminal-yellow">
          ⚠️ Large hedge cost - consider skewing quotes instead
        </div>
      )}
    </div>
  );
}

export const HedgeControls = memo(HedgeControlsComponent);

