import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useSimulation } from './hooks/useSimulation';
import { useGameState } from './hooks/useGameState';
import { PriceChart } from './components/PriceChart';
import { QuoteControls } from './components/QuoteControls';
import { InventoryDisplay } from './components/InventoryDisplay';
import { PnLDisplay } from './components/PnLDisplay';
import { TradeBlotter } from './components/TradeBlotter';
import { SimControls } from './components/SimControls';
import { SettingsPanel } from './components/SettingsPanel';
import { LevelSelect } from './components/LevelSelect';
import { GameHUD } from './components/GameHUD';
import { ResultsScreen } from './components/ResultsScreen';
import { TutorialOverlay } from './components/TutorialOverlay';
import { HedgeControls } from './components/HedgeControls';
import { MarginIndicator } from './components/MarginIndicator';
import { HelpModal } from './components/HelpModal';
import { OnboardingModal } from './components/OnboardingModal';
import { getLevel } from './game/levels';
import { getSkewAdvice } from './simulation/skewAdvisor';

const ONBOARDING_STORAGE_KEY = 'mm-simulator-onboarding-seen';

function App() {
  const {
    state: simState,
    pythState,
    currentPreset,
    toggleRunning,
    changeSpeed,
    setQuote,
    changeConfig,
    selectPreset,
    reset: resetSimulation,
    resetWithConfig,
    play: playSimulation,
    pause: pauseSimulation,
    setPriceSource,
    disconnectFromPyth,
    hedge,
    getHedgeCost,
  } = useSimulation();

  const {
    gameState,
    levelResult,
    eventWarnings,
    startLevel,
    updateGameTick,
    countdownTick,
    pauseGame,
    resumeGame,
    quitLevel,
    goToLevelSelect,
    goToSandbox,
    nextTutorialStep,
    skipTutorial,
    getNextLevelId,
  } = useGameState();

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => {
    // Show onboarding on first visit
    try {
      return !localStorage.getItem(ONBOARDING_STORAGE_KEY);
    } catch {
      return true;
    }
  });
  const lastTickRef = useRef<number>(0);
  const countdownIntervalRef = useRef<number | null>(null);
  
  // Memoize hedge cost calculation
  const hedgeCost = useMemo(() => getHedgeCost(), [getHedgeCost]);
  
  // Memoize skew advice calculation
  const skewAdvice = useMemo(() => getSkewAdvice(simState), [simState]);

  // Handle countdown
  useEffect(() => {
    if (gameState.mode === 'countdown') {
      // Clear any existing interval
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
      
      // Start countdown interval
      countdownIntervalRef.current = window.setInterval(() => {
        countdownTick();
      }, 1000);
      
      return () => {
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
      };
    } else {
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
    }
  }, [gameState.mode, countdownTick]);

  // Handle game tick updates
  useEffect(() => {
    if (gameState.mode === 'playing' && simState.isRunning) {
      const now = Date.now();
      // Only update every 100ms to avoid excessive updates
      if (now - lastTickRef.current > 100) {
        updateGameTick(simState, changeConfig);
        lastTickRef.current = now;
      }
    }
  }, [gameState.mode, simState, updateGameTick, changeConfig]);

  // Sync game pause state with simulation - only start when playing (not countdown or tutorial)
  useEffect(() => {
    if (gameState.mode === 'paused' && simState.isRunning) {
      pauseSimulation();
    } else if (gameState.mode === 'playing' && !simState.isRunning && gameState.currentLevel && !gameState.showTutorial) {
      // Only start simulation when playing AND tutorial is done
      playSimulation();
    } else if (gameState.mode === 'countdown' && simState.isRunning) {
      pauseSimulation();
    } else if (gameState.showTutorial && simState.isRunning) {
      // Pause simulation while tutorial is showing
      pauseSimulation();
    }
  }, [gameState.mode, simState.isRunning, gameState.currentLevel, gameState.showTutorial, pauseSimulation, playSimulation]);

  const handleQuoteChange = useCallback(
    (spread: number, offset: number) => {
      setQuote(spread, offset);
    },
    [setQuote]
  );

  const handleStartLevel = useCallback((level: typeof gameState.currentLevel) => {
    if (!level) return;
    
    // Disconnect from Pyth if connected - campaign always uses simulation mode
    disconnectFromPyth();
    
    // Get level config
    const levelConfig = startLevel(level.id);
    if (levelConfig) {
      // Reset simulation with level config (including startingInventory)
      // Force simulation mode for campaign - levels are calibrated for controlled price dynamics
      resetWithConfig({ ...levelConfig, priceSource: 'simulation' });
      
      // Start the simulation
      setTimeout(() => {
        playSimulation();
      }, 100);
    }
  }, [startLevel, resetWithConfig, playSimulation, disconnectFromPyth]);

  const handleRetryLevel = useCallback(() => {
    if (gameState.currentLevel) {
      handleStartLevel(gameState.currentLevel);
    }
  }, [gameState.currentLevel, handleStartLevel]);

  const handleNextLevel = useCallback(() => {
    const nextId = getNextLevelId();
    if (nextId) {
      const nextLevel = getLevel(nextId);
      if (nextLevel) {
        handleStartLevel(nextLevel);
      }
    }
  }, [getNextLevelId, handleStartLevel]);

  const handlePauseGame = useCallback(() => {
    pauseGame();
    pauseSimulation();
  }, [pauseGame, pauseSimulation]);

  const handleResumeGame = useCallback(() => {
    resumeGame();
    playSimulation();
  }, [resumeGame, playSimulation]);

  const handleQuitLevel = useCallback(() => {
    pauseSimulation();
    quitLevel();
    // Reset simulation to default sandbox settings
    resetSimulation();
  }, [pauseSimulation, quitLevel, resetSimulation]);
  
  const handleGoToSandbox = useCallback(() => {
    goToSandbox();
    // Reset simulation to default sandbox settings
    resetSimulation();
  }, [goToSandbox, resetSimulation]);

  const handleCloseOnboarding = useCallback(() => {
    setIsOnboardingOpen(false);
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  const handleOnboardingPlayCampaign = useCallback(() => {
    handleCloseOnboarding();
    goToLevelSelect();
  }, [handleCloseOnboarding, goToLevelSelect]);

  const handleOnboardingStartSandbox = useCallback(() => {
    handleCloseOnboarding();
    goToSandbox();
    resetSimulation();
  }, [handleCloseOnboarding, goToSandbox, resetSimulation]);

  // Render based on game mode
  if (gameState.mode === 'level_select') {
    return (
      <LevelSelect
        playerProgress={gameState.playerProgress}
        onSelectLevel={handleStartLevel}
        onStartSandbox={handleGoToSandbox}
      />
    );
  }

  if (gameState.mode === 'results' && levelResult && gameState.currentLevel) {
    const nextLevelId = getNextLevelId();
    return (
      <ResultsScreen
        result={levelResult}
        level={gameState.currentLevel}
        onRetry={handleRetryLevel}
        onNextLevel={handleNextLevel}
        onBackToLevels={goToLevelSelect}
        hasNextLevel={nextLevelId !== null}
      />
    );
  }

  // Countdown screen
  if (gameState.mode === 'countdown' && gameState.currentLevel) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-terminal-bg">
        <div className="text-center">
          <div className="mb-4 text-terminal-muted text-sm uppercase tracking-wider">
            Level {gameState.currentLevel.id}
          </div>
          <h1 className="text-4xl font-bold text-white mb-2">
            {gameState.currentLevel.name}
          </h1>
          <p className="text-terminal-muted mb-8 max-w-md">
            {gameState.currentLevel.description}
          </p>
          
          {/* Objectives preview */}
          <div className="mb-8 bg-terminal-surface rounded-lg p-4 max-w-sm mx-auto">
            <h3 className="text-xs font-semibold text-terminal-muted uppercase tracking-wider mb-3">
              Objectives
            </h3>
            <ul className="space-y-2 text-left">
              {gameState.currentLevel.objectives.map((obj, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-gray-300">
                  <span className="text-terminal-green">●</span>
                  {obj.description}
                </li>
              ))}
            </ul>
          </div>
          
          {/* Countdown */}
          <div className="relative">
            <div 
              className="text-9xl font-bold text-terminal-blue animate-pulse"
              style={{
                textShadow: '0 0 60px rgba(0, 212, 255, 0.5)',
              }}
            >
              {gameState.countdownValue}
            </div>
            <div className="mt-4 text-terminal-muted">Get ready...</div>
          </div>
          
          {/* Cancel button */}
          <button
            onClick={handleQuitLevel}
            className="mt-8 px-6 py-2 text-sm text-gray-500 hover:text-gray-300 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const isInLevel = gameState.mode === 'playing' || gameState.mode === 'paused';
  const currentLevel = gameState.currentLevel;

  return (
    <div className="h-screen flex flex-col bg-terminal-bg text-white overflow-hidden">
      {/* Header - different for game vs sandbox */}
      {isInLevel && currentLevel ? (
        // Game mode HUD
        <GameHUD
          level={currentLevel}
          timeRemaining={gameState.timeRemaining}
          timeElapsed={(Date.now() - gameState.levelStartTime) / 1000}
          objectives={gameState.objectives}
          currentPnL={simState.totalPnL}
          maxDrawdown={gameState.stats.maxDrawdown}
          inventory={simState.inventory}
          stats={gameState.stats}
          activeEvents={gameState.activeEvents}
          eventWarnings={eventWarnings}
          onPause={handlePauseGame}
          onQuit={handleQuitLevel}
        />
      ) : (
        // Sandbox header
        <header className="flex-shrink-0 border-b border-terminal-border bg-terminal-surface/50 backdrop-blur-sm sticky top-0 z-40">
          <div className="max-w-[1800px] mx-auto px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-terminal-blue to-terminal-green flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                </div>
                <div>
                  <h1 className="text-lg font-bold text-white">Market Making Simulator</h1>
                  <p className="text-xs text-terminal-muted">Sandbox Mode - Free Practice</p>
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setIsOnboardingOpen(true)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-terminal-muted hover:text-white hover:bg-terminal-border transition-colors"
                  title="Show intro"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>
                <button
                  onClick={() => setIsHelpOpen(true)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-terminal-muted hover:text-white hover:bg-terminal-border transition-colors"
                  title="How to play"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>
                <button
                  onClick={goToLevelSelect}
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-gradient-to-r from-terminal-blue to-terminal-green text-white hover:opacity-90 transition-opacity"
                >
                  Play Campaign
                </button>
                <div className="hidden md:flex items-center gap-6 text-sm">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${simState.isRunning ? 'bg-terminal-green animate-pulse' : 'bg-gray-500'}`} />
                    <span className="text-terminal-muted">
                      {simState.isRunning ? 'Live' : 'Paused'}
                    </span>
                  </div>
                  {simState.config.priceSource === 'pyth' && (
                    <div className="flex items-center gap-2 px-2 py-1 rounded bg-gradient-to-r from-[#E6007A]/20 to-[#9747FF]/20 border border-[#9747FF]/30">
                      <svg className="w-3 h-3 text-[#E6007A]" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                      </svg>
                      <span className="text-xs font-medium text-[#E6007A]">Pyth GOOG</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* Main content */}
      <main className={`flex-1 flex flex-col max-w-[1800px] w-full mx-auto p-4 pb-6 gap-4 overflow-hidden ${isInLevel ? 'pt-2' : ''}`}>
        {/* Controls bar (only in sandbox) */}
        {!isInLevel && (
          <div className="flex-shrink-0">
            <SimControls
              isRunning={simState.isRunning}
              speed={simState.speed}
              priceSource={simState.config.priceSource}
              pythState={pythState}
              currentPreset={currentPreset}
              onToggleRunning={toggleRunning}
              onSpeedChange={changeSpeed}
              onReset={resetSimulation}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onPriceSourceChange={setPriceSource}
              onPresetSelect={selectPreset}
            />
          </div>
        )}

        {/* Main grid layout - takes remaining space */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
          {/* Price Chart - spans 8 columns on large screens, fills available height */}
          <div className="lg:col-span-8 min-h-0 h-full">
            <PriceChart
              priceHistory={simState.priceHistory}
              fillMarkers={simState.fillMarkers}
              quote={simState.quote}
              currentPrice={simState.truePrice}
              showTruePrice={simState.config.showTruePrice}
              estimatedFairValue={simState.estimatedFairValue}
              fairValueConfidence={simState.fairValueConfidence}
              competitorQuotes={simState.competitorQuotes}
            />
          </div>

          {/* Right sidebar - Quote Controls, Margin & Hedge */}
          <div className="lg:col-span-4 space-y-4 overflow-y-auto max-h-full">
            <QuoteControls
              quote={simState.quote}
              currentPrice={simState.truePrice}
              inventory={simState.inventory}
              onQuoteChange={handleQuoteChange}
              skewAdvice={skewAdvice}
            />
            <MarginIndicator
              usedMargin={simState.usedMargin}
              availableMargin={simState.availableMargin}
              marginUtilization={simState.marginUtilization}
              totalCapital={simState.config.totalCapital}
              enabled={simState.config.enableMarginConstraints}
            />
            {simState.config.enableHedging && (
              <HedgeControls
                hedgeInstrument={simState.hedgeInstrument}
                inventory={simState.inventory}
                enabled={simState.config.enableHedging}
                estimatedCost={hedgeCost.estimatedCost}
                hedgePrice={hedgeCost.hedgePrice}
                onHedge={hedge}
              />
            )}
          </div>
        </div>

        {/* Bottom row - P&L, Trade Blotter & Inventory - fixed height */}
        <div className="flex-shrink-0 grid grid-cols-1 lg:grid-cols-3 gap-4 h-[200px]">
          <PnLDisplay
            totalPnL={simState.totalPnL}
            realizedPnL={simState.realizedPnL}
            unrealizedPnL={simState.unrealizedPnL}
            spreadPnL={simState.spreadPnL}
            inventoryPnL={simState.inventoryPnL}
            pnlHistory={simState.pnlHistory}
          />
          <TradeBlotter
            trades={simState.trades}
            tradeCount={simState.tradeCount}
            buyCount={simState.buyCount}
            sellCount={simState.sellCount}
          />
          <InventoryDisplay
            inventory={simState.inventory}
            inventoryHistory={simState.inventoryHistory}
            maxInventory={simState.config.maxInventory}
          />
        </div>

      </main>

      {/* Onboarding Modal */}
      {isOnboardingOpen && (
        <OnboardingModal
          onClose={handleCloseOnboarding}
          onPlayCampaign={handleOnboardingPlayCampaign}
          onStartSandbox={handleOnboardingStartSandbox}
        />
      )}

      {/* Help Modal */}
      {isHelpOpen && (
        <HelpModal
          onClose={() => setIsHelpOpen(false)}
          onPlayCampaign={() => {
            setIsHelpOpen(false);
            goToLevelSelect();
          }}
        />
      )}

      {/* Tutorial overlay */}
      {gameState.showTutorial && currentLevel?.tutorialSteps && currentLevel.tutorialSteps[gameState.tutorialStep] && (
        <TutorialOverlay
          step={currentLevel.tutorialSteps[gameState.tutorialStep]!}
          currentIndex={gameState.tutorialStep}
          totalSteps={currentLevel.tutorialSteps.length}
          onNext={nextTutorialStep}
          onSkip={skipTutorial}
        />
      )}

      {/* Pause overlay */}
      {gameState.mode === 'paused' && currentLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-terminal-surface border border-terminal-border rounded-xl p-8 text-center">
            <h2 className="text-2xl font-bold text-white mb-2">Paused</h2>
            <p className="text-terminal-muted mb-6">Level: {currentLevel.name}</p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={handleQuitLevel}
                className="px-6 py-3 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-terminal-border transition-colors"
              >
                Quit Level
              </button>
              <button
                onClick={handleResumeGame}
                className="px-8 py-3 rounded-lg text-sm font-semibold bg-terminal-green text-black hover:opacity-90 transition-opacity"
              >
                Resume
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings modal (sandbox only) */}
      {!isInLevel && (
        <SettingsPanel
          isOpen={isSettingsOpen}
          config={simState.config}
          onClose={() => setIsSettingsOpen(false)}
          onConfigChange={changeConfig}
          onPresetSelect={selectPreset}
        />
      )}
    </div>
  );
}

export default App;
