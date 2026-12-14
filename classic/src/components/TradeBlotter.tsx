import { memo } from 'react';
import { Trade } from '../simulation/types';
import { InfoTooltip } from './Tooltip';

interface TradeBlotterProps {
  trades: Trade[];
  tradeCount: number;
  buyCount: number;
  sellCount: number;
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('en-US', { 
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function TradeBlotterComponent({ trades, tradeCount, buyCount, sellCount }: TradeBlotterProps) {
  return (
    <div className="bg-terminal-surface rounded-lg border border-terminal-border p-4 flex flex-col h-full overflow-hidden">
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-sm font-semibold text-terminal-muted uppercase tracking-wider flex items-center gap-1">
          Trade Log
          <InfoTooltip 
            position="bottom"
            content={
              <div className="space-y-1.5">
                <div className="font-medium text-gray-200">Your Fills</div>
                <p className="text-terminal-muted">Each row is a trade where an incoming order hit your quote.</p>
                <p className="text-terminal-muted"><span className="text-terminal-green">BOUGHT</span> = someone sold to you. <span className="text-terminal-red">SOLD</span> = someone bought from you.</p>
                <p className="text-amber-500/80 text-[10px] mt-1">⚠️ marks trades against informed traders (adverse selection).</p>
              </div>
            }
          />
        </h2>
        <div className="flex gap-3 text-xs">
          <span className="text-gray-400">
            Total: <span className="text-white font-mono">{tradeCount}</span>
          </span>
          <span className="text-terminal-green">
            Buy: <span className="font-mono">{buyCount}</span>
          </span>
          <span className="text-terminal-red">
            Sell: <span className="font-mono">{sellCount}</span>
          </span>
        </div>
      </div>

      {/* Header */}
      <div className="grid grid-cols-5 gap-2 text-xs text-terminal-muted pb-2 border-b border-terminal-border">
        <span>Time</span>
        <span>Side</span>
        <span className="text-right">Price</span>
        <span className="text-right">Size</span>
        <span className="text-right">Position</span>
      </div>

      {/* Trade list */}
      <div className="flex-1 overflow-y-auto min-h-0 mt-2 space-y-1">
        {trades.length === 0 ? (
          <div className="text-center text-terminal-muted text-sm py-8">
            No trades yet. Start the simulation and wait for fills.
          </div>
        ) : (
          trades.slice(0, 20).map((trade) => (
            <div
              key={trade.id}
              className={`grid grid-cols-5 gap-2 text-xs py-1.5 px-1 rounded transition-colors ${
                trade.wasInformed 
                  ? 'bg-amber-500/10 hover:bg-amber-500/15 border-l-2 border-amber-500/50'
                  : trade.direction === 'BUY' 
                    ? 'bg-terminal-green/5 hover:bg-terminal-green/10' 
                    : 'bg-terminal-red/5 hover:bg-terminal-red/10'
              }`}
              title={trade.wasInformed ? 'Informed trader (adverse selection)' : undefined}
            >
              <span className="text-gray-400 font-mono flex items-center gap-1">
                {formatTime(trade.timestamp)}
                {trade.wasInformed && <span className="text-amber-500 text-[10px]">⚠️</span>}
              </span>
              <span className={`font-semibold ${
                trade.direction === 'BUY' ? 'text-terminal-green' : 'text-terminal-red'
              }`}>
                {trade.direction === 'BUY' ? 'BOUGHT' : 'SOLD'}
              </span>
              <span className="text-right text-white font-mono">
                ${trade.price.toFixed(2)}
              </span>
              <span className="text-right text-gray-400 font-mono">
                {trade.size}
              </span>
              <span className={`text-right font-mono ${
                trade.inventoryAfter > 0 ? 'text-terminal-green' :
                trade.inventoryAfter < 0 ? 'text-terminal-red' :
                'text-gray-400'
              }`}>
                {trade.inventoryAfter >= 0 ? '+' : ''}{trade.inventoryAfter}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Scroll indicator */}
      {trades.length > 10 && (
        <div className="text-center text-xs text-terminal-muted pt-2 border-t border-terminal-border mt-2 flex-shrink-0">
          Showing latest {Math.min(trades.length, 20)} trades
        </div>
      )}
    </div>
  );
}

export const TradeBlotter = memo(TradeBlotterComponent);

