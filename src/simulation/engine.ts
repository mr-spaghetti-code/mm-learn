// Core simulation engine - framework agnostic

import {
  SimulationState,
  SimulationConfig,
  Quote,
  Trade,
  Order,
  FillResult,
  FillMarker,
  QueuePosition,
  DEFAULT_CONFIG,
  PRESET_CONFIGS,
  SimulationPreset,
} from './types';
import {
  msToYears,
  poissonEvent,
  randomAggression,
  roundTo,
  generateId,
  clamp,
  randomTradeSize,
  randomNormal,
  microstructurePriceUpdate,
  calculateMomentum,
  hawkesArrivalRate,
  calculateMarketImpact,
  calculateRecentVolatility,
} from './math';

const MAX_HISTORY_LENGTH = 6000; // ~10 minutes at 100ms ticks (longer chart history)
const MAX_TRADES = 100;
const MAX_RECENT_TRADES = 20; // For Hawkes process tracking

export function createInitialState(config: Partial<SimulationConfig> = {}): SimulationState {
  const fullConfig = { ...DEFAULT_CONFIG, ...config };
  const now = Date.now();
  const startingInventory = fullConfig.startingInventory || 0;
  
  // Calculate average entry price for starting inventory (assume bought at initial price)
  const avgEntryPrice = startingInventory !== 0 ? fullConfig.initialPrice : 0;
  
  // Calculate initial margin usage
  const initialMarginUsed = Math.abs(startingInventory) * fullConfig.initialPrice * fullConfig.marginRate;
  const initialAvailableMargin = fullConfig.totalCapital - initialMarginUsed;
  const initialMarginUtilization = fullConfig.totalCapital > 0 
    ? initialMarginUsed / fullConfig.totalCapital 
    : 0;
  
  return {
    isRunning: true,
    speed: 1,
    tickCount: 0,
    startTime: now,
    
    // Market state
    truePrice: fullConfig.initialPrice,
    anchorPrice: fullConfig.initialPrice, // For mean reversion
    priceHistory: [{ timestamp: now, price: fullConfig.initialPrice }],
    recentVolatility: fullConfig.volatility, // Start with configured vol
    lastJumpTime: 0,
    
    // Fair value estimation
    estimatedFairValue: fullConfig.initialPrice,
    fairValueConfidence: 1.0,
    
    quote: {
      bid: fullConfig.initialPrice - 0.075,
      offer: fullConfig.initialPrice + 0.075,
      spread: 0.15,
      offset: 0,
      mid: fullConfig.initialPrice,
    },
    
    // Position state
    inventory: startingInventory,
    cash: fullConfig.startingCash,
    averageEntryPrice: avgEntryPrice,
    inventoryHistory: [{ timestamp: now, inventory: startingInventory }],
    
    // Capital/Margin state
    usedMargin: initialMarginUsed,
    availableMargin: initialAvailableMargin,
    marginUtilization: initialMarginUtilization,
    
    // Enhanced P&L tracking
    totalPnL: 0,
    realizedPnL: 0,
    unrealizedPnL: 0,
    grossSpreadPnL: 0,
    slippagePnL: 0,
    realizedSpreadPnL: 0,
    spreadPnL: 0, // Kept for compatibility
    inventoryPnL: 0,
    marketImpactPnL: 0,
    pnlHistory: [{ timestamp: now, total: 0, spread: 0, inventory: 0 }],
    
    // Trade log
    trades: [],
    fillMarkers: [],
    tradeCount: 0,
    buyCount: 0,
    sellCount: 0,
    partialFillCount: 0,
    
    // Order flow tracking
    recentTradeTimestamps: [],
    currentArrivalRate: fullConfig.orderArrivalRate,
    
    // Adverse selection tracking
    informedTradeCount: 0,
    toxicPnL: 0,
    toxicFlowIndicator: 0,
    
    // Competing MM state
    competitorQuotes: [],
    
    // Hedge instrument
    hedgeInstrument: fullConfig.enableHedging ? {
      price: fullConfig.initialPrice,
      spread: 0.10, // Wider spread than main market
      correlation: 0.95,
      available: true,
    } : null,
    
    config: fullConfig,
  };
}

export function updateQuote(
  state: SimulationState,
  spread: number,
  offset: number
): SimulationState {
  const mid = state.truePrice + offset;
  const halfSpread = spread / 2;
  
  const quote: Quote = {
    bid: roundTo(mid - halfSpread, 2),
    offer: roundTo(mid + halfSpread, 2),
    spread: roundTo(spread, 2),
    offset: roundTo(offset, 2),
    mid: roundTo(mid, 2),
  };
  
  return { ...state, quote };
}

export function setDirectQuotes(
  state: SimulationState,
  bid: number,
  offer: number
): SimulationState {
  const spread = offer - bid;
  const mid = (bid + offer) / 2;
  const offset = mid - state.truePrice;
  
  const quote: Quote = {
    bid: roundTo(bid, 2),
    offer: roundTo(offer, 2),
    spread: roundTo(spread, 2),
    offset: roundTo(offset, 2),
    mid: roundTo(mid, 2),
  };
  
  return { ...state, quote };
}

/**
 * Generate an incoming order with realistic informed trader behavior
 * Informed traders use momentum signals (noisy) rather than knowing the future
 */
function generateOrder(
  config: SimulationConfig, 
  priceHistory: number[],
  recentVolatility: number
): Order {
  const isInformed = Math.random() < config.informedTraderProbability;
  
  // Determine order size using variable sizes
  const size = randomTradeSize(
    config.minTradeSize || config.tradeSize,
    config.maxTradeSize || config.tradeSize
  );
  
  let direction: 'BUY' | 'SELL';
  let aggression: number;
  let momentumSignal = 0;
  let signalStrength = 0;
  
  if (isInformed) {
    // Informed traders have a momentum signal + noise (not perfect knowledge)
    const rawMomentum = calculateMomentum(priceHistory, 5);
    
    // Add noise to the signal - informed traders are good but not omniscient
    const noise = randomNormal() * 0.3;
    momentumSignal = rawMomentum + noise;
    
    // Signal strength depends on how clear the momentum is
    signalStrength = Math.min(1, Math.abs(rawMomentum) * 2);
    
    // Trade in direction of signal (with some randomness when signal is weak)
    if (Math.abs(momentumSignal) > 0.1) {
      direction = momentumSignal > 0 ? 'BUY' : 'SELL';
    } else {
      // Weak signal - might as well be random
      direction = Math.random() < config.buyProbability ? 'BUY' : 'SELL';
    }
    
    // Aggression scales with signal strength and volatility
    // Informed traders are more aggressive when they have a strong signal
    const baseAggression = randomAggression(config.maxAggression);
    const signalBonus = signalStrength * config.maxAggression * 0.5;
    const volBonus = recentVolatility * 0.1; // More aggressive in volatile markets
    aggression = baseAggression + signalBonus + volBonus;
  } else {
    // Uninformed traders are random
    direction = Math.random() < config.buyProbability ? 'BUY' : 'SELL';
    aggression = randomAggression(config.maxAggression);
  }
  
  return {
    direction,
    aggression,
    size,
    isInformed,
    momentumSignal,
    signalStrength,
  };
}

/**
 * Check if an order fills against our quotes
 * Now supports partial fills and queue position simulation
 * 
 * Key insight: Wide spreads get FEWER fills (uninformed give up) but the fills
 * they DO get are MORE LIKELY to be adverse (informed still trade)
 */
function checkFill(state: SimulationState, order: Order): FillResult {
  const { quote, truePrice, config, competitorQuotes } = state;
  
  const noFill: FillResult = {
    filled: false,
    filledSize: 0,
    remainingSize: order.size,
    price: 0,
    mmDirection: 'BUY',
    queuePosition: 'back',
    wasPartialFill: false,
    competitorStole: false,
  };
  
  // Check if competitors have better prices (when enabled)
  if (config.enableCompetitors && competitorQuotes.length > 0) {
    for (const competitor of competitorQuotes) {
      if (order.direction === 'BUY' && competitor.offer < quote.offer) {
        // Competitor has better offer, they get the fill
        return { ...noFill, competitorStole: true };
      }
      if (order.direction === 'SELL' && competitor.bid > quote.bid) {
        // Competitor has better bid, they get the fill
        return { ...noFill, competitorStole: true };
      }
    }
  }
  
  // Wide spreads discourage uninformed traders but informed traders persist
  // This creates adverse selection: wider spreads = more toxic fills
  const halfSpread = quote.spread / 2;
  const spreadPenalty = halfSpread / config.maxAggression; // 0 to ~1+ scale
  
  if (!order.isInformed) {
    // Uninformed traders have a chance to give up on wide spreads
    // At very wide spreads (spread > 2x maxAggression), most uninformed walk away
    const giveUpProbability = Math.min(0.8, spreadPenalty * 0.5);
    if (Math.random() < giveUpProbability) {
      return noFill; // Uninformed trader decided spread is too wide
    }
  }
  // Informed traders always try to trade - they have an edge
  
  if (order.direction === 'BUY') {
    // Incoming buy order lifts our offer
    const maxWillingToPay = truePrice + order.aggression;
    if (quote.offer <= maxWillingToPay) {
      // Determine queue position based on how aggressive our quote is
      const distanceFromFair = quote.offer - truePrice;
      const queuePosition = getQueuePosition(distanceFromFair, config.maxAggression);
      
      // Calculate fillable size based on queue and inventory limits
      let fillableSize = order.size;
      
      // Check inventory limit - can we sell?
      const maxSellable = state.inventory + config.maxInventory;
      fillableSize = Math.min(fillableSize, maxSellable);
      
      // Check margin constraints
      if (config.enableMarginConstraints) {
        const potentialInventory = state.inventory - fillableSize;
        const potentialMargin = Math.abs(potentialInventory) * truePrice * config.marginRate;
        if (potentialMargin > config.totalCapital) {
          // Would exceed margin - reduce size
          const maxMarginSize = Math.floor((config.totalCapital / config.marginRate / truePrice) - Math.abs(state.inventory));
          fillableSize = Math.min(fillableSize, Math.max(0, maxMarginSize));
        }
      }
      
      // Apply partial fill logic if enabled
      if (config.enablePartialFills && queuePosition !== 'front') {
        // Queue depth reduces fill probability
        const queueMultiplier = queuePosition === 'middle' ? 0.6 : 0.3;
        const queueFillSize = Math.floor(order.size * queueMultiplier);
        fillableSize = Math.min(fillableSize, queueFillSize);
      }
      
      if (fillableSize > 0) {
        return {
          filled: true,
          filledSize: fillableSize,
          remainingSize: order.size - fillableSize,
          price: quote.offer,
          mmDirection: 'SELL',
          queuePosition,
          wasPartialFill: fillableSize < order.size,
          competitorStole: false,
        };
      }
    }
  } else {
    // Incoming sell order hits our bid
    const minWillingToSell = truePrice - order.aggression;
    if (quote.bid >= minWillingToSell) {
      // Determine queue position
      const distanceFromFair = truePrice - quote.bid;
      const queuePosition = getQueuePosition(distanceFromFair, config.maxAggression);
      
      // Calculate fillable size
      let fillableSize = order.size;
      
      // Check inventory limit - can we buy?
      const maxBuyable = config.maxInventory - state.inventory;
      fillableSize = Math.min(fillableSize, maxBuyable);
      
      // Check margin constraints
      if (config.enableMarginConstraints) {
        const potentialInventory = state.inventory + fillableSize;
        const potentialMargin = Math.abs(potentialInventory) * truePrice * config.marginRate;
        if (potentialMargin > config.totalCapital) {
          const maxMarginSize = Math.floor((config.totalCapital / config.marginRate / truePrice) - Math.abs(state.inventory));
          fillableSize = Math.min(fillableSize, Math.max(0, maxMarginSize));
        }
      }
      
      // Apply partial fill logic
      if (config.enablePartialFills && queuePosition !== 'front') {
        const queueMultiplier = queuePosition === 'middle' ? 0.6 : 0.3;
        const queueFillSize = Math.floor(order.size * queueMultiplier);
        fillableSize = Math.min(fillableSize, queueFillSize);
      }
      
      if (fillableSize > 0) {
        return {
          filled: true,
          filledSize: fillableSize,
          remainingSize: order.size - fillableSize,
          price: quote.bid,
          mmDirection: 'BUY',
          queuePosition,
          wasPartialFill: fillableSize < order.size,
          competitorStole: false,
        };
      }
    }
  }
  
  return noFill;
}

/**
 * Determine queue position based on how aggressive our quote is
 */
function getQueuePosition(distanceFromFair: number, maxAggression: number): QueuePosition {
  const ratio = distanceFromFair / maxAggression;
  if (ratio < 0.3) return 'front'; // Very aggressive = front of queue
  if (ratio < 0.7) return 'middle';
  return 'back';
}

/**
 * Execute a trade with enhanced P&L attribution and market impact
 */
function executeTrade(
  state: SimulationState,
  fillResult: FillResult,
  timestamp: number,
  wasInformed: boolean = false
): SimulationState {
  const { inventory, cash, averageEntryPrice, config, truePrice } = state;
  const { price, filledSize: size, mmDirection: direction, queuePosition, wasPartialFill } = fillResult;
  
  let newInventory: number;
  let newCash: number;
  let newAvgEntry: number;
  
  // Calculate P&L attribution
  const halfSpread = state.quote.spread / 2;
  const grossSpread = halfSpread * size; // Theoretical spread captured
  
  // Slippage: how far was our fill from theoretical mid?
  // If we bought at bid and price immediately dropped, that's adverse selection
  const theoreticalMid = state.quote.mid;
  let slippage = 0;
  if (direction === 'BUY') {
    // We bought - slippage is how much above fair value we paid
    slippage = Math.max(0, (price - truePrice)) * size;
  } else {
    // We sold - slippage is how much below fair value we received
    slippage = Math.max(0, (truePrice - price)) * size;
  }
  
  // If counterparty was informed, they extract significant value
  // This is the core of adverse selection - informed traders know something you don't
  if (wasInformed) {
    // Informed flow costs MORE than the spread you captured (they're trading because it's profitable for them)
    slippage += halfSpread * 1.2 * size; // Informed traders cost you 120% of half-spread
  }
  
  const realizedSpread = grossSpread - slippage;
  
  // Calculate market impact
  let marketImpactCost = 0;
  let newTruePrice = truePrice;
  
  if (config.enableMarketImpact) {
    const avgSize = (config.minTradeSize + config.maxTradeSize) / 2;
    // Informed trades cause MUCH LARGER market impact - they're trading on information
    // and the price will continue to move against you after they trade
    const informedMultiplier = wasInformed ? 4.0 : 1.0;
    
    // CRITICAL: The counterparty's direction is OPPOSITE to the MM's direction
    // If MM sells (direction='SELL'), counterparty is BUYING → price goes UP (against MM)
    // If MM buys (direction='BUY'), counterparty is SELLING → price goes DOWN (against MM)
    const counterpartyDirection = direction === 'BUY' ? 'SELL' : 'BUY';
    
    const impactMultiplier = calculateMarketImpact(
      size,
      avgSize,
      config.marketImpactCoefficient * informedMultiplier,
      counterpartyDirection
    );
    newTruePrice = truePrice * impactMultiplier;
    // Impact cost is the immediate adverse move
    marketImpactCost = Math.abs(newTruePrice - truePrice) * size;
  }
  
  if (direction === 'BUY') {
    newInventory = inventory + size;
    newCash = cash - (price * size);
    
    if (inventory >= 0) {
      const totalCost = (inventory > 0 ? averageEntryPrice * inventory : 0) + (price * size);
      newAvgEntry = totalCost / newInventory;
    } else {
      if (newInventory <= 0) {
        newAvgEntry = averageEntryPrice;
      } else {
        newAvgEntry = price;
      }
    }
  } else {
    newInventory = inventory - size;
    newCash = cash + (price * size);
    
    if (inventory <= 0) {
      const totalCost = (inventory < 0 ? averageEntryPrice * Math.abs(inventory) : 0) + (price * size);
      newAvgEntry = newInventory !== 0 ? totalCost / Math.abs(newInventory) : 0;
    } else {
      if (newInventory >= 0) {
        newAvgEntry = averageEntryPrice;
      } else {
        newAvgEntry = price;
      }
    }
  }
  
  // Update cumulative P&L tracking
  const newGrossSpreadPnL = state.grossSpreadPnL + grossSpread;
  const newSlippagePnL = state.slippagePnL + slippage;
  const newRealizedSpreadPnL = state.realizedSpreadPnL + realizedSpread;
  const newMarketImpactPnL = state.marketImpactPnL + marketImpactCost;
  
  // Update margin state
  const newUsedMargin = Math.abs(newInventory) * newTruePrice * config.marginRate;
  const newAvailableMargin = config.totalCapital - newUsedMargin;
  const newMarginUtilization = config.totalCapital > 0 ? newUsedMargin / config.totalCapital : 0;
  
  // Update toxic flow indicator (rolling average of informed trade direction)
  const toxicDirection = wasInformed ? (direction === 'BUY' ? 1 : -1) : 0;
  const newToxicFlowIndicator = state.toxicFlowIndicator * 0.9 + toxicDirection * 0.1;
  
  // Update toxic P&L
  const toxicPnLChange = wasInformed ? -slippage : 0;
  
  // Track recent trade timestamps for Hawkes process
  const newRecentTradeTimestamps = [...state.recentTradeTimestamps, timestamp].slice(-MAX_RECENT_TRADES);
  
  const trade: Trade = {
    id: generateId(),
    timestamp,
    direction,
    price,
    size,
    requestedSize: fillResult.filledSize + fillResult.remainingSize,
    inventoryAfter: newInventory,
    grossSpread,
    slippage,
    realizedSpread,
    marketImpact: marketImpactCost,
    pnlImpact: realizedSpread, // For compatibility
    wasInformed,
    queuePosition,
    wasPartialFill,
  };
  
  const fillMarker: FillMarker = {
    timestamp,
    price,
    direction,
  };
  
  const newTrades = [trade, ...state.trades].slice(0, MAX_TRADES);
  const newFillMarkers = [...state.fillMarkers, fillMarker].slice(-MAX_HISTORY_LENGTH);
  
  return {
    ...state,
    truePrice: newTruePrice,
    inventory: newInventory,
    cash: newCash,
    averageEntryPrice: newAvgEntry,
    
    // Margin state
    usedMargin: newUsedMargin,
    availableMargin: newAvailableMargin,
    marginUtilization: newMarginUtilization,
    
    // P&L tracking
    grossSpreadPnL: newGrossSpreadPnL,
    slippagePnL: newSlippagePnL,
    realizedSpreadPnL: newRealizedSpreadPnL,
    spreadPnL: newRealizedSpreadPnL, // For compatibility
    marketImpactPnL: newMarketImpactPnL,
    
    // Trade tracking
    trades: newTrades,
    fillMarkers: newFillMarkers,
    tradeCount: state.tradeCount + 1,
    buyCount: state.buyCount + (direction === 'BUY' ? 1 : 0),
    sellCount: state.sellCount + (direction === 'SELL' ? 1 : 0),
    partialFillCount: state.partialFillCount + (wasPartialFill ? 1 : 0),
    
    // Order flow tracking
    recentTradeTimestamps: newRecentTradeTimestamps,
    
    // Adverse selection tracking
    informedTradeCount: state.informedTradeCount + (wasInformed ? 1 : 0),
    toxicPnL: state.toxicPnL + toxicPnLChange,
    toxicFlowIndicator: newToxicFlowIndicator,
  };
}

function calculatePnL(state: SimulationState): {
  totalPnL: number;
  realizedPnL: number;
  unrealizedPnL: number;
  inventoryPnL: number;
} {
  const { inventory, cash, truePrice, spreadPnL, config } = state;
  
  // Mark to market - properly account for starting capital
  // Starting capital = startingCash + startingInventory * initialPrice
  // Current value = cash + inventory * currentPrice
  // P&L = Current - Starting
  const startingValue = config.startingCash + (config.startingInventory * config.initialPrice);
  const currentValue = cash + (inventory * truePrice);
  const totalPnL = currentValue - startingValue;
  
  // Unrealized is current position marked to market vs entry price
  const unrealizedPnL = inventory !== 0
    ? inventory * (truePrice - state.averageEntryPrice)
    : 0;
  
  // Realized is total minus unrealized
  const realizedPnL = totalPnL - unrealizedPnL;
  
  // Inventory P&L is the residual after spread
  const inventoryPnL = totalPnL - spreadPnL;
  
  return { totalPnL, realizedPnL, unrealizedPnL, inventoryPnL };
}

/**
 * Update state with an external price (from Pyth or other source)
 * This is used when priceSource is 'pyth'
 */
export function updateExternalPrice(
  state: SimulationState,
  newPrice: number,
  timestamp?: number
): SimulationState {
  // Ensure timestamp is always increasing (for chart library compatibility)
  const lastTimestamp = state.priceHistory.length > 0 
    ? state.priceHistory[state.priceHistory.length - 1]?.timestamp ?? 0
    : 0;
  
  // Use provided timestamp or current time, but ensure it's at least 1ms after the last one
  let now = timestamp ?? Date.now();
  if (now <= lastTimestamp) {
    now = lastTimestamp + 1;
  }
  
  // Update price history
  const newPriceHistory = [...state.priceHistory, { timestamp: now, price: newPrice }]
    .slice(-MAX_HISTORY_LENGTH);
  
  let newState: SimulationState = {
    ...state,
    truePrice: newPrice,
    priceHistory: newPriceHistory,
  };
  
  // Update quote based on new price (keeping user's spread and offset)
  newState = updateQuote(newState, state.quote.spread, state.quote.offset);
  
  // Calculate P&L
  const pnl = calculatePnL(newState);
  newState = {
    ...newState,
    ...pnl,
  };
  
  // Update history
  const newInventoryHistory = [
    ...newState.inventoryHistory,
    { timestamp: now, inventory: newState.inventory }
  ].slice(-MAX_HISTORY_LENGTH);
  
  const newPnLHistory = [
    ...newState.pnlHistory,
    { 
      timestamp: now, 
      total: pnl.totalPnL, 
      spread: newState.spreadPnL, 
      inventory: pnl.inventoryPnL 
    }
  ].slice(-MAX_HISTORY_LENGTH);
  
  return {
    ...newState,
    inventoryHistory: newInventoryHistory,
    pnlHistory: newPnLHistory,
  };
}

export function tick(state: SimulationState): SimulationState {
  if (!state.isRunning) return state;
  
  const now = Date.now();
  const { config, speed } = state;
  
  // If using external price source (Pyth), only process order flow
  if (config.priceSource === 'pyth') {
    return tickWithExternalPrice(state, now);
  }
  
  const dtMs = config.tickInterval * speed;
  const dtSeconds = dtMs / 1000;
  
  // === PRICE UPDATE ===
  let newPrice: number;
  let jumped = false;
  
  // Calculate drift component (annualized drift converted to per-tick)
  const dtYears = msToYears(dtMs);
  const driftComponent = config.priceDrift * dtYears * state.truePrice;
  
  if (config.priceModel === 'microstructure') {
    // Use realistic microstructure model with mean reversion and jumps
    const result = microstructurePriceUpdate(
      state.truePrice,
      state.anchorPrice,
      config.volatility,
      dtSeconds,
      config.meanReversionStrength,
      config.jumpProbability,
      config.jumpSize
    );
    // Add drift to microstructure model
    newPrice = roundTo(result.price + driftComponent, 2);
    jumped = result.jumped;
  } else {
    // GBM model with drift: dS/S = μ dt + σ dW
    const z = randomNormal();
    const drift = (config.priceDrift - 0.5 * config.volatility * config.volatility) * dtYears;
    const diffusion = config.volatility * Math.sqrt(dtYears) * z;
    newPrice = roundTo(state.truePrice * Math.exp(drift + diffusion), 2);
  }
  
  // Update price history
  const newPriceHistory = [...state.priceHistory, { timestamp: now, price: newPrice }]
    .slice(-MAX_HISTORY_LENGTH);
  
  // Calculate recent realized volatility
  const prices = newPriceHistory.map(p => p.price);
  const newRecentVolatility = calculateRecentVolatility(prices, 20);
  
  // Update fair value estimation (for fog of war mode)
  // Uses VWAP-like estimate weighted by recent trades
  const { estimatedFairValue, fairValueConfidence } = updateFairValueEstimate(
    state,
    newPrice,
    newPriceHistory
  );
  
  let newState: SimulationState = {
    ...state,
    truePrice: newPrice,
    priceHistory: newPriceHistory,
    recentVolatility: newRecentVolatility,
    lastJumpTime: jumped ? now : state.lastJumpTime,
    estimatedFairValue,
    fairValueConfidence,
    tickCount: state.tickCount + 1,
  };
  
  // Update quote based on new price (keeping user's spread and offset)
  newState = updateQuote(newState, state.quote.spread, state.quote.offset);
  
  // Update competitor quotes if enabled
  if (config.enableCompetitors && config.competitorCount > 0) {
    newState = updateCompetitorQuotes(newState, now);
  }
  
  // Update hedge instrument price if enabled
  if (config.enableHedging && newState.hedgeInstrument) {
    newState = updateHedgeInstrument(newState);
  }
  
  // === ORDER ARRIVAL ===
  // Use Hawkes process or simple Poisson based on config
  let arrivalRate: number;
  if (config.useHawkesProcess) {
    arrivalRate = hawkesArrivalRate(
      config.orderArrivalRate,
      state.recentTradeTimestamps,
      now,
      config.hawkesExcitation,
      config.hawkesHalfLife,
      newRecentVolatility
    );
  } else {
    arrivalRate = config.orderArrivalRate;
  }
  
  // Store current arrival rate for display
  newState = { ...newState, currentArrivalRate: arrivalRate };
  
  if (poissonEvent(arrivalRate * speed, dtSeconds)) {
    // Generate order using momentum-based informed traders
    const order = generateOrder(config, prices, newRecentVolatility);
    const fillResult = checkFill(newState, order);
    
    if (fillResult.filled && !fillResult.competitorStole) {
      newState = executeTrade(newState, fillResult, now, order.isInformed);
    }
  }
  
  // === P&L CALCULATION ===
  const pnl = calculatePnL(newState);
  newState = {
    ...newState,
    ...pnl,
  };
  
  // Update margin state
  const usedMargin = Math.abs(newState.inventory) * newState.truePrice * config.marginRate;
  const availableMargin = config.totalCapital - usedMargin;
  const marginUtilization = config.totalCapital > 0 ? usedMargin / config.totalCapital : 0;
  
  newState = {
    ...newState,
    usedMargin,
    availableMargin,
    marginUtilization,
  };
  
  // Update history
  const newInventoryHistory = [
    ...newState.inventoryHistory,
    { timestamp: now, inventory: newState.inventory }
  ].slice(-MAX_HISTORY_LENGTH);
  
  const newPnLHistory = [
    ...newState.pnlHistory,
    { 
      timestamp: now, 
      total: pnl.totalPnL, 
      spread: newState.realizedSpreadPnL, 
      inventory: pnl.inventoryPnL 
    }
  ].slice(-MAX_HISTORY_LENGTH);
  
  return {
    ...newState,
    inventoryHistory: newInventoryHistory,
    pnlHistory: newPnLHistory,
  };
}

/**
 * Update fair value estimate based on recent trades and price history
 * Used in fog of war mode where true price is hidden
 */
function updateFairValueEstimate(
  state: SimulationState,
  currentPrice: number,
  priceHistory: { timestamp: number; price: number }[]
): { estimatedFairValue: number; fairValueConfidence: number } {
  // If we have recent trades, use VWAP-like estimate
  const recentTrades = state.trades.slice(0, 10);
  
  if (recentTrades.length > 0) {
    // VWAP of recent trades
    let totalValue = 0;
    let totalSize = 0;
    for (const trade of recentTrades) {
      totalValue += trade.price * trade.size;
      totalSize += trade.size;
    }
    const vwap = totalValue / totalSize;
    
    // Blend with recent price average
    const recentPrices = priceHistory.slice(-10);
    const avgPrice = recentPrices.reduce((sum, p) => sum + p.price, 0) / recentPrices.length;
    
    // 60% VWAP, 40% recent price average
    const estimatedFairValue = vwap * 0.6 + avgPrice * 0.4;
    
    // Confidence is higher when trades are recent and consistent
    const priceStdDev = calculatePriceStdDev(recentPrices.map(p => p.price));
    const confidenceFromVolatility = Math.max(0.3, 1 - priceStdDev * 10);
    const confidenceFromTrades = Math.min(1, recentTrades.length / 5);
    const fairValueConfidence = confidenceFromVolatility * 0.5 + confidenceFromTrades * 0.5;
    
    return { estimatedFairValue, fairValueConfidence };
  }
  
  // No trades - use price history average with low confidence
  const recentPrices = priceHistory.slice(-20);
  const avgPrice = recentPrices.reduce((sum, p) => sum + p.price, 0) / recentPrices.length;
  
  return { 
    estimatedFairValue: avgPrice || currentPrice, 
    fairValueConfidence: 0.5 
  };
}

function calculatePriceStdDev(prices: number[]): number {
  if (prices.length < 2) return 0;
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
  return Math.sqrt(variance) / mean; // Normalized by mean
}

/**
 * Update competing market maker quotes
 */
function updateCompetitorQuotes(state: SimulationState, now: number): SimulationState {
  const { config, truePrice, recentVolatility } = state;
  const competitors: typeof state.competitorQuotes = [];
  
  for (let i = 0; i < config.competitorCount; i++) {
    const style = i === 0 ? 'tight' : (i === 1 ? 'wide' : 'adaptive');
    
    let spread: number;
    switch (style) {
      case 'tight':
        // Aggressive competitor with tight spreads
        spread = config.maxAggression * 0.6;
        break;
      case 'wide':
        // Conservative competitor with wide spreads
        spread = config.maxAggression * 1.5;
        break;
      case 'adaptive':
        // Adapts to volatility
        spread = config.maxAggression * (0.8 + recentVolatility * 2);
        break;
    }
    
    // Add some random jitter
    spread *= (0.9 + Math.random() * 0.2);
    
    competitors.push({
      id: `competitor-${i}`,
      bid: roundTo(truePrice - spread / 2, 2),
      offer: roundTo(truePrice + spread / 2, 2),
      spread: roundTo(spread, 2),
      style,
    });
  }
  
  return { ...state, competitorQuotes: competitors };
}

/**
 * Update hedge instrument price (correlated with underlying)
 */
function updateHedgeInstrument(state: SimulationState): SimulationState {
  if (!state.hedgeInstrument) return state;
  
  const { truePrice, hedgeInstrument } = state;
  
  // Hedge instrument tracks underlying with lag and noise
  const correlation = hedgeInstrument.correlation;
  const noise = randomNormal() * truePrice * 0.001; // Small noise
  const lag = (truePrice - hedgeInstrument.price) * 0.3; // Partial catchup
  
  const newHedgePrice = hedgeInstrument.price + lag * correlation + noise;
  
  return {
    ...state,
    hedgeInstrument: {
      ...hedgeInstrument,
      price: roundTo(newHedgePrice, 2),
    },
  };
}

/**
 * Tick for external price mode - only processes order flow
 * Price is updated separately via updateExternalPrice()
 */
function tickWithExternalPrice(state: SimulationState, now: number): SimulationState {
  const { config, speed } = state;
  
  // Calculate recent volatility
  const prices = state.priceHistory.map(p => p.price);
  const newRecentVolatility = calculateRecentVolatility(prices, 20);
  
  let newState: SimulationState = {
    ...state,
    tickCount: state.tickCount + 1,
    recentVolatility: newRecentVolatility,
  };
  
  const dtMs = config.tickInterval * speed;
  const dtSeconds = dtMs / 1000;
  
  // Use Hawkes process or simple Poisson
  let arrivalRate: number;
  if (config.useHawkesProcess) {
    arrivalRate = hawkesArrivalRate(
      config.orderArrivalRate,
      state.recentTradeTimestamps,
      now,
      config.hawkesExcitation,
      config.hawkesHalfLife,
      newRecentVolatility
    );
  } else {
    arrivalRate = config.orderArrivalRate;
  }
  
  newState = { ...newState, currentArrivalRate: arrivalRate };
  
  if (poissonEvent(arrivalRate * speed, dtSeconds)) {
    // Generate order using momentum-based informed traders
    const order = generateOrder(config, prices, newRecentVolatility);
    const fillResult = checkFill(newState, order);
    
    if (fillResult.filled && !fillResult.competitorStole) {
      newState = executeTrade(newState, fillResult, now, order.isInformed);
    }
  }
  
  // Calculate P&L
  const pnl = calculatePnL(newState);
  newState = {
    ...newState,
    ...pnl,
  };
  
  return newState;
}

export function setRunning(state: SimulationState, isRunning: boolean): SimulationState {
  return { ...state, isRunning };
}

export function setSpeed(state: SimulationState, speed: number): SimulationState {
  return { ...state, speed: clamp(speed, 0.5, 5) };
}

export function updateConfig(
  state: SimulationState,
  configUpdate: Partial<SimulationConfig>
): SimulationState {
  return {
    ...state,
    config: { ...state.config, ...configUpdate },
  };
}

export function applyPreset(
  state: SimulationState,
  preset: SimulationPreset
): SimulationState {
  const presetConfig = PRESET_CONFIGS[preset];
  return updateConfig(state, presetConfig);
}

export function resetSimulation(config: Partial<SimulationConfig> = {}): SimulationState {
  return createInitialState(config);
}

/**
 * Calculate the estimated cost of hedging via the hedge instrument
 */
export function calculateHedgeCost(state: SimulationState): {
  available: boolean;
  estimatedCost: number;
  hedgePrice: number;
  inventoryToHedge: number;
} {
  const { inventory, hedgeInstrument, config } = state;
  
  if (!config.enableHedging || !hedgeInstrument || !hedgeInstrument.available) {
    return {
      available: false,
      estimatedCost: 0,
      hedgePrice: 0,
      inventoryToHedge: 0,
    };
  }
  
  if (inventory === 0) {
    return {
      available: true,
      estimatedCost: 0,
      hedgePrice: hedgeInstrument.price,
      inventoryToHedge: 0,
    };
  }
  
  // To flatten, we do the opposite trade
  // If long, we sell via hedge; if short, we buy
  const direction = inventory > 0 ? 'SELL' : 'BUY';
  const size = Math.abs(inventory);
  
  // Calculate cost: spread + estimated slippage
  const halfSpread = hedgeInstrument.spread / 2;
  const spreadCost = halfSpread * size;
  
  // Market impact estimate
  const avgSize = (config.minTradeSize + config.maxTradeSize) / 2;
  const impactEstimate = (size / avgSize) * config.marketImpactCoefficient / 10000 * hedgeInstrument.price * size;
  
  const estimatedCost = spreadCost + impactEstimate;
  const hedgePrice = direction === 'SELL' 
    ? hedgeInstrument.price - halfSpread 
    : hedgeInstrument.price + halfSpread;
  
  return {
    available: true,
    estimatedCost,
    hedgePrice,
    inventoryToHedge: size,
  };
}

/**
 * Execute a hedge trade to flatten inventory via the hedge instrument
 */
export function executeHedge(state: SimulationState): SimulationState {
  const { inventory, hedgeInstrument, config, cash } = state;
  
  if (!config.enableHedging || !hedgeInstrument || !hedgeInstrument.available) {
    return state;
  }
  
  if (inventory === 0) {
    return state;
  }
  
  const now = Date.now();
  const direction: 'BUY' | 'SELL' = inventory > 0 ? 'SELL' : 'BUY';
  const size = Math.abs(inventory);
  const halfSpread = hedgeInstrument.spread / 2;
  
  // Execute at hedge instrument price with spread
  const price = direction === 'SELL' 
    ? hedgeInstrument.price - halfSpread 
    : hedgeInstrument.price + halfSpread;
  
  // Calculate cash change
  const cashChange = direction === 'SELL' ? price * size : -price * size;
  const newCash = cash + cashChange;
  
  // Calculate realized P&L
  let realizedPnL = 0;
  if (direction === 'SELL' && inventory > 0) {
    // Closing long position
    realizedPnL = (price - state.averageEntryPrice) * size;
  } else if (direction === 'BUY' && inventory < 0) {
    // Closing short position
    realizedPnL = (state.averageEntryPrice - price) * size;
  }
  
  // Create trade record
  const trade: Trade = {
    id: generateId(),
    timestamp: now,
    direction,
    price,
    size,
    requestedSize: size,
    inventoryAfter: 0,
    grossSpread: 0, // No spread captured on hedge
    slippage: halfSpread * size,
    realizedSpread: -halfSpread * size, // We pay the spread
    marketImpact: 0,
    pnlImpact: -halfSpread * size,
    wasInformed: false,
    queuePosition: 'front',
    wasPartialFill: false,
  };
  
  const fillMarker: FillMarker = {
    timestamp: now,
    price,
    direction,
  };
  
  const newTrades = [trade, ...state.trades].slice(0, MAX_TRADES);
  const newFillMarkers = [...state.fillMarkers, fillMarker].slice(-MAX_HISTORY_LENGTH);
  
  // Update P&L after hedge
  const newSpreadPnL = state.realizedSpreadPnL - halfSpread * size;
  
  return {
    ...state,
    inventory: 0,
    cash: newCash,
    averageEntryPrice: 0,
    
    // Margin is now zero
    usedMargin: 0,
    availableMargin: config.totalCapital,
    marginUtilization: 0,
    
    // Update P&L tracking
    slippagePnL: state.slippagePnL + halfSpread * size,
    realizedSpreadPnL: newSpreadPnL,
    spreadPnL: newSpreadPnL,
    
    trades: newTrades,
    fillMarkers: newFillMarkers,
    tradeCount: state.tradeCount + 1,
    buyCount: state.buyCount + (direction === 'BUY' ? 1 : 0),
    sellCount: state.sellCount + (direction === 'SELL' ? 1 : 0),
    
    recentTradeTimestamps: [...state.recentTradeTimestamps, now].slice(-MAX_RECENT_TRADES),
  };
}

