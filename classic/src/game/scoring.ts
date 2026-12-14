// Scoring and stats calculation for the market making game

import { Level, LevelStats, LevelResult, Objective, StarCondition } from './types';
import { SimulationState, PnLPoint, Trade } from '../simulation/types';

/**
 * Calculate risk-adjusted metrics from P&L history
 */
function calculateRiskMetrics(
  pnlHistory: PnLPoint[],
  trades: Trade[],
  _timeElapsedSeconds: number
): {
  sharpeRatio: number;
  profitFactor: number;
  winRate: number;
  consistencyScore: number;
  avgWin: number;
  avgLoss: number;
  maxDrawdownDuration: number;
} {
  // Calculate Sharpe ratio from P&L curve
  let sharpeRatio = 0;
  if (pnlHistory.length > 10) {
    // Calculate returns between samples
    const returns: number[] = [];
    for (let i = 1; i < pnlHistory.length; i++) {
      const prev = pnlHistory[i - 1]!.total;
      const curr = pnlHistory[i]!.total;
      returns.push(curr - prev);
    }
    
    if (returns.length > 0) {
      const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
      const variance = returns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / returns.length;
      const stdDev = Math.sqrt(variance);
      
      if (stdDev > 0.001) {
        // Annualize: multiply by sqrt of periods per year
        // Assuming ~10 samples per second * ~23400 trading seconds per day * 252 days
        const periodsPerYear = 10 * 23400 * 252;
        const annualizationFactor = Math.sqrt(periodsPerYear / Math.max(1, pnlHistory.length));
        sharpeRatio = (meanReturn / stdDev) * annualizationFactor;
        // Cap at reasonable values for display
        sharpeRatio = Math.max(-10, Math.min(10, sharpeRatio));
      }
    }
  }
  
  // Calculate profit factor from trades
  let grossProfit = 0;
  let grossLoss = 0;
  let winCount = 0;
  let lossCount = 0;
  let totalWins = 0;
  let totalLosses = 0;
  
  for (const trade of trades) {
    const pnl = trade.realizedSpread;
    if (pnl > 0) {
      grossProfit += pnl;
      totalWins += pnl;
      winCount++;
    } else if (pnl < 0) {
      grossLoss += Math.abs(pnl);
      totalLosses += Math.abs(pnl);
      lossCount++;
    }
  }
  
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 10 : 1;
  const winRate = trades.length > 0 ? (winCount / trades.length) * 100 : 0;
  const avgWin = winCount > 0 ? totalWins / winCount : 0;
  const avgLoss = lossCount > 0 ? totalLosses / lossCount : 0;
  
  // Calculate consistency score (inverse of P&L volatility, normalized)
  let consistencyScore = 50; // Default
  if (pnlHistory.length > 5) {
    const pnlValues = pnlHistory.map(p => p.total);
    const finalPnl = pnlValues[pnlValues.length - 1] ?? 0;
    
    if (finalPnl > 0) {
      // Calculate how "smooth" the path was
      // A perfect line would have all points on the regression line
      const n = pnlValues.length;
      const xSum = (n * (n - 1)) / 2;
      const ySum = pnlValues.reduce((a, b) => a + b, 0);
      const xySum = pnlValues.reduce((sum, y, x) => sum + x * y, 0);
      const xxSum = (n * (n - 1) * (2 * n - 1)) / 6;
      
      const slope = (n * xySum - xSum * ySum) / (n * xxSum - xSum * xSum);
      const intercept = (ySum - slope * xSum) / n;
      
      // Calculate R-squared
      const predicted = pnlValues.map((_, i) => intercept + slope * i);
      const ssRes = pnlValues.reduce((sum, y, i) => sum + Math.pow(y - predicted[i]!, 2), 0);
      const mean = ySum / n;
      const ssTot = pnlValues.reduce((sum, y) => sum + Math.pow(y - mean, 2), 0);
      
      const rSquared = ssTot > 0 ? 1 - (ssRes / ssTot) : 0;
      consistencyScore = Math.max(0, Math.min(100, rSquared * 100));
    }
  }
  
  // Calculate max drawdown duration
  let maxDrawdownDuration = 0;
  let currentDrawdownStart = -1;
  let peakPnl = 0;
  
  for (let i = 0; i < pnlHistory.length; i++) {
    const pnl = pnlHistory[i]!.total;
    if (pnl > peakPnl) {
      peakPnl = pnl;
      if (currentDrawdownStart >= 0) {
        const duration = i - currentDrawdownStart;
        maxDrawdownDuration = Math.max(maxDrawdownDuration, duration);
      }
      currentDrawdownStart = -1;
    } else if (pnl < peakPnl && currentDrawdownStart < 0) {
      currentDrawdownStart = i;
    }
  }
  
  // Convert drawdown duration from samples to seconds (assuming 10 samples/sec)
  maxDrawdownDuration = maxDrawdownDuration / 10;
  
  return {
    sharpeRatio,
    profitFactor,
    winRate,
    consistencyScore,
    avgWin,
    avgLoss,
    maxDrawdownDuration,
  };
}

export function calculateStats(
  state: SimulationState,
  startTime: number,
  maxDrawdown: number,
  maxInventory: number,
  minPnl: number,
  maxPnl: number,
  inventoryBreaches: number,
  inventorySamples: number[]
): LevelStats {
  const timeElapsed = (Date.now() - startTime) / 1000;
  const avgInventory = inventorySamples.length > 0
    ? inventorySamples.reduce((a, b) => a + Math.abs(b), 0) / inventorySamples.length
    : 0;
  
  // Calculate risk-adjusted metrics
  const riskMetrics = calculateRiskMetrics(
    state.pnlHistory,
    state.trades,
    timeElapsed
  );

  return {
    pnl: state.totalPnL,
    maxPnl,
    minPnl,
    maxDrawdown,
    maxDrawdownDuration: riskMetrics.maxDrawdownDuration,
    tradeCount: state.tradeCount,
    buyCount: state.buyCount,
    sellCount: state.sellCount,
    maxInventory,
    avgInventory,
    spreadPnl: state.spreadPnL,
    inventoryPnl: state.inventoryPnL,
    grossSpreadPnl: state.grossSpreadPnL,
    slippagePnl: state.slippagePnL,
    realizedSpreadPnl: state.realizedSpreadPnL,
    timeElapsed,
    inventoryBreaches,
    finalInventory: state.inventory,
    
    // Risk metrics
    sharpeRatio: riskMetrics.sharpeRatio,
    profitFactor: riskMetrics.profitFactor,
    winRate: riskMetrics.winRate,
    consistencyScore: riskMetrics.consistencyScore,
    avgWin: riskMetrics.avgWin,
    avgLoss: riskMetrics.avgLoss,
    
    partialFillCount: state.partialFillCount,
  };
}

export function checkObjectiveProgress(
  objectives: Objective[],
  stats: LevelStats
): Objective[] {
  return objectives.map(obj => {
    let current = 0;
    let completed = false;

    switch (obj.type) {
      case 'pnl_target':
        current = stats.pnl;
        completed = stats.pnl >= obj.target;
        break;
      case 'trade_count':
        current = stats.tradeCount;
        completed = stats.tradeCount >= obj.target;
        break;
      case 'survive_time':
        current = stats.timeElapsed;
        completed = stats.timeElapsed >= obj.target;
        break;
      case 'flatten_inventory':
        current = Math.abs(stats.finalInventory);
        completed = Math.abs(stats.finalInventory) <= obj.target;
        break;
      case 'max_inventory':
        current = stats.maxInventory;
        completed = stats.maxInventory <= obj.target;
        break;
      case 'min_pnl':
        current = stats.pnl;
        completed = stats.pnl >= obj.target;
        break;
      case 'sharpe_ratio':
        current = stats.sharpeRatio;
        completed = stats.sharpeRatio >= obj.target;
        break;
      case 'profit_factor':
        current = stats.profitFactor;
        completed = stats.profitFactor >= obj.target;
        break;
      case 'consistency':
        current = stats.consistencyScore;
        completed = stats.consistencyScore >= obj.target;
        break;
    }

    return { ...obj, current, completed };
  });
}

export function checkFailConditions(
  level: Level,
  stats: LevelStats,
  timeRemaining: number
): { failed: boolean; reason: string } {
  for (const condition of level.failConditions) {
    switch (condition.type) {
      case 'max_drawdown':
        if (stats.maxDrawdown >= condition.threshold) {
          return { failed: true, reason: condition.description };
        }
        break;
      case 'inventory_breach':
        if (stats.inventoryBreaches > 0) {
          return { failed: true, reason: condition.description };
        }
        break;
      case 'time_expired':
        if (timeRemaining <= 0) {
          // Check if objectives are complete
          const objectives = checkObjectiveProgress(level.objectives, stats);
          const allComplete = objectives.every(o => o.completed);
          if (!allComplete) {
            return { failed: true, reason: condition.description };
          }
        }
        break;
      case 'pnl_below':
        if (stats.pnl < condition.threshold) {
          return { failed: true, reason: `P&L dropped below $${condition.threshold}` };
        }
        break;
    }
  }

  return { failed: false, reason: '' };
}

export function checkVictory(level: Level, stats: LevelStats): boolean {
  const objectives = checkObjectiveProgress(level.objectives, stats);
  return objectives.every(o => o.completed);
}

export function calculateStars(
  starConditions: StarCondition[],
  stats: LevelStats
): 0 | 1 | 2 | 3 {
  let stars: 0 | 1 | 2 | 3 = 0;
  
  // Stars must be earned in order
  for (const condition of starConditions.sort((a, b) => a.stars - b.stars)) {
    if (condition.condition(stats)) {
      stars = condition.stars;
    } else {
      break;
    }
  }
  
  return stars;
}

export function generateLearningFeedback(level: Level, stats: LevelStats, success: boolean): string {
  if (!success) {
    // Analyze what went wrong
    if (stats.maxDrawdown > 100) {
      return 'Your drawdown got too large. Try widening your spread during volatile periods and keeping inventory flat.';
    }
    if (stats.inventoryBreaches > 0) {
      return 'You exceeded inventory limits. Use the offset control to skew your quotes and attract the opposite side.';
    }
    if (stats.tradeCount < 5) {
      return 'You didn\'t get enough fills. Try tightening your spread to be more competitive.';
    }
    if (stats.slippagePnl > stats.grossSpreadPnl * 0.5) {
      return 'You lost too much to adverse selection. Widen spread during toxic flow or be more selective.';
    }
    return 'Keep practicing! Focus on managing your inventory and adjusting spread based on market conditions.';
  }

  // Success feedback based on performance - prioritize risk-adjusted metrics
  if (stats.sharpeRatio > 2) {
    return 'Outstanding risk-adjusted returns! Your Sharpe ratio indicates consistent, high-quality performance.';
  }
  if (stats.consistencyScore > 80) {
    return 'Impressively smooth P&L curve! Your consistency score shows professional-level execution.';
  }
  if (stats.profitFactor > 2 && stats.tradeCount > 10) {
    return 'Excellent edge! Your profit factor shows you\'re capturing more than you\'re losing to adverse selection.';
  }
  if (stats.maxDrawdown < 20 && stats.maxInventory < 200) {
    return 'Excellent risk management! You kept both drawdown and inventory well controlled.';
  }
  if (stats.realizedSpreadPnl > Math.abs(stats.inventoryPnl) * 2) {
    return 'Great realized spread capture! Your edge dominated inventory noise - this is professional MM behavior.';
  }
  if (stats.avgInventory < 150) {
    return 'Nice inventory management! Keeping average inventory low reduces your exposure to price risk.';
  }
  
  return level.learningInsight;
}

export function createLevelResult(
  level: Level,
  stats: LevelStats,
  success: boolean,
  failReason?: string
): LevelResult {
  const stars = success ? calculateStars(level.starConditions, stats) : 0;
  const learningFeedback = generateLearningFeedback(level, stats, success);

  return {
    levelId: level.id,
    success,
    failReason,
    stars,
    stats,
    learningFeedback,
  };
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatPnLWithSign(pnl: number): string {
  const sign = pnl >= 0 ? '+' : '';
  return `${sign}$${pnl.toFixed(2)}`;
}

