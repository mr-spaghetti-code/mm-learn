import { memo, useMemo } from 'react';
import { formatPnL } from '../simulation/math';
import { InfoTooltip } from './Tooltip';

interface PnLDisplayProps {
  totalPnL: number;
  realizedPnL: number;
  unrealizedPnL: number;
  spreadPnL: number;
  inventoryPnL: number;
  pnlHistory: { spread: number; inventory: number; total: number }[];
}

// Calculate Sharpe ratio from P&L history
// Uses a simplified calculation suitable for short game sessions
function calculateSharpe(pnlHistory: { total: number }[]): number {
  if (pnlHistory.length < 30) return 0;
  
  // Sample every 10th point to reduce noise and get meaningful "periods"
  const sampledPnL: number[] = [];
  for (let i = 0; i < pnlHistory.length; i += 10) {
    sampledPnL.push(pnlHistory[i]!.total);
  }
  
  if (sampledPnL.length < 5) return 0;
  
  // Calculate returns between sampled points
  const returns: number[] = [];
  for (let i = 1; i < sampledPnL.length; i++) {
    returns.push(sampledPnL[i]! - sampledPnL[i - 1]!);
  }
  
  if (returns.length < 3) return 0;
  
  const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / returns.length;
  const stdDev = Math.sqrt(variance);
  
  // Need meaningful volatility to calculate Sharpe
  if (stdDev < 0.1) {
    // Very low volatility - return a modest positive/negative based on direction
    if (Math.abs(meanReturn) < 0.01) return 0;
    return meanReturn > 0 ? Math.min(3, meanReturn * 10) : Math.max(-3, meanReturn * 10);
  }
  
  // Simple Sharpe: mean / stdDev, scaled to be intuitive for game
  // Multiply by sqrt(periods) to approximate session-length Sharpe
  const sessionFactor = Math.sqrt(returns.length);
  let sharpe = (meanReturn / stdDev) * sessionFactor;
  
  // Cap at reasonable display values
  return Math.max(-5, Math.min(5, sharpe));
}

// Generate SVG sparkline path from P&L data
function generateSparklinePath(
  data: number[],
  width: number,
  height: number,
  padding: number = 4
): { path: string; zeroY: number; min: number; max: number } {
  if (data.length < 2) {
    return { path: '', zeroY: height / 2, min: 0, max: 0 };
  }

  const min = Math.min(...data, 0); // Include 0 in range
  const max = Math.max(...data, 0);
  const range = max - min || 1;
  
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;
  
  const xStep = innerWidth / (data.length - 1);
  const yScale = innerHeight / range;
  
  // Calculate where y=0 line should be
  const zeroY = padding + (max - 0) * yScale;
  
  const points = data.map((value, i) => {
    const x = padding + i * xStep;
    const y = padding + (max - value) * yScale;
    return `${x},${y}`;
  });
  
  return {
    path: `M ${points.join(' L ')}`,
    zeroY,
    min,
    max,
  };
}

function PnLDisplayComponent({
  totalPnL,
  realizedPnL,
  unrealizedPnL,
  pnlHistory,
}: PnLDisplayProps) {
  const totalColor = totalPnL >= 0 ? 'text-terminal-green' : 'text-terminal-red';
  const realizedColor = realizedPnL >= 0 ? 'text-terminal-green' : 'text-terminal-red';
  const unrealizedColor = unrealizedPnL >= 0 ? 'text-terminal-green' : 'text-terminal-red';
  
  // Calculate Sharpe ratio from history
  const sharpeRatio = useMemo(() => calculateSharpe(pnlHistory), [pnlHistory]);
  const sharpeColor = sharpeRatio >= 1.5 ? 'text-terminal-green' : 
                      sharpeRatio >= 0.5 ? 'text-terminal-yellow' : 
                      sharpeRatio >= 0 ? 'text-gray-400' : 'text-terminal-red';
  
  // Generate sparkline data - sample to keep it performant
  const sparklineData = useMemo(() => {
    if (pnlHistory.length < 2) return [];
    const sampleRate = Math.max(1, Math.floor(pnlHistory.length / 100));
    return pnlHistory
      .filter((_, i) => i % sampleRate === 0 || i === pnlHistory.length - 1)
      .map(p => p.total);
  }, [pnlHistory]);
  
  const sparkline = useMemo(() => 
    generateSparklinePath(sparklineData, 140, 70, 6),
    [sparklineData]
  );
  
  const strokeColor = totalPnL >= 0 ? '#00ff88' : '#ff3366';
  const fillColor = totalPnL >= 0 ? 'rgba(0, 255, 136, 0.1)' : 'rgba(255, 51, 102, 0.1)';

  return (
    <div className="bg-terminal-surface rounded-lg border border-terminal-border p-4 h-full flex flex-col overflow-hidden" data-tutorial-target="pnl">
      {/* Header with Sharpe */}
      <div className="flex items-center justify-between flex-shrink-0">
        <h2 className="text-sm font-semibold text-terminal-muted uppercase tracking-wider">
          P&L
        </h2>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-terminal-muted flex items-center gap-1">
            Sharpe
            <InfoTooltip 
              position="left"
              content={
                <div className="space-y-1.5">
                  <div className="font-medium text-gray-200">Sharpe Ratio</div>
                  <p className="text-terminal-muted">Return divided by volatility. Measures risk-adjusted performance.</p>
                  <div className="text-[10px] space-y-0.5 pt-1 border-t border-terminal-border/50">
                    <div><span className="text-terminal-green">≥1.5</span> = Excellent</div>
                    <div><span className="text-terminal-yellow">0.5-1.5</span> = Good</div>
                    <div><span className="text-gray-400">0-0.5</span> = Mediocre</div>
                    <div><span className="text-terminal-red">&lt;0</span> = Losing money</div>
                  </div>
                </div>
              }
            />
          </span>
          <span className={`text-sm font-mono font-bold ${sharpeColor}`}>
            {sharpeRatio.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Main content: numbers on left, sparkline on right */}
      <div className="flex mt-2 flex-1 min-h-0">
        {/* Left side - Numbers (fixed width to prevent sparkline shifting) */}
        <div className="flex flex-col justify-center pr-3 border-r border-terminal-border/50 w-[145px] flex-shrink-0">
          {/* Total P&L */}
          <div className={`text-xl font-mono font-bold ${totalColor}`}>
            {formatPnL(totalPnL)}
          </div>
          
          {/* Realized / Unrealized stacked */}
          <div className="mt-1 text-xs space-y-0.5">
            <div className={`font-mono ${realizedColor} flex items-center gap-1`}>
              <span className="flex items-center gap-0.5">
                R
                <InfoTooltip 
                  position="right"
                  content={
                    <div className="space-y-1">
                      <div className="font-medium text-gray-200">Realized P&L</div>
                      <p className="text-terminal-muted">Locked-in profit/loss from closed positions. This is "real" money you've made or lost.</p>
                    </div>
                  }
                />
                :
              </span>
              {formatPnL(realizedPnL)}
            </div>
            <div className={`font-mono ${unrealizedColor} flex items-center gap-1`}>
              <span className="flex items-center gap-0.5">
                U
                <InfoTooltip 
                  position="right"
                  content={
                    <div className="space-y-1">
                      <div className="font-medium text-gray-200">Unrealized P&L</div>
                      <p className="text-terminal-muted">Paper profit/loss on open positions, marked to current price. Can evaporate if price moves against you.</p>
                    </div>
                  }
                />
                :
              </span>
              {formatPnL(unrealizedPnL)}
            </div>
          </div>
        </div>
        
        {/* Right side - Sparkline */}
        <div className="flex-1 flex flex-col items-center justify-center pl-3">
          <svg 
            width="100%" 
            height="70" 
            className="overflow-visible max-w-[160px]"
            viewBox="0 0 140 70"
            preserveAspectRatio="none"
          >
            {/* Zero line */}
            {sparklineData.length >= 2 && (
              <line
                x1="6"
                y1={sparkline.zeroY}
                x2="134"
                y2={sparkline.zeroY}
                stroke="#374151"
                strokeWidth="1"
                strokeDasharray="3,3"
              />
            )}
            
            {/* Fill area under/over the line */}
            {sparklineData.length >= 2 && (
              <path
                d={`${sparkline.path} L 134,${sparkline.zeroY} L 6,${sparkline.zeroY} Z`}
                fill={fillColor}
              />
            )}
            
            {/* Main line */}
            {sparklineData.length >= 2 && (
              <path
                d={sparkline.path}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            
            {/* Current value dot */}
            {sparklineData.length >= 2 && (
              <circle
                cx="134"
                cy={6 + (sparkline.max - sparklineData[sparklineData.length - 1]!) * (58 / (sparkline.max - sparkline.min || 1))}
                r="3"
                fill={strokeColor}
              />
            )}
            
            {/* No data message */}
            {sparklineData.length < 2 && (
              <text
                x="70"
                y="35"
                textAnchor="middle"
                fill="#6b7280"
                fontSize="10"
              >
                Waiting...
              </text>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}

export const PnLDisplay = memo(PnLDisplayComponent);

