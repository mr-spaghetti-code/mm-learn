import { memo, useEffect, useState, useMemo } from 'react';
import { Level, Objective, LevelEvent, LevelStats, ActiveEventInfo, TIER_COLORS } from '../game/types';
import { formatTime } from '../game/scoring';
import { getEventIcon, getEventColor } from '../game/events';

interface GameHUDProps {
  level: Level;
  timeRemaining: number;
  timeElapsed: number;
  objectives: Objective[];
  currentPnL: number;
  maxDrawdown: number;
  inventory: number;
  stats: LevelStats;
  activeEvents: ActiveEventInfo[];
  eventWarnings: LevelEvent[];
  onPause: () => void;
  onQuit: () => void;
}

function GameHUDComponent({
  level,
  timeRemaining,
  timeElapsed,
  objectives,
  currentPnL,
  maxDrawdown,
  inventory,
  stats,
  activeEvents,
  eventWarnings,
  onPause,
  onQuit,
}: GameHUDProps) {
  const [showWarning, setShowWarning] = useState<LevelEvent | null>(null);
  const [warningCountdown, setWarningCountdown] = useState<number>(5);

  // Show event warnings with countdown
  useEffect(() => {
    if (eventWarnings.length > 0) {
      const warning = eventWarnings[0];
      if (warning) {
        setShowWarning(warning);
        setWarningCountdown(5);
        
        // Start countdown
        const countdownInterval = setInterval(() => {
          setWarningCountdown(prev => {
            if (prev <= 1) {
              clearInterval(countdownInterval);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
        
        const hideTimer = setTimeout(() => {
          setShowWarning(null);
          clearInterval(countdownInterval);
        }, 5000);
        
        return () => {
          clearTimeout(hideTimer);
          clearInterval(countdownInterval);
        };
      }
    }
  }, [eventWarnings]);

  // Calculate star progress in real-time
  const starProgress = useMemo(() => {
    return level.starConditions.map((starCond) => {
      const earned = starCond.condition(stats);
      // Check if star is still achievable (simple heuristics)
      let achievable = true;
      const desc = starCond.description.toLowerCase();
      
      // Check for conditions that can become impossible
      if (desc.includes('never go negative') && stats.minPnl < 0) {
        achievable = false;
      }
      if (desc.includes('max drawdown') || desc.includes('drawdown under')) {
        const match = starCond.description.match(/\$(\d+)/);
        if (match?.[1] && stats.maxDrawdown >= parseInt(match[1])) {
          achievable = false;
        }
      }
      if (desc.includes('max inventory') || desc.includes('inventory under') || desc.includes('inventory stayed under')) {
        const match = starCond.description.match(/±?(\d+)/);
        if (match?.[1] && stats.maxInventory > parseInt(match[1])) {
          achievable = false;
        }
      }
      if (desc.includes('inventory breach') && stats.inventoryBreaches > 0) {
        achievable = false;
      }
      
      return { ...starCond, earned, achievable };
    });
  }, [level.starConditions, stats]);

  // Calculate health based on fail conditions
  const drawdownLimit = level.failConditions.find(f => f.type === 'max_drawdown')?.threshold ?? 100;
  const inventoryLimit = level.failConditions.find(f => f.type === 'inventory_breach')?.threshold ?? 1000;
  
  const drawdownHealth = Math.max(0, 1 - maxDrawdown / drawdownLimit);
  const inventoryHealth = Math.max(0, 1 - Math.abs(inventory) / inventoryLimit);
  const overallHealth = Math.min(drawdownHealth, inventoryHealth);

  // Progress toward objectives
  const objectivesProgress = objectives.filter(o => o.completed).length / objectives.length;

  // Time warning
  const isTimeLow = level.duration > 0 && timeRemaining < 30;

  return (
    <>
      {/* Top HUD bar */}
      <div className="bg-terminal-surface/90 backdrop-blur-sm border-b border-terminal-border px-4 py-2">
        <div className="flex items-center justify-between">
          {/* Left: Level info */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm"
                style={{ backgroundColor: `${TIER_COLORS[level.tier]}30`, color: TIER_COLORS[level.tier] }}
              >
                {level.id}
              </div>
              <div>
                <div className="text-sm font-semibold text-white">{level.name}</div>
                <div className="text-xs text-terminal-muted">{level.subtitle}</div>
              </div>
            </div>

            {/* Timer */}
            {level.duration > 0 && (
              <div className={`flex items-center gap-2 px-3 py-1 rounded-lg ${
                isTimeLow ? 'bg-terminal-red/20 animate-pulse' : 'bg-terminal-bg'
              }`}>
                <svg className="w-4 h-4 text-terminal-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className={`font-mono text-lg ${isTimeLow ? 'text-terminal-red' : 'text-white'}`}>
                  {formatTime(timeRemaining)}
                </span>
              </div>
            )}
          </div>

          {/* Center: Health bar */}
          <div className="flex-1 max-w-xs mx-8">
            <div className="flex items-center gap-2">
              <span className="text-xs text-terminal-muted">Health</span>
              <div className="flex-1 h-3 bg-terminal-bg rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    overallHealth > 0.5 ? 'bg-terminal-green' :
                    overallHealth > 0.25 ? 'bg-terminal-yellow' :
                    'bg-terminal-red animate-pulse'
                  }`}
                  style={{ width: `${overallHealth * 100}%` }}
                />
              </div>
              <span className="text-xs text-terminal-muted font-mono">
                {Math.round(overallHealth * 100)}%
              </span>
            </div>
          </div>

          {/* Right: Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={onPause}
              className="p-2 rounded-lg bg-terminal-bg hover:bg-terminal-border transition-colors"
              title="Pause"
            >
              <svg className="w-5 h-5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </button>
            <button
              onClick={onQuit}
              className="p-2 rounded-lg bg-terminal-bg hover:bg-terminal-red/20 hover:text-terminal-red transition-colors"
              title="Quit Level"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Objectives panel (floating) */}
      <div className="absolute top-20 left-4 z-30 bg-terminal-surface/95 backdrop-blur-sm border border-terminal-border rounded-lg p-3 min-w-[200px]">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider">
            Objectives
          </h3>
          <div className="text-xs text-terminal-muted">
            {objectives.filter(o => o.completed).length}/{objectives.length}
          </div>
        </div>
        
        <div className="space-y-2">
          {objectives.map((obj, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className={`mt-0.5 ${obj.completed ? 'text-terminal-green' : 'text-gray-600'}`}>
                {obj.completed ? '✓' : '○'}
              </span>
              <div className="flex-1">
                <div className={`text-xs ${obj.completed ? 'text-terminal-green' : 'text-gray-400'}`}>
                  {obj.description}
                </div>
                {!obj.completed && obj.current !== undefined && (
                  <div className="mt-1 h-1.5 bg-terminal-bg rounded-full overflow-hidden">
                    <div
                      className="h-full bg-terminal-blue transition-all duration-300"
                      style={{ width: `${Math.min(100, (obj.current / obj.target) * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Progress bar */}
        <div className="mt-3 pt-3 border-t border-terminal-border">
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 bg-terminal-bg rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-terminal-blue to-terminal-green transition-all duration-500"
                style={{ width: `${objectivesProgress * 100}%` }}
              />
            </div>
            <span className="text-xs text-terminal-muted">
              {Math.round(objectivesProgress * 100)}%
            </span>
          </div>
        </div>

        {/* Star progress indicator */}
        <div className="mt-3 pt-3 border-t border-terminal-border">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider">
              Stars
            </h3>
            <div className="flex gap-1">
              {starProgress.map((star, i) => (
                <span
                  key={i}
                  className={`text-lg transition-all duration-300 ${
                    star.earned
                      ? 'text-terminal-yellow scale-110'
                      : star.achievable
                      ? 'text-gray-600'
                      : 'text-gray-800 line-through opacity-50'
                  }`}
                  title={star.description}
                >
                  ★
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            {starProgress.map((star, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className={`${
                  star.earned 
                    ? 'text-terminal-yellow' 
                    : star.achievable 
                    ? 'text-gray-500' 
                    : 'text-gray-700 line-through'
                }`}>
                  {'★'.repeat(star.stars)}
                </span>
                <span className={`truncate ${
                  star.earned 
                    ? 'text-terminal-green' 
                    : star.achievable 
                    ? 'text-gray-400' 
                    : 'text-gray-600 line-through'
                }`}>
                  {star.description}
                </span>
                {star.earned && <span className="text-terminal-green">✓</span>}
                {!star.earned && !star.achievable && <span className="text-terminal-red">✗</span>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Active events indicator */}
      {activeEvents.length > 0 && (
        <div className="absolute top-20 right-4 z-30 space-y-2">
          {activeEvents.map((ae, i) => (
            <div
              key={i}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border animate-pulse"
              style={{
                backgroundColor: `${getEventColor(ae.event.type)}15`,
                borderColor: `${getEventColor(ae.event.type)}50`,
              }}
            >
              <span className="text-lg">{getEventIcon(ae.event.type)}</span>
              <div>
                <div className="text-xs font-semibold" style={{ color: getEventColor(ae.event.type) }}>
                  {ae.event.description}
                </div>
                <div className="text-xs text-terminal-muted">
                  {Math.ceil(ae.endTime - timeElapsed)}s remaining
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Event warning overlay */}
      {showWarning && (
        <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
          <div
            className="px-8 py-4 rounded-xl border-2 animate-bounce"
            style={{
              backgroundColor: `${getEventColor(showWarning.type)}20`,
              borderColor: getEventColor(showWarning.type),
            }}
          >
            <div className="flex items-center gap-4">
              <span className="text-4xl">{getEventIcon(showWarning.type)}</span>
              <div>
                <div
                  className="text-xl font-bold"
                  style={{ color: getEventColor(showWarning.type) }}
                >
                  {showWarning.warningText}
                </div>
                <div className="text-sm text-gray-400">
                  {showWarning.description}
                </div>
              </div>
              <div 
                className="w-14 h-14 rounded-full border-4 flex items-center justify-center text-2xl font-bold"
                style={{ 
                  borderColor: getEventColor(showWarning.type),
                  color: getEventColor(showWarning.type)
                }}
              >
                {warningCountdown}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick stats (bottom floating) */}
      <div className="absolute bottom-4 left-4 z-30 flex gap-2">
        <div className={`px-3 py-1.5 rounded-lg ${
          currentPnL >= 0 ? 'bg-terminal-green/20 text-terminal-green' : 'bg-terminal-red/20 text-terminal-red'
        }`}>
          <span className="text-xs opacity-70">P&L</span>
          <span className="ml-2 font-mono font-bold">
            {currentPnL >= 0 ? '+' : ''}${currentPnL.toFixed(2)}
          </span>
        </div>
        <div className={`px-3 py-1.5 rounded-lg ${
          maxDrawdown < drawdownLimit * 0.5 ? 'bg-terminal-bg' :
          maxDrawdown < drawdownLimit * 0.75 ? 'bg-terminal-yellow/20' :
          'bg-terminal-red/20'
        }`}>
          <span className="text-xs text-terminal-muted">Drawdown</span>
          <span className={`ml-2 font-mono font-bold ${
            maxDrawdown > drawdownLimit * 0.5 ? 'text-terminal-yellow' : 'text-gray-400'
          }`}>
            -${maxDrawdown.toFixed(2)}
          </span>
        </div>
      </div>
    </>
  );
}

export const GameHUD = memo(GameHUDComponent);

