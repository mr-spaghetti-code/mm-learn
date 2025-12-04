import { memo, useState } from 'react';
import { Level, PlayerProgress, TIER_NAMES, TIER_COLORS } from '../game/types';
import { LEVELS, isLevelUnlocked } from '../game/levels';

interface LevelSelectProps {
  playerProgress: PlayerProgress;
  onSelectLevel: (level: Level) => void;
  onStartSandbox: () => void;
}

function LevelSelectComponent({ playerProgress, onSelectLevel, onStartSandbox }: LevelSelectProps) {
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);

  const levelsByTier = [1, 2, 3, 4].map(tier => ({
    tier,
    name: TIER_NAMES[tier],
    color: TIER_COLORS[tier],
    levels: LEVELS.filter(l => l.tier === tier),
  }));

  const totalStars = Object.values(playerProgress.completedLevels).reduce((sum, l) => sum + l.stars, 0);
  const maxStars = LEVELS.length * 3;

  return (
    <div className="min-h-screen bg-terminal-bg text-white">
      {/* Header */}
      <header className="border-b border-terminal-border bg-terminal-surface/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-terminal-blue to-terminal-green flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold">Market Making Simulator</h1>
                <p className="text-sm text-terminal-muted">Learn to trade like a pro</p>
              </div>
            </div>

            {/* Progress display */}
            <div className="flex items-center gap-6">
              <div className="text-right">
                <div className="text-xs text-terminal-muted">Total Stars</div>
                <div className="flex items-center gap-1">
                  <span className="text-xl font-bold text-terminal-yellow">{totalStars}</span>
                  <span className="text-terminal-muted">/ {maxStars}</span>
                  <span className="text-terminal-yellow">⭐</span>
                </div>
              </div>
              <button
                onClick={onStartSandbox}
                className="px-4 py-2 rounded-lg bg-terminal-surface border border-terminal-border hover:border-terminal-blue transition-colors text-sm"
              >
                Sandbox Mode
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Tiers */}
        <div className="space-y-8">
          {levelsByTier.map(({ tier, name, color, levels }) => (
            <div key={tier} className="space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-2 h-8 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <div>
                  <h2 className="text-lg font-bold" style={{ color }}>
                    Tier {tier}: {name}
                  </h2>
                  <p className="text-xs text-terminal-muted">
                    {levels.filter(l => (playerProgress.completedLevels[l.id]?.stars ?? 0) > 0).length} / {levels.length} completed
                  </p>
                </div>
              </div>

              {/* Level cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {levels.map(level => {
                  const isUnlocked = isLevelUnlocked(level.id, playerProgress.completedLevels);
                  const progress = playerProgress.completedLevels[level.id];
                  const stars = progress?.stars ?? 0;

                  return (
                    <button
                      key={level.id}
                      onClick={() => isUnlocked && setSelectedLevel(level)}
                      disabled={!isUnlocked}
                      className={`relative text-left p-4 rounded-xl border transition-all ${
                        isUnlocked
                          ? selectedLevel?.id === level.id
                            ? 'border-terminal-blue bg-terminal-blue/10 shadow-lg shadow-terminal-blue/20'
                            : 'border-terminal-border bg-terminal-surface hover:border-gray-600 hover:bg-terminal-surface/80'
                          : 'border-terminal-border/50 bg-terminal-bg opacity-50 cursor-not-allowed'
                      }`}
                    >
                      {/* Level number badge */}
                      <div
                        className="absolute -top-2 -left-2 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                        style={{ backgroundColor: isUnlocked ? color : '#374151' }}
                      >
                        {level.id}
                      </div>

                      {/* Lock icon for locked levels */}
                      {!isUnlocked && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <svg className="w-8 h-8 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                          </svg>
                        </div>
                      )}

                      <div className={!isUnlocked ? 'opacity-30' : ''}>
                        <h3 className="font-bold text-white mt-2">{level.name}</h3>
                        <p className="text-xs text-terminal-muted mt-0.5">{level.subtitle}</p>

                        {/* Stars */}
                        <div className="flex gap-1 mt-3">
                          {[1, 2, 3].map(i => (
                            <span
                              key={i}
                              className={`text-lg ${i <= stars ? 'text-terminal-yellow' : 'text-gray-700'}`}
                            >
                              ★
                            </span>
                          ))}
                        </div>

                        {/* Best P&L if completed */}
                        {progress && (
                          <div className="mt-2 text-xs text-terminal-green">
                            Best: +${progress.bestPnl.toFixed(2)}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Level preview modal */}
        {selectedLevel && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setSelectedLevel(null)}
            />
            <div className="relative bg-terminal-surface border border-terminal-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
              {/* Header with tier color */}
              <div
                className="px-6 py-4"
                style={{ backgroundColor: `${TIER_COLORS[selectedLevel.tier]}15` }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium" style={{ color: TIER_COLORS[selectedLevel.tier] }}>
                      Level {selectedLevel.id} • {TIER_NAMES[selectedLevel.tier]}
                    </div>
                    <h2 className="text-2xl font-bold text-white mt-1">{selectedLevel.name}</h2>
                    <p className="text-sm text-terminal-muted">{selectedLevel.subtitle}</p>
                  </div>
                  <button
                    onClick={() => setSelectedLevel(null)}
                    className="text-gray-400 hover:text-white transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="px-6 py-5 space-y-5">
                {/* Description */}
                <p className="text-sm text-gray-300 leading-relaxed">
                  {selectedLevel.description}
                </p>

                {/* Duration */}
                <div className="flex items-center gap-2 text-sm">
                  <svg className="w-4 h-4 text-terminal-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="text-terminal-muted">Duration:</span>
                  <span className="text-white font-mono">
                    {selectedLevel.duration > 0 ? `${Math.floor(selectedLevel.duration / 60)}:${(selectedLevel.duration % 60).toString().padStart(2, '0')}` : 'Unlimited'}
                  </span>
                </div>

                {/* Objectives */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider">
                    Objectives
                  </h3>
                  <ul className="space-y-1.5">
                    {selectedLevel.objectives.map((obj, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <span className="text-terminal-green">●</span>
                        <span className="text-gray-300">{obj.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Fail conditions */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider">
                    Fail Conditions
                  </h3>
                  <ul className="space-y-1.5">
                    {selectedLevel.failConditions.map((cond, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <span className="text-terminal-red">●</span>
                        <span className="text-gray-300">{cond.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Star conditions */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider">
                    Star Ratings
                  </h3>
                  <ul className="space-y-1.5">
                    {selectedLevel.starConditions.map((star) => (
                      <li key={star.stars} className="flex items-center gap-2 text-sm">
                        <span className="text-terminal-yellow">{'★'.repeat(star.stars)}</span>
                        <span className="text-gray-300">{star.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Events warning */}
                {selectedLevel.events.length > 0 && (
                  <div className="bg-terminal-yellow/10 border border-terminal-yellow/30 rounded-lg p-3">
                    <div className="flex items-center gap-2 text-terminal-yellow text-sm font-medium">
                      <span>⚡</span>
                      <span>Dynamic Events</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      This level includes {selectedLevel.events.length} surprise event{selectedLevel.events.length > 1 ? 's' : ''} that will change market conditions mid-level.
                    </p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 bg-terminal-bg border-t border-terminal-border flex justify-end gap-3">
                <button
                  onClick={() => setSelectedLevel(null)}
                  className="px-4 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-terminal-border transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => onSelectLevel(selectedLevel)}
                  className="px-6 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-terminal-blue to-terminal-green text-white hover:opacity-90 transition-opacity"
                >
                  Start Level
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export const LevelSelect = memo(LevelSelectComponent);

