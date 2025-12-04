import { useState, useCallback, useEffect, useRef } from 'react';
import {
  GameState,
  LevelResult,
  LevelStats,
  PlayerProgress,
  DEFAULT_PLAYER_PROGRESS,
  LevelEvent,
} from '../game/types';
import { getLevel, getNextLevel } from '../game/levels';
import {
  calculateStats,
  checkObjectiveProgress,
  checkFailConditions,
  checkVictory,
  createLevelResult,
} from '../game/scoring';
import {
  ActiveEvent,
  checkEventTriggers,
  checkEventExpiry,
  convertLevelConfig,
} from '../game/events';
import { SimulationState, SimulationConfig } from '../simulation/types';

const STORAGE_KEY = 'mm-simulator-progress';

function loadProgress(): PlayerProgress {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Failed to load progress:', e);
  }
  return DEFAULT_PLAYER_PROGRESS;
}

function saveProgress(progress: PlayerProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch (e) {
    console.error('Failed to save progress:', e);
  }
}

export function useGameState() {
  const [gameState, setGameState] = useState<GameState>({
    mode: 'menu',
    currentLevel: null,
    countdownValue: 3,
    levelStartTime: 0,
    timeRemaining: 0,
    objectives: [],
    activeEvents: [],
    pendingEvents: [],
    stats: createEmptyStats(),
    tutorialStep: 0,
    showTutorial: false,
    playerProgress: loadProgress(),
  });

  const [levelResult, setLevelResult] = useState<LevelResult | null>(null);
  const [eventWarnings, setEventWarnings] = useState<LevelEvent[]>([]);

  // Tracking refs for stats calculation
  const statsRef = useRef({
    maxPnl: 0,
    minPnl: 0,
    maxDrawdown: 0,
    maxInventory: 0,
    inventoryBreaches: 0,
    inventorySamples: [] as number[],
  });

  const activeEventsRef = useRef<ActiveEvent[]>([]);

  // Save progress when it changes
  useEffect(() => {
    saveProgress(gameState.playerProgress);
  }, [gameState.playerProgress]);

  const startLevel = useCallback((levelId: number) => {
    const level = getLevel(levelId);
    if (!level) return null;

    // Reset stats tracking
    statsRef.current = {
      maxPnl: 0,
      minPnl: 0,
      maxDrawdown: 0,
      maxInventory: 0,
      inventoryBreaches: 0,
      inventorySamples: [],
    };
    activeEventsRef.current = [];

    setLevelResult(null);
    setEventWarnings([]);
    setGameState(prev => ({
      ...prev,
      mode: 'countdown',
      currentLevel: level,
      countdownValue: 3,
      levelStartTime: 0,
      timeRemaining: level.duration,
      objectives: level.objectives.map(o => ({ ...o, current: 0, completed: false })),
      activeEvents: [],
      pendingEvents: [...level.events],
      stats: createEmptyStats(),
      tutorialStep: 0,
      showTutorial: false, // Tutorial shows after countdown
    }));

    // Return config for simulation
    return convertLevelConfig(level.config);
  }, []);

  const updateGameTick = useCallback((
    simState: SimulationState,
    updateSimConfig: (config: Partial<SimulationConfig>) => void
  ) => {
    // Don't update if not playing, no level, or tutorial is still showing (levelStartTime === 0)
    if (gameState.mode !== 'playing' || !gameState.currentLevel || gameState.levelStartTime === 0) return;

    const level = gameState.currentLevel;
    const now = Date.now();
    const elapsedTime = (now - gameState.levelStartTime) / 1000;
    const timeRemaining = Math.max(0, level.duration - elapsedTime);

    // Track stats
    const tracking = statsRef.current;
    tracking.maxPnl = Math.max(tracking.maxPnl, simState.totalPnL);
    tracking.minPnl = Math.min(tracking.minPnl, simState.totalPnL);
    tracking.maxDrawdown = Math.max(tracking.maxDrawdown, tracking.maxPnl - simState.totalPnL);
    tracking.maxInventory = Math.max(tracking.maxInventory, Math.abs(simState.inventory));
    tracking.inventorySamples.push(simState.inventory);

    // Check inventory breach
    const inventoryLimit = level.failConditions.find(f => f.type === 'inventory_breach')?.threshold;
    if (inventoryLimit && Math.abs(simState.inventory) > inventoryLimit) {
      tracking.inventoryBreaches++;
    }

    // Calculate current stats
    const stats = calculateStats(
      simState,
      gameState.levelStartTime,
      tracking.maxDrawdown,
      tracking.maxInventory,
      tracking.minPnl,
      tracking.maxPnl,
      tracking.inventoryBreaches,
      tracking.inventorySamples
    );

    // Check for event triggers
    const { newActiveEvents, configChanges, warnings } = checkEventTriggers(
      gameState.pendingEvents,
      elapsedTime,
      activeEventsRef.current,
      simState.config
    );

    if (newActiveEvents.length > 0) {
      activeEventsRef.current = [...activeEventsRef.current, ...newActiveEvents];
      if (configChanges) {
        updateSimConfig(configChanges);
      }
    }

    if (warnings.length > 0) {
      setEventWarnings(warnings);
    }

    // Check for event expiry
    const { expiredEvents, remainingEvents, configResets } = checkEventExpiry(
      activeEventsRef.current,
      elapsedTime
    );

    if (expiredEvents.length > 0) {
      activeEventsRef.current = remainingEvents;
      if (configResets) {
        updateSimConfig(configResets);
      }
    }

    // Update objectives
    const updatedObjectives = checkObjectiveProgress(level.objectives, stats);

    // Check fail conditions
    const { failed, reason } = checkFailConditions(level, stats, timeRemaining);

    if (failed) {
      // Level failed
      const result = createLevelResult(level, stats, false, reason);
      setLevelResult(result);
      setGameState(prev => ({ ...prev, mode: 'results' }));
      return;
    }

    // Only end with victory when time runs out - let players continue to pursue higher stars
    // (fail conditions above already handle time_expired when objectives are NOT complete)
    if (timeRemaining <= 0 && checkVictory(level, stats)) {
      // Victory! Time's up and objectives are complete
      const result = createLevelResult(level, stats, true);
      setLevelResult(result);

      // Update player progress
      setGameState(prev => {
        const existingProgress = prev.playerProgress.completedLevels[level.id];
        const newStars = Math.max(existingProgress?.stars ?? 0, result.stars);
        const newBestPnl = Math.max(existingProgress?.bestPnl ?? 0, stats.pnl);

        const newProgress: PlayerProgress = {
          ...prev.playerProgress,
          completedLevels: {
            ...prev.playerProgress.completedLevels,
            [level.id]: { stars: newStars, bestPnl: newBestPnl },
          },
          unlockedLevels: prev.playerProgress.unlockedLevels.includes(level.id + 1)
            ? prev.playerProgress.unlockedLevels
            : [...prev.playerProgress.unlockedLevels, level.id + 1],
          totalStars: Object.values({
            ...prev.playerProgress.completedLevels,
            [level.id]: { stars: newStars, bestPnl: newBestPnl },
          }).reduce((sum, l) => sum + l.stars, 0),
        };

        return {
          ...prev,
          mode: 'results',
          playerProgress: newProgress,
        };
      });
      return;
    }

    // Update state
    setGameState(prev => ({
      ...prev,
      timeRemaining,
      objectives: updatedObjectives,
      activeEvents: activeEventsRef.current.map(ae => ({
        event: ae.event,
        endTime: ae.endTime,
      })),
      stats,
    }));
  }, [gameState.mode, gameState.currentLevel, gameState.levelStartTime, gameState.pendingEvents]);

  const countdownTick = useCallback(() => {
    setGameState(prev => {
      if (prev.mode !== 'countdown') return prev;
      
      const newValue = prev.countdownValue - 1;
      if (newValue <= 0) {
        // Start the level!
        const level = prev.currentLevel;
        const hasTutorial = !!(level?.tutorialSteps && level.tutorialSteps.length > 0);
        return {
          ...prev,
          mode: 'playing',
          countdownValue: 0,
          // Only start timer if there's no tutorial - otherwise wait until tutorial is done
          levelStartTime: hasTutorial ? 0 : Date.now(),
          showTutorial: hasTutorial,
        };
      }
      return { ...prev, countdownValue: newValue };
    });
  }, []);

  const pauseGame = useCallback(() => {
    setGameState(prev => ({ ...prev, mode: 'paused' }));
  }, []);

  const resumeGame = useCallback(() => {
    setGameState(prev => ({ ...prev, mode: 'playing' }));
  }, []);

  const quitLevel = useCallback(() => {
    setGameState(prev => ({
      ...prev,
      mode: 'level_select',
      currentLevel: null,
    }));
    setLevelResult(null);
  }, []);

  const goToLevelSelect = useCallback(() => {
    setGameState(prev => ({
      ...prev,
      mode: 'level_select',
      currentLevel: null,
    }));
    setLevelResult(null);
  }, []);

  const goToSandbox = useCallback(() => {
    setGameState(prev => ({
      ...prev,
      mode: 'menu',
      currentLevel: null,
    }));
  }, []);

  const nextTutorialStep = useCallback(() => {
    setGameState(prev => {
      const totalSteps = prev.currentLevel?.tutorialSteps?.length ?? 0;
      const nextStep = prev.tutorialStep + 1;
      const tutorialComplete = nextStep >= totalSteps;
      return {
        ...prev,
        tutorialStep: nextStep,
        showTutorial: !tutorialComplete,
        // Start the timer when tutorial completes
        levelStartTime: tutorialComplete && prev.levelStartTime === 0 ? Date.now() : prev.levelStartTime,
      };
    });
  }, []);

  const skipTutorial = useCallback(() => {
    setGameState(prev => ({
      ...prev,
      showTutorial: false,
      // Start the timer when tutorial is skipped
      levelStartTime: prev.levelStartTime === 0 ? Date.now() : prev.levelStartTime,
    }));
  }, []);

  const getNextLevelId = useCallback(() => {
    if (!gameState.currentLevel) return null;
    const next = getNextLevel(gameState.currentLevel.id);
    return next?.id ?? null;
  }, [gameState.currentLevel]);

  const resetProgress = useCallback(() => {
    setGameState(prev => ({
      ...prev,
      playerProgress: DEFAULT_PLAYER_PROGRESS,
    }));
  }, []);

  return {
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
    resetProgress,
    clearEventWarnings: () => setEventWarnings([]),
  };
}

function createEmptyStats(): LevelStats {
  return {
    pnl: 0,
    maxPnl: 0,
    minPnl: 0,
    maxDrawdown: 0,
    maxDrawdownDuration: 0,
    tradeCount: 0,
    buyCount: 0,
    sellCount: 0,
    maxInventory: 0,
    avgInventory: 0,
    spreadPnl: 0,
    inventoryPnl: 0,
    grossSpreadPnl: 0,
    slippagePnl: 0,
    realizedSpreadPnl: 0,
    timeElapsed: 0,
    inventoryBreaches: 0,
    finalInventory: 0,
    sharpeRatio: 0,
    profitFactor: 1,
    winRate: 0,
    consistencyScore: 50,
    avgWin: 0,
    avgLoss: 0,
    partialFillCount: 0,
  };
}

