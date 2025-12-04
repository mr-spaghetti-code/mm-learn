import { memo, useEffect, useState } from 'react';
import { LevelResult, TIER_COLORS } from '../game/types';
import { Level } from '../game/types';
import { formatTime, formatPnLWithSign } from '../game/scoring';

interface ResultsScreenProps {
  result: LevelResult;
  level: Level;
  onRetry: () => void;
  onNextLevel: () => void;
  onBackToLevels: () => void;
  hasNextLevel: boolean;
}

function ResultsScreenComponent({
  result,
  level,
  onRetry,
  onNextLevel,
  onBackToLevels,
  hasNextLevel,
}: ResultsScreenProps) {
  const [showStars, setShowStars] = useState(0);
  const [showContent, setShowContent] = useState(false);

  // Animate stars appearing
  useEffect(() => {
    if (result.success) {
      const timers: ReturnType<typeof setTimeout>[] = [];
      for (let i = 1; i <= result.stars; i++) {
        timers.push(setTimeout(() => setShowStars(i), i * 400));
      }
      timers.push(setTimeout(() => setShowContent(true), result.stars * 400 + 300));
      return () => timers.forEach(clearTimeout);
    } else {
      setShowContent(true);
    }
  }, [result.success, result.stars]);

  const { stats } = result;
  const tierColor = TIER_COLORS[level.tier];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-terminal-bg">
      <div className="w-full max-w-2xl">
        {/* Result header */}
        <div className="text-center mb-8">
          {result.success ? (
            <>
              <div className="text-6xl mb-4 animate-bounce">🎉</div>
              <h1 className="text-4xl font-bold text-terminal-green mb-2">
                Level Complete!
              </h1>
              <p className="text-terminal-muted">{level.name}</p>
            </>
          ) : (
            <>
              <div className="text-6xl mb-4">💥</div>
              <h1 className="text-4xl font-bold text-terminal-red mb-2">
                Level Failed
              </h1>
              <p className="text-terminal-muted">{result.failReason}</p>
            </>
          )}
        </div>

        {/* Stars */}
        {result.success && (
          <div className="flex justify-center gap-4 mb-8">
            {[1, 2, 3].map(i => (
              <div
                key={i}
                className={`text-5xl transition-all duration-300 ${
                  i <= showStars
                    ? 'text-terminal-yellow scale-100 opacity-100'
                    : 'text-gray-700 scale-75 opacity-30'
                }`}
                style={{
                  transform: i <= showStars ? 'scale(1) rotate(0deg)' : 'scale(0.5) rotate(-180deg)',
                  transitionDelay: `${(i - 1) * 200}ms`,
                }}
              >
                ★
              </div>
            ))}
          </div>
        )}

        {/* Stats and content */}
        <div
          className={`transition-all duration-500 ${
            showContent ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          {/* Main stats card */}
          <div className="bg-terminal-surface border border-terminal-border rounded-xl p-6 mb-6">
            <div className="grid grid-cols-4 gap-4 mb-6">
              <div className="text-center">
                <div className="text-xs text-terminal-muted mb-1">Final P&L</div>
                <div className={`text-2xl font-mono font-bold ${
                  stats.pnl >= 0 ? 'text-terminal-green' : 'text-terminal-red'
                }`}>
                  {formatPnLWithSign(stats.pnl)}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs text-terminal-muted mb-1">Trades</div>
                <div className="text-2xl font-mono font-bold text-white">
                  {stats.tradeCount}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs text-terminal-muted mb-1">Max Drawdown</div>
                <div className={`text-2xl font-mono font-bold ${
                  stats.maxDrawdown < 30 ? 'text-terminal-green' : 
                  stats.maxDrawdown < 60 ? 'text-terminal-yellow' : 'text-terminal-red'
                }`}>
                  -${stats.maxDrawdown.toFixed(2)}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs text-terminal-muted mb-1">Time</div>
                <div className="text-2xl font-mono font-bold text-white">
                  {formatTime(stats.timeElapsed)}
                </div>
              </div>
            </div>

            {/* P&L breakdown */}
            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-terminal-border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-terminal-yellow" />
                  <span className="text-sm text-gray-400">Spread P&L</span>
                </div>
                <span className={`font-mono ${stats.spreadPnl >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                  {formatPnLWithSign(stats.spreadPnl)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-purple-400" />
                  <span className="text-sm text-gray-400">Inventory P&L</span>
                </div>
                <span className={`font-mono ${stats.inventoryPnl >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                  {formatPnLWithSign(stats.inventoryPnl)}
                </span>
              </div>
            </div>

            {/* Additional stats */}
            <div className="grid grid-cols-3 gap-4 pt-4 mt-4 border-t border-terminal-border text-sm">
              <div>
                <span className="text-terminal-muted">Max Inventory: </span>
                <span className="font-mono text-white">±{stats.maxInventory}</span>
              </div>
              <div>
                <span className="text-terminal-muted">Avg Inventory: </span>
                <span className="font-mono text-white">±{stats.avgInventory.toFixed(0)}</span>
              </div>
              <div>
                <span className="text-terminal-muted">Buy/Sell: </span>
                <span className="font-mono text-white">{stats.buyCount}/{stats.sellCount}</span>
              </div>
            </div>
          </div>

          {/* Learning insight */}
          <div
            className="rounded-xl p-5 mb-6"
            style={{ backgroundColor: `${tierColor}10`, borderColor: `${tierColor}30` }}
          >
            <div className="flex items-start gap-3">
              <span className="text-2xl">💡</span>
              <div>
                <h3 className="font-semibold text-white mb-1">Key Takeaway</h3>
                <p className="text-sm text-gray-300 leading-relaxed">
                  {result.learningFeedback}
                </p>
              </div>
            </div>
          </div>

          {/* Star conditions breakdown (if successful) */}
          {result.success && (
            <div className="bg-terminal-surface border border-terminal-border rounded-xl p-4 mb-6">
              <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider mb-3">
                Star Progress
              </h3>
              <div className="space-y-2">
                {level.starConditions.map((star) => {
                  const earned = star.stars <= result.stars;
                  return (
                    <div key={star.stars} className="flex items-center gap-3">
                      <span className={earned ? 'text-terminal-yellow' : 'text-gray-700'}>
                        {'★'.repeat(star.stars)}
                      </span>
                      <span className={`text-sm ${earned ? 'text-gray-300' : 'text-gray-600'}`}>
                        {star.description}
                      </span>
                      {earned && (
                        <span className="text-terminal-green text-xs">✓</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex justify-center gap-4">
            <button
              onClick={onBackToLevels}
              className="px-6 py-3 rounded-xl text-sm text-gray-400 hover:text-white hover:bg-terminal-border transition-colors"
            >
              Back to Levels
            </button>
            <button
              onClick={onRetry}
              className="px-6 py-3 rounded-xl text-sm font-medium bg-terminal-surface border border-terminal-border hover:border-terminal-blue transition-colors"
            >
              Retry Level
            </button>
            {result.success && hasNextLevel && (
              <button
                onClick={onNextLevel}
                className="px-8 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-terminal-blue to-terminal-green text-white hover:opacity-90 transition-opacity"
              >
                Next Level →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export const ResultsScreen = memo(ResultsScreenComponent);

