// Core types for the market making simulation

export type PriceSource = 'simulation' | 'pyth';
export type PriceModel = 'gbm' | 'microstructure';
export type QueuePosition = 'front' | 'middle' | 'back';

export interface SimulationConfig {
  // Price dynamics
  initialPrice: number;
  volatility: number; // Annualized volatility (e.g., 0.2 = 20%)
  tickInterval: number; // Milliseconds between price updates
  
  // Price source
  priceSource: PriceSource; // 'simulation' for GBM, 'pyth' for real-time
  
  // Price model (when using simulation)
  priceModel: PriceModel; // 'gbm' for simple, 'microstructure' for realistic
  meanReversionStrength: number; // How fast price reverts to anchor (0-1)
  jumpProbability: number; // Probability of price jumps per second
  jumpSize: number; // Size of jumps as fraction of price
  priceDrift: number; // Annualized drift rate (e.g., 0.5 = 50% annual uptrend, -0.3 = 30% downtrend)
  
  // Order flow
  orderArrivalRate: number; // Orders per second (Poisson λ)
  buyProbability: number; // Probability an order is a buy (0-1)
  maxAggression: number; // Max cents above/below fair value orders will trade
  informedTraderProbability: number; // Probability that an order is from an informed trader (0-1)
  
  // Order flow dynamics
  useHawkesProcess: boolean; // Use clustering order arrival
  hawkesExcitation: number; // How much each trade increases arrival rate (0-1)
  hawkesHalfLife: number; // Half-life of excitation in ms
  
  // Market impact
  enableMarketImpact: boolean; // Whether trades move price
  marketImpactCoefficient: number; // Impact strength in bps per normalized trade
  
  // Partial fills and queue
  enablePartialFills: boolean; // Whether orders can partially fill
  averageQueueDepth: number; // Average shares ahead in queue
  
  // Trading limits
  maxInventory: number; // Absolute max position size
  minTradeSize: number; // Min shares per trade
  maxTradeSize: number; // Max shares per trade
  tradeSize: number; // Default/fixed trade size (used when min/max not set)
  
  // Capital/Margin constraints
  enableMarginConstraints: boolean;
  totalCapital: number; // Total available capital
  marginRate: number; // Required margin as fraction of position value (e.g., 0.2 = 20%)
  
  // Advanced features
  showTruePrice: boolean; // Whether to show true price (false = fog of war)
  enableCompetitors: boolean; // Whether competing MMs are active
  competitorCount: number; // Number of competing MMs
  enableHedging: boolean; // Whether hedge instrument is available
  
  // Starting conditions
  startingCash: number;
  startingInventory: number;
}

export interface Quote {
  bid: number;
  offer: number;
  spread: number;
  offset: number; // Offset from last price to mid
  mid: number;
}

export interface Trade {
  id: string;
  timestamp: number;
  direction: 'BUY' | 'SELL'; // From MM's perspective
  price: number;
  size: number;
  requestedSize: number; // Original order size (may differ if partial fill)
  inventoryAfter: number;
  
  // P&L attribution
  grossSpread: number; // Theoretical half-spread captured
  slippage: number; // Adverse price movement at fill time
  realizedSpread: number; // grossSpread - slippage (actual edge)
  marketImpact: number; // Price impact from this trade
  
  pnlImpact: number; // Immediate P&L impact (kept for compatibility)
  wasInformed: boolean; // Whether counterparty was an informed trader
  queuePosition: QueuePosition; // Where we were in the queue
  wasPartialFill: boolean; // Whether this was a partial fill
}

export interface PricePoint {
  timestamp: number;
  price: number;
}

export interface FillMarker {
  timestamp: number;
  price: number;
  direction: 'BUY' | 'SELL';
}

export interface InventoryPoint {
  timestamp: number;
  inventory: number;
}

export interface PnLPoint {
  timestamp: number;
  total: number;
  spread: number;
  inventory: number;
}

export interface SimulationState {
  // Core state
  isRunning: boolean;
  speed: number; // 0.5, 1, 2, 5
  tickCount: number;
  startTime: number;
  
  // Market state
  truePrice: number;
  anchorPrice: number; // Reference price for mean reversion
  priceHistory: PricePoint[];
  recentVolatility: number; // Realized volatility over recent window
  lastJumpTime: number; // When last price jump occurred
  
  // Fair value estimation (for fog of war mode)
  estimatedFairValue: number; // VWAP-like estimate
  fairValueConfidence: number; // 0-1, how confident the estimate is
  
  // User quotes
  quote: Quote;
  
  // Position state
  inventory: number;
  cash: number;
  averageEntryPrice: number;
  inventoryHistory: InventoryPoint[];
  
  // Capital/Margin state
  usedMargin: number;
  availableMargin: number;
  marginUtilization: number; // 0-1
  
  // Performance - Enhanced P&L attribution
  totalPnL: number;
  realizedPnL: number;
  unrealizedPnL: number;
  grossSpreadPnL: number; // Theoretical spread captured
  slippagePnL: number; // Lost to adverse selection
  realizedSpreadPnL: number; // grossSpread - slippage (actual edge)
  spreadPnL: number; // Kept for compatibility (= realizedSpreadPnL)
  inventoryPnL: number; // Total - Spread
  marketImpactPnL: number; // Cumulative cost from market impact
  pnlHistory: PnLPoint[];
  
  // Trade log
  trades: Trade[];
  fillMarkers: FillMarker[];
  tradeCount: number;
  buyCount: number;
  sellCount: number;
  partialFillCount: number;
  
  // Order flow tracking
  recentTradeTimestamps: number[]; // For Hawkes process
  currentArrivalRate: number; // Dynamic order arrival rate
  
  // Adverse selection tracking
  informedTradeCount: number;
  toxicPnL: number; // P&L from informed trades (usually negative)
  toxicFlowIndicator: number; // Rolling indicator of toxic flow (-1 to 1)
  
  // Competing MM state (when enabled)
  competitorQuotes: CompetitorQuote[];
  
  // Hedge instrument state (when enabled)
  hedgeInstrument: HedgeInstrumentState | null;
  
  // Config (can be changed during simulation)
  config: SimulationConfig;
}

// Competing market maker quote
export interface CompetitorQuote {
  id: string;
  bid: number;
  offer: number;
  spread: number;
  style: 'tight' | 'wide' | 'adaptive';
}

// Hedge instrument state
export interface HedgeInstrumentState {
  price: number;
  spread: number; // Typically wider than main market
  correlation: number;
  available: boolean;
}

export interface Order {
  direction: 'BUY' | 'SELL'; // From the incoming order's perspective
  aggression: number; // Cents above/below fair value willing to pay
  size: number; // Number of shares
  isInformed: boolean; // Whether this is an informed trader
  momentumSignal: number; // Informed traders' momentum signal (-1 to 1)
  signalStrength: number; // How confident the informed trader is (0-1)
}

// Result of checking whether an order fills
export interface FillResult {
  filled: boolean;
  filledSize: number; // May be less than requested if partial fill
  remainingSize: number;
  price: number;
  mmDirection: 'BUY' | 'SELL';
  queuePosition: QueuePosition;
  wasPartialFill: boolean;
  competitorStole: boolean; // Whether a competitor got the fill instead
}

export type SimulationPreset = 
  | 'calm'
  | 'volatile'
  | 'trending_up'
  | 'trending_down'
  | 'chaos';

export const DEFAULT_CONFIG: SimulationConfig = {
  // Price dynamics
  initialPrice: 100,
  volatility: 0.30, // Higher volatility for visible price movement
  tickInterval: 100,
  priceSource: 'simulation',
  
  // Price model - tuned for engaging, realistic price action
  priceModel: 'microstructure',
  meanReversionStrength: 0.05, // Gentler mean reversion allows trends to develop
  jumpProbability: 0.02, // More frequent jumps (~2% per second = ~12% per minute)
  jumpSize: 0.002, // Larger jumps (~20 cents on $100) for exciting moments
  priceDrift: 0, // No drift by default (flat market)
  
  // Order flow - busier for more action
  orderArrivalRate: 1.5, // More orders coming in
  buyProbability: 0.5,
  maxAggression: 0.12, // Slightly more aggressive orders
  informedTraderProbability: 0.30, // Significant adverse selection - wide spreads won't guarantee profit
  
  // Order flow dynamics - more clustering for realistic bursts
  useHawkesProcess: true,
  hawkesExcitation: 0.5, // Strong clustering - orders beget orders
  hawkesHalfLife: 1500, // Faster decay for snappier bursts
  
  // Market impact - significant enough that informed trades hurt
  enableMarketImpact: true,
  marketImpactCoefficient: 8.0, // ~8 cents per trade, informed (2.5x) = ~20 cents - exceeds half-spread
  
  // Partial fills
  enablePartialFills: false,
  averageQueueDepth: 500,
  
  // Trading limits
  maxInventory: 1000,
  minTradeSize: 50,
  maxTradeSize: 200,
  tradeSize: 100,
  
  // Capital/Margin
  enableMarginConstraints: false,
  totalCapital: 100000,
  marginRate: 0.2,
  
  // Advanced features (off by default)
  showTruePrice: true,
  enableCompetitors: false,
  competitorCount: 0,
  enableHedging: false,
  
  // Starting conditions
  startingCash: 0,
  startingInventory: 0,
};

export const PRESET_CONFIGS: Record<SimulationPreset, Partial<SimulationConfig>> = {
  calm: {
    volatility: 0.15,
    orderArrivalRate: 0.8,
    buyProbability: 0.5,
    jumpProbability: 0.005,
    jumpSize: 0.001,
    hawkesExcitation: 0.2,
    marketImpactCoefficient: 5.0,
    informedTraderProbability: 0.20,
  },
  volatile: {
    volatility: 0.45,
    orderArrivalRate: 1.8,
    buyProbability: 0.5,
    jumpProbability: 0.04,
    jumpSize: 0.003,
    hawkesExcitation: 0.6,
    marketImpactCoefficient: 10.0,
    informedTraderProbability: 0.35,
  },
  trending_up: {
    volatility: 0.25,
    orderArrivalRate: 1.2,
    buyProbability: 0.65,
    informedTraderProbability: 0.35,
    jumpProbability: 0.015,
    meanReversionStrength: 0.02,
    marketImpactCoefficient: 8.0,
  },
  trending_down: {
    volatility: 0.25,
    orderArrivalRate: 1.2,
    buyProbability: 0.35,
    informedTraderProbability: 0.35,
    jumpProbability: 0.015,
    meanReversionStrength: 0.02,
    marketImpactCoefficient: 8.0,
  },
  chaos: {
    volatility: 0.50,
    orderArrivalRate: 3.0,
    buyProbability: 0.5,
    maxAggression: 0.20,
    jumpProbability: 0.06,
    jumpSize: 0.004,
    hawkesExcitation: 0.7,
    hawkesHalfLife: 1000,
    marketImpactCoefficient: 15.0,
    informedTraderProbability: 0.40,
  },
};

