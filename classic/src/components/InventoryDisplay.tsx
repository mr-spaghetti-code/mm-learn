import { memo, useMemo } from 'react';
import { AreaChart, Area, ResponsiveContainer, YAxis, ReferenceLine } from 'recharts';
import { InventoryPoint } from '../simulation/types';
import { InfoTooltip } from './Tooltip';

interface InventoryDisplayProps {
  inventory: number;
  inventoryHistory: InventoryPoint[];
  maxInventory: number;
}

function InventoryDisplayComponent({ inventory, inventoryHistory, maxInventory }: InventoryDisplayProps) {
  // Calculate intensity (0-1) based on inventory relative to max
  const intensity = Math.min(Math.abs(inventory) / maxInventory, 1);
  
  // Determine color and direction
  const isLong = inventory > 0;
  const isShort = inventory < 0;
  const isFlat = inventory === 0;
  
  // Dynamic styles based on inventory
  const inventoryColor = isLong 
    ? 'text-terminal-green' 
    : isShort 
    ? 'text-terminal-red' 
    : 'text-gray-400';
    
  const bgGlow = isLong
    ? `rgba(0, 255, 136, ${intensity * 0.2})`
    : isShort
    ? `rgba(255, 51, 102, ${intensity * 0.2})`
    : 'transparent';

  // Format chart data
  const chartData = useMemo(() => 
    inventoryHistory.slice(-60).map((p, i) => ({
      index: i,
      value: p.inventory,
    })),
    [inventoryHistory]
  );

  // Position label
  const positionLabel = isLong ? 'LONG' : isShort ? 'SHORT' : 'FLAT';
  
  // Warning thresholds
  const isWarning = intensity > 0.5;
  const isDanger = intensity > 0.8;

  return (
    <div 
      className="bg-terminal-surface rounded-lg border border-terminal-border p-4 space-y-2 transition-all duration-300 h-full overflow-hidden flex flex-col"
      style={{ boxShadow: isDanger ? `0 0 20px ${bgGlow}, inset 0 0 20px ${bgGlow}` : `0 0 10px ${bgGlow}` }}
      data-tutorial-target="inventory"
    >
      <div className="flex justify-between items-center flex-shrink-0">
        <h2 className="text-sm font-semibold text-terminal-muted uppercase tracking-wider flex items-center gap-1">
          Inventory
          <InfoTooltip 
            position="bottom"
            content={
              <div className="space-y-1.5">
                <div className="font-medium text-gray-200">Position Risk</div>
                <p className="text-terminal-muted">Your current position. <span className="text-terminal-green">LONG</span> = you own shares, profit if price rises. <span className="text-terminal-red">SHORT</span> = you owe shares, profit if price falls.</p>
                <div className="text-[10px] pt-1 border-t border-terminal-border/50 text-amber-500/80">
                  💡 Inventory is the primary risk in market making. Keep it near zero to minimize exposure to price moves.
                </div>
              </div>
            }
          />
        </h2>
        <div className="flex items-center gap-1.5">
          {isWarning && (
            <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${
              isDanger 
                ? 'bg-terminal-red/20 text-terminal-red animate-pulse' 
                : 'bg-terminal-yellow/20 text-terminal-yellow'
            }`}>
              {isDanger ? '⚠️ RISK' : '⚡'}
            </span>
          )}
          <span className={`text-xs font-bold px-2 py-0.5 rounded ${
            isLong ? 'bg-terminal-green/20 text-terminal-green' :
            isShort ? 'bg-terminal-red/20 text-terminal-red' :
            'bg-gray-700 text-gray-400'
          }`}>
            {positionLabel}
          </span>
        </div>
      </div>

      {/* Big inventory number */}
      <div className="text-center py-1 flex-shrink-0">
        <div 
          className={`text-3xl font-mono font-bold transition-all duration-200 ${inventoryColor} ${
            isDanger ? 'animate-pulse' : ''
          }`}
        >
          {inventory >= 0 ? '+' : ''}{inventory.toLocaleString()}
        </div>
        <div className="text-xs text-terminal-muted">
          shares
        </div>
      </div>

      {/* Inventory gauge */}
      <div className="space-y-1 flex-shrink-0">
        <div className="flex justify-between text-xs text-terminal-muted">
          <span>-{maxInventory}</span>
          <span>0</span>
          <span>+{maxInventory}</span>
        </div>
        <div className="h-2 bg-terminal-bg rounded-full overflow-hidden relative">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-0.5 h-full bg-gray-600"></div>
          </div>
          <div 
            className={`h-full transition-all duration-100 ${
              isLong ? 'bg-terminal-green' : isShort ? 'bg-terminal-red' : ''
            }`}
            style={{
              width: `${intensity * 50}%`,
              marginLeft: isShort ? `${50 - intensity * 50}%` : '50%',
            }}
          />
        </div>
      </div>

      {/* Mini sparkline */}
      <div className="flex-1 min-h-0 -mx-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 2, right: 5, left: 5, bottom: 2 }}>
            <defs>
              <linearGradient id="inventoryGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={isLong ? '#00ff88' : '#ff3366'} stopOpacity={0.3}/>
                <stop offset="95%" stopColor={isLong ? '#00ff88' : '#ff3366'} stopOpacity={0}/>
              </linearGradient>
            </defs>
            <YAxis domain={[-maxInventory, maxInventory]} hide />
            <ReferenceLine y={0} stroke="#374151" strokeDasharray="3 3" />
            <Area
              type="monotone"
              dataKey="value"
              stroke={isFlat ? '#6b7280' : isLong ? '#00ff88' : '#ff3366'}
              fill="url(#inventoryGradient)"
              strokeWidth={1.5}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export const InventoryDisplay = memo(InventoryDisplayComponent);

