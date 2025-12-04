import { memo } from 'react';
import { InfoTooltip } from './Tooltip';

interface MarginIndicatorProps {
  usedMargin: number;
  availableMargin: number;
  marginUtilization: number; // 0-1
  totalCapital: number;
  enabled: boolean;
}

function MarginIndicatorComponent({
  usedMargin,
  availableMargin,
  marginUtilization,
  totalCapital,
  enabled,
}: MarginIndicatorProps) {
  if (!enabled) return null;

  const utilizationPercent = marginUtilization * 100;
  
  // Determine color based on utilization
  const isWarning = utilizationPercent > 50;
  const isDanger = utilizationPercent > 80;
  const isCritical = utilizationPercent > 95;
  
  const barColor = isCritical
    ? 'bg-red-600'
    : isDanger
    ? 'bg-terminal-red'
    : isWarning
    ? 'bg-terminal-yellow'
    : 'bg-terminal-green';
    
  const textColor = isCritical
    ? 'text-red-500'
    : isDanger
    ? 'text-terminal-red'
    : isWarning
    ? 'text-terminal-yellow'
    : 'text-terminal-green';

  const bgGlow = isCritical
    ? 'rgba(220, 38, 38, 0.2)'
    : isDanger
    ? 'rgba(255, 51, 102, 0.15)'
    : 'transparent';

  return (
    <div 
      className="bg-terminal-surface rounded-lg border border-terminal-border p-3 space-y-2 transition-all duration-300"
      style={{ boxShadow: isDanger ? `0 0 15px ${bgGlow}, inset 0 0 10px ${bgGlow}` : undefined }}
    >
      <div className="flex justify-between items-center">
        <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Margin
          <InfoTooltip 
            position="bottom"
            content={
              <div className="space-y-1.5">
                <div className="font-medium text-gray-200">Margin Capital</div>
                <p className="text-terminal-muted">Capital required to hold your position. Higher inventory = more margin used = less room for additional risk.</p>
                <div className="text-[10px] pt-1 border-t border-terminal-border/50 text-amber-500/80">
                  💡 At 100% utilization, you cannot take new positions. In real markets, exceeding limits triggers forced liquidation.
                </div>
              </div>
            }
          />
        </h3>
        <span className={`text-xs font-mono ${textColor}`}>
          {utilizationPercent.toFixed(0)}%
        </span>
      </div>

      {/* Margin utilization bar */}
      <div className="h-2 bg-terminal-bg rounded-full overflow-hidden">
        <div 
          className={`h-full transition-all duration-200 ${barColor} ${isCritical ? 'animate-pulse' : ''}`}
          style={{ width: `${Math.min(utilizationPercent, 100)}%` }}
        />
      </div>

      {/* Labels */}
      <div className="flex justify-between text-xs">
        <div className="text-terminal-muted">
          Used: <span className="text-white font-mono">${formatNumber(usedMargin)}</span>
        </div>
        <div className="text-terminal-muted">
          Avail: <span className={`font-mono ${textColor}`}>${formatNumber(availableMargin)}</span>
        </div>
      </div>

      {/* Warning messages */}
      {isCritical && (
        <div className="text-xs text-center py-1 rounded bg-red-600/20 text-red-400 animate-pulse">
          ⛔ MARGIN CALL - Cannot take new risk
        </div>
      )}
      {isDanger && !isCritical && (
        <div className="text-xs text-center py-1 rounded bg-terminal-red/20 text-terminal-red">
          ⚠️ High margin usage - reduce position
        </div>
      )}
      {isWarning && !isDanger && (
        <div className="text-xs text-center py-1 rounded bg-terminal-yellow/20 text-terminal-yellow">
          💡 Margin building - watch position size
        </div>
      )}
    </div>
  );
}

function formatNumber(num: number): string {
  if (Math.abs(num) >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  }
  if (Math.abs(num) >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toFixed(0);
}

export const MarginIndicator = memo(MarginIndicatorComponent);

