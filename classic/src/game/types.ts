// Game types for the gamified market making experience

export type ObjectiveType = 
  | 'pnl_target'           // Hit a P&L target
  | 'trade_count'          // Complete N trades
  | 'survive_time'         // Survive for duration
  | 'flatten_inventory'    // Get inventory within range
  | 'max_inventory'        // Never exceed inventory limit
  | 'min_pnl'              // Never go below P&L threshold
  | 'sharpe_ratio'         // Achieve minimum Sharpe ratio
  | 'profit_factor'        // Achieve minimum profit factor
  | 'consistency';         // Keep P&L volatility low

export interface Objective {
  type: ObjectiveType;
  target: number;
  description: string;
  current?: number;
  completed?: boolean;
}

export interface FailCondition {
  type: 'max_drawdown' | 'inventory_breach' | 'time_expired' | 'pnl_below';
  threshold: number;
  description: string;
}

export interface StarCondition {
  stars: 1 | 2 | 3;
  description: string;
  condition: (stats: LevelStats) => boolean;
}

export interface LevelConfig {
  // Simulation overrides
  volatility?: number;
  orderArrivalRate?: number;
  buyProbability?: number;
  maxInventory?: number;
  tradeSize?: number;
  minTradeSize?: number;
  maxTradeSize?: number;
  maxAggression?: number;
  informedTraderProbability?: number;
  
  // Price model settings
  priceModel?: 'gbm' | 'microstructure';
  meanReversionStrength?: number;
  jumpProbability?: number;
  jumpSize?: number;
  priceDrift?: number; // Annualized drift (positive = uptrend, negative = downtrend)
  
  // Order flow dynamics
  useHawkesProcess?: boolean;
  hawkesExcitation?: number;
  
  // Market impact
  enableMarketImpact?: boolean;
  marketImpactCoefficient?: number;
  
  // Partial fills
  enablePartialFills?: boolean;
  
  // Capital constraints
  enableMarginConstraints?: boolean;
  totalCapital?: number;
  marginRate?: number;
  
  // Advanced features
  showTruePrice?: boolean; // False = fog of war
  enableCompetitors?: boolean;
  competitorCount?: number;
  enableHedging?: boolean;
  
  // Starting state
  startingInventory?: number;
  startingPrice?: number;
}

export interface LevelEvent {
  type: 'flow_shock' | 'volatility_spike' | 'flash_move' | 'dry_spell' | 'frenzy' | 'flow_flip';
  triggerTime: number; // Seconds into level
  duration: number;    // How long event lasts
  config: Partial<LevelConfig>;
  warningText: string;
  description: string;
}

export interface Level {
  id: number;
  name: string;
  subtitle: string;
  description: string;
  tier: 1 | 2 | 3 | 4;
  
  // Timing
  duration: number; // Seconds, 0 = unlimited
  
  // Configuration
  config: LevelConfig;
  
  // Objectives and conditions
  objectives: Objective[];
  failConditions: FailCondition[];
  starConditions: StarCondition[];
  
  // Dynamic events
  events: LevelEvent[];
  
  // Tutorial
  tutorialSteps?: TutorialStep[];
  
  // Learning outcome
  learningInsight: string;
}

export interface TutorialStep {
  id: string;
  target: 'spread' | 'offset' | 'inventory' | 'pnl' | 'chart' | 'general';
  title: string;
  content: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
}

export interface LevelStats {
  pnl: number;
  maxPnl: number;
  minPnl: number;
  maxDrawdown: number;
  maxDrawdownDuration: number; // Seconds in drawdown
  tradeCount: number;
  buyCount: number;
  sellCount: number;
  maxInventory: number;
  avgInventory: number;
  spreadPnl: number;
  inventoryPnl: number;
  grossSpreadPnl: number;
  slippagePnl: number;
  realizedSpreadPnl: number;
  timeElapsed: number;
  inventoryBreaches: number;
  finalInventory: number;
  
  // Risk-adjusted metrics
  sharpeRatio: number; // Annualized Sharpe (P&L / volatility of P&L)
  profitFactor: number; // Gross profit / gross loss
  winRate: number; // % of profitable trades
  consistencyScore: number; // 0-100, higher = smoother P&L curve
  avgWin: number;
  avgLoss: number;
  
  // Partial fill tracking
  partialFillCount: number;
}

export interface LevelResult {
  levelId: number;
  success: boolean;
  failReason?: string;
  stars: 0 | 1 | 2 | 3;
  stats: LevelStats;
  learningFeedback: string;
}

export interface PlayerProgress {
  unlockedLevels: number[];
  completedLevels: Record<number, { stars: number; bestPnl: number }>;
  totalStars: number;
}

export interface ActiveEventInfo {
  event: LevelEvent;
  endTime: number;
}

export interface GameState {
  mode: 'menu' | 'level_select' | 'countdown' | 'playing' | 'paused' | 'results';
  currentLevel: Level | null;
  countdownValue: number;
  levelStartTime: number;
  timeRemaining: number;
  objectives: Objective[];
  activeEvents: ActiveEventInfo[];
  pendingEvents: LevelEvent[];
  stats: LevelStats;
  tutorialStep: number;
  showTutorial: boolean;
  playerProgress: PlayerProgress;
}

export const DEFAULT_PLAYER_PROGRESS: PlayerProgress = {
  unlockedLevels: [1],
  completedLevels: {},
  totalStars: 0,
};

export const TIER_NAMES: Record<number, string> = {
  1: 'Basics',
  2: 'Inventory Management',
  3: 'Volatility',
  4: 'Master Challenges',
};

export const TIER_COLORS: Record<number, string> = {
  1: '#00ff88', // Green
  2: '#00d4ff', // Cyan
  3: '#ffd700', // Yellow
  4: '#ff3366', // Red
};

