// Level definitions for the market making game

import { Level } from './types';

export const LEVELS: Level[] = [
  // ============================================
  // TIER 1: BASICS (Levels 1-3)
  // Features: True price visible, no competition, simple price model
  // ============================================
  {
    id: 1,
    name: 'First Trades',
    subtitle: 'Learn the basics',
    description: 'Welcome to market making! Your job is to quote bids and offers. You\'re starting at 15¢ spread - try tightening it further to capture more trades!',
    tier: 1,
    duration: 60,
    config: {
      volatility: 0.1,
      orderArrivalRate: 1.5,
      buyProbability: 0.5,
      maxInventory: 1000,
      maxAggression: 0.08,
      // Tier 1: Simple mode
      priceModel: 'gbm', // Simple price model for beginners
      useHawkesProcess: false, // Simple Poisson arrival
      enableMarketImpact: false, // No impact yet
      enableMarginConstraints: false, // No margin
      showTruePrice: true, // Full visibility
      enableCompetitors: false, // No competition
      enableHedging: false, // No hedging
    },
    objectives: [
      { type: 'trade_count', target: 10, description: 'Complete 10 trades' },
      { type: 'pnl_target', target: 25, description: 'Reach $25 P&L' },
    ],
    failConditions: [
      { type: 'time_expired', threshold: 60, description: 'Time ran out' },
      { type: 'max_drawdown', threshold: 30, description: 'Lost too much money' },
    ],
    starConditions: [
      { stars: 1, description: '10 trades + $25 P&L', condition: (s) => s.tradeCount >= 10 && s.pnl >= 25 },
      { stars: 2, description: '10 trades + $40 P&L', condition: (s) => s.tradeCount >= 10 && s.pnl >= 40 },
      { stars: 3, description: '$55 P&L in under 50s', condition: (s) => s.tradeCount >= 10 && s.pnl >= 55 && s.timeElapsed < 50 },
    ],
    events: [],
    tutorialSteps: [
      { id: 'welcome', target: 'general', title: 'Welcome!', content: 'You\'re a market maker. You quote prices where you\'ll buy (bid) and sell (offer). The spread between them is your potential profit.' },
      { id: 'chart', target: 'chart', title: 'Price Chart', content: 'The blue line is the "true" price. Green line is your bid, red is your offer. When they\'re close to the price, you get more fills.' },
      { id: 'spread', target: 'spread', title: 'Spread Control', content: 'You\'re at 15¢ spread - fills are happening! Try tightening to 10¢ for more trades, or widen to reduce risk. Find the sweet spot!' },
    ],
    learningInsight: 'Market makers profit by capturing the spread between their bid and offer. More trades = more spread captured.',
  },
  {
    id: 2,
    name: 'Spread Matters',
    subtitle: 'Find the sweet spot',
    description: 'Tighter spreads get more fills but build inventory faster. Find the right balance - but watch your position!',
    tier: 1,
    duration: 75,
    config: {
      volatility: 0.12,
      orderArrivalRate: 1.3,
      buyProbability: 0.5,
      maxInventory: 500,
      maxAggression: 0.08,
      // Tier 1: Simple mode
      priceModel: 'gbm',
      useHawkesProcess: false,
      enableMarketImpact: false,
      enableMarginConstraints: false,
      showTruePrice: true,
      enableCompetitors: false,
      enableHedging: false,
    },
    objectives: [
      { type: 'pnl_target', target: 60, description: 'Reach $60 P&L' },
    ],
    failConditions: [
      { type: 'time_expired', threshold: 75, description: 'Time ran out' },
      { type: 'max_drawdown', threshold: 60, description: 'Lost too much money' },
      { type: 'inventory_breach', threshold: 500, description: 'Inventory exceeded ±500' },
    ],
    starConditions: [
      { stars: 1, description: 'Reach $60 P&L', condition: (s) => s.pnl >= 60 },
      { stars: 2, description: 'Reach $85 P&L', condition: (s) => s.pnl >= 85 },
      { stars: 3, description: 'Reach $110 P&L with max inventory ≤350', condition: (s) => s.pnl >= 110 && s.maxInventory <= 350 },
    ],
    events: [],
    tutorialSteps: [
      { id: 'spread-tip', target: 'spread', title: 'Spread Strategy', content: 'With low aggression (8¢), you need a tighter spread to get fills. Try 6-8¢ spread.' },
      { id: 'watch-pnl', target: 'pnl', title: 'Watch Your P&L', content: 'Spread P&L (yellow) trends up with each trade. Inventory P&L (purple) fluctuates with price.' },
    ],
    learningInsight: 'Spread width is a tradeoff: tight spreads capture more trades but build inventory that exposes you to price risk.',
  },
  {
    id: 3,
    name: 'Position Check',
    subtitle: 'Watch your inventory',
    description: 'Inventory is dangerous! You\'re starting with +150 shares. Complete trades while keeping your position under control. Use the offset to attract sellers and reduce your long!',
    tier: 1,
    duration: 75,
    config: {
      volatility: 0.12, // Lower vol for learning level
      orderArrivalRate: 1.2, // Slower pace to give time to react
      buyProbability: 0.58, // Slightly more buys to help reduce long position
      maxInventory: 500,
      maxAggression: 0.10,
      startingInventory: 150, // Reduced from 200 for more headroom
      // Tier 1: Simple mode - smooth price action
      priceModel: 'gbm', // Use simple GBM for Tier 1 learning
      useHawkesProcess: false,
      enableMarketImpact: false,
      enableMarginConstraints: false,
      showTruePrice: true,
      enableCompetitors: false,
      enableHedging: false,
    },
    objectives: [
      { type: 'trade_count', target: 10, description: 'Complete 10 trades' },
      { type: 'max_inventory', target: 350, description: 'Keep inventory within ±350' },
    ],
    failConditions: [
      { type: 'inventory_breach', threshold: 350, description: 'Inventory exceeded ±350' },
      { type: 'time_expired', threshold: 75, description: 'Time ran out' },
    ],
    starConditions: [
      { stars: 1, description: '10 trades without breach', condition: (s) => s.tradeCount >= 10 && s.inventoryBreaches === 0 },
      { stars: 2, description: 'Also P&L ≥ $25', condition: (s) => s.tradeCount >= 10 && s.inventoryBreaches === 0 && s.pnl >= 25 },
      { stars: 3, description: 'Also final inventory ≤±75', condition: (s) => s.tradeCount >= 10 && s.inventoryBreaches === 0 && s.pnl >= 25 && Math.abs(s.finalInventory) <= 75 },
    ],
    events: [],
    tutorialSteps: [
      { id: 'inventory', target: 'inventory', title: 'Inventory Risk', content: 'You\'re starting with +200 shares! When inventory builds up, you\'re exposed to price moves. If you\'re long and price drops, you lose money!' },
      { id: 'offset-intro', target: 'offset', title: 'The Offset Control', content: 'This is how you manage inventory. Negative offset = lower prices = you SELL more (reduces long). Positive offset = higher prices = you BUY more (reduces short).' },
    ],
    learningInsight: 'Inventory is the core risk of market making. Price moves against your position can wipe out spread profits.',
  },

  // ============================================
  // TIER 2: INVENTORY MANAGEMENT (Levels 4-6)
  // Features: Margin constraints, clustered order flow, skew advisor hints
  // ============================================
  {
    id: 4,
    name: 'The Skew',
    subtitle: 'Flatten your book',
    description: 'You\'re starting with +300 shares and buyers keep coming! Use the offset (skew) to attract sellers and flatten your position before time runs out.',
    tier: 2,
    duration: 60,
    config: {
      volatility: 0.12, // Lower vol for learning
      orderArrivalRate: 1.8,
      buyProbability: 0.60, // More buys = more sells for you = easier to flatten long
      maxInventory: 1000,
      maxAggression: 0.10,
      startingInventory: 300, // Reduced from 500
      minTradeSize: 40, // Smaller trades for finer control
      maxTradeSize: 120,
      // Tier 2: Smooth price action, learning skew mechanics
      priceModel: 'gbm', // Simple GBM for learning
      useHawkesProcess: false, // No clustering - predictable flow
      enableMarketImpact: false,
      enableMarginConstraints: false,
      showTruePrice: true,
      enableCompetitors: false,
      enableHedging: false,
    },
    objectives: [
      { type: 'flatten_inventory', target: 150, description: 'Get inventory within ±150' },
    ],
    failConditions: [
      { type: 'time_expired', threshold: 60, description: 'Time ran out' },
      { type: 'max_drawdown', threshold: 120, description: 'Lost too much money' },
    ],
    starConditions: [
      { stars: 1, description: 'Flatten to ±150', condition: (s) => Math.abs(s.finalInventory) <= 150 },
      { stars: 2, description: 'Flatten to ±100 with P&L ≥ $10', condition: (s) => Math.abs(s.finalInventory) <= 100 && s.pnl >= 10 },
      { stars: 3, description: 'Flatten to ±50 with P&L ≥ $25', condition: (s) => Math.abs(s.finalInventory) <= 50 && s.pnl >= 25 },
    ],
    events: [],
    learningInsight: 'Skewing your quotes is the primary tool for inventory management. Attract the side you need to flatten.',
  },
  {
    id: 5,
    name: 'Flow Imbalance',
    subtitle: 'Survive the pressure',
    description: 'Buyers are dominating! 65% of orders are buys and the price is trending up. Watch your margin usage and skew aggressively to survive.',
    tier: 2,
    duration: 90,
    config: {
      volatility: 0.12,
      orderArrivalRate: 1.3,
      buyProbability: 0.65,
      maxInventory: 600,
      maxAggression: 0.08,
      minTradeSize: 40,
      maxTradeSize: 120,
      // Tier 2: GBM with upward drift to match buyer-dominated narrative
      priceModel: 'gbm',
      priceDrift: 800, // Upward trend (~$1 over 90s) - buyers pushing price up!
      useHawkesProcess: false,
      enableMarketImpact: false,
      enableMarginConstraints: true,
      totalCapital: 25000,
      marginRate: 0.20,
      showTruePrice: true,
      enableCompetitors: false,
      enableHedging: false,
    },
    objectives: [
      { type: 'survive_time', target: 90, description: 'Survive 90 seconds' },
      { type: 'pnl_target', target: 20, description: 'End with P&L ≥ $20' },
    ],
    failConditions: [
      { type: 'inventory_breach', threshold: 600, description: 'Inventory exceeded ±600' },
      { type: 'max_drawdown', threshold: 150, description: 'Lost too much money' },
    ],
    starConditions: [
      { stars: 1, description: 'Survive with P&L ≥ $20', condition: (s) => s.pnl >= 20 },
      { stars: 2, description: 'P&L ≥ $45', condition: (s) => s.pnl >= 45 },
      { stars: 3, description: 'P&L ≥ $70 with max inventory ≤450', condition: (s) => s.pnl >= 70 && s.maxInventory <= 450 },
    ],
    events: [],
    learningInsight: 'Imbalanced flow forces you to skew aggressively. You\'re paying to reduce risk, but that\'s often worth it.',
  },
  {
    id: 6,
    name: 'The Reversal',
    subtitle: 'Adapt to change',
    description: 'Price is trending up with buyers dominating. But after 60 seconds, everything flips - sellers take over and price reverses. Adapt your skew quickly!',
    tier: 2,
    duration: 120,
    config: {
      volatility: 0.12,
      orderArrivalRate: 1.3,
      buyProbability: 0.60,
      maxInventory: 600,
      maxAggression: 0.08,
      minTradeSize: 40,
      maxTradeSize: 120,
      // Tier 2: GBM with drift that reverses mid-level
      priceModel: 'gbm',
      priceDrift: 600, // Upward trend initially - buyers in control
      useHawkesProcess: false,
      enableMarketImpact: false,
      enableMarginConstraints: true,
      totalCapital: 22000,
      marginRate: 0.22,
      showTruePrice: true,
      enableCompetitors: false,
      enableHedging: false,
    },
    objectives: [
      { type: 'survive_time', target: 120, description: 'Survive the full duration' },
      { type: 'pnl_target', target: 40, description: 'End with P&L ≥ $40' },
    ],
    failConditions: [
      { type: 'inventory_breach', threshold: 600, description: 'Inventory exceeded limits' },
      { type: 'max_drawdown', threshold: 180, description: 'Lost too much money' },
      { type: 'time_expired', threshold: 120, description: 'Time ran out' },
    ],
    starConditions: [
      { stars: 1, description: 'No breaches and P&L ≥ $40', condition: (s) => s.inventoryBreaches === 0 && s.pnl >= 40 },
      { stars: 2, description: 'P&L ≥ $70', condition: (s) => s.inventoryBreaches === 0 && s.pnl >= 70 },
      { stars: 3, description: 'P&L ≥ $100 with max inventory ≤450', condition: (s) => s.inventoryBreaches === 0 && s.pnl >= 100 && s.maxInventory <= 450 },
    ],
    events: [
      {
        type: 'flow_flip',
        triggerTime: 60,
        duration: 60,
        config: { buyProbability: 0.40, priceDrift: -600 }, // Sellers take over, price reverses!
        warningText: 'MARKET REVERSAL!',
        description: 'Sellers taking over - price dropping!',
      },
    ],
    learningInsight: 'Markets can flip direction suddenly. Successful market makers anticipate and adapt their skew quickly to changing conditions.',
  },

  // ============================================
  // TIER 3: VOLATILITY (Levels 7-9)
  // Features: FOG OF WAR, 1 competitor, hedging available, market impact, jumps
  // ============================================
  {
    id: 7,
    name: 'Calm Before Storm',
    subtitle: 'Brace for impact',
    description: 'FOG OF WAR: The true price is now hidden - you only see an estimate! Trade actively in the calm period, but prepare for the volatility spike. Use the hedge instrument if needed.',
    tier: 3,
    duration: 105,
    config: {
      volatility: 0.08,
      orderArrivalRate: 1.2,
      buyProbability: 0.5,
      maxInventory: 400,
      maxAggression: 0.10,
      // Tier 3: Advanced features with manageable volatility
      priceModel: 'microstructure',
      meanReversionStrength: 0.12,
      jumpProbability: 0.008, // Occasional jumps
      jumpSize: 0.0015, // ~15 cents on $100
      useHawkesProcess: true,
      hawkesExcitation: 0.3,
      enableMarketImpact: true,
      marketImpactCoefficient: 0.5, // Gentle impact for liquid asset
      enableMarginConstraints: true,
      totalCapital: 15000,
      marginRate: 0.25,
      showTruePrice: false,
      enableCompetitors: true,
      competitorCount: 1,
      enableHedging: true,
    },
    objectives: [
      { type: 'survive_time', target: 105, description: 'Survive the storm' },
      { type: 'trade_count', target: 20, description: 'Complete 20 trades' },
      { type: 'pnl_target', target: 35, description: 'End with P&L ≥ $35' },
    ],
    failConditions: [
      { type: 'pnl_below', threshold: -80, description: 'Lost too much during the spike' },
      { type: 'inventory_breach', threshold: 400, description: 'Inventory exceeded ±400' },
      { type: 'time_expired', threshold: 105, description: 'Time ran out' },
    ],
    starConditions: [
      { stars: 1, description: 'P&L ≥ $35 with 20+ trades', condition: (s) => s.pnl >= 35 && s.tradeCount >= 20 },
      { stars: 2, description: 'P&L ≥ $60 with 20+ trades', condition: (s) => s.pnl >= 60 && s.tradeCount >= 20 },
      { stars: 3, description: 'P&L ≥ $85 with max inventory ≤300', condition: (s) => s.pnl >= 85 && s.tradeCount >= 20 && s.maxInventory <= 300 },
    ],
    events: [
      {
        type: 'volatility_spike',
        triggerTime: 60,
        duration: 30,
        config: { volatility: 0.25, jumpProbability: 0.02, jumpSize: 0.002 },
        warningText: 'VOLATILITY SPIKE INCOMING',
        description: 'Price getting choppy!',
      },
    ],
    learningInsight: 'Without seeing the true price, you must infer fair value from your fills. Flatten before volatility events.',
  },
  {
    id: 8,
    name: 'Widen or Die',
    subtitle: 'Respect the vol',
    description: 'High volatility with hidden true price. Your trades now move the market! A competitor will steal flow if your spread is too wide. Find the balance.',
    tier: 3,
    duration: 90,
    config: {
      volatility: 0.28, // High but not extreme
      orderArrivalRate: 1.8,
      buyProbability: 0.5,
      maxInventory: 400,
      maxAggression: 0.18,
      // Tier 3: Elevated volatility, still learnable
      priceModel: 'microstructure',
      meanReversionStrength: 0.15,
      jumpProbability: 0.012, // More frequent jumps
      jumpSize: 0.002, // ~20 cents
      useHawkesProcess: true,
      hawkesExcitation: 0.35,
      enableMarketImpact: true,
      marketImpactCoefficient: 0.8, // Slightly more impact in volatile conditions
      enableMarginConstraints: true,
      totalCapital: 15000,
      marginRate: 0.25,
      showTruePrice: false,
      enableCompetitors: true,
      competitorCount: 1,
      enableHedging: true,
    },
    objectives: [
      { type: 'pnl_target', target: 65, description: 'Reach $65 P&L' },
    ],
    failConditions: [
      { type: 'time_expired', threshold: 90, description: 'Time ran out' },
      { type: 'max_drawdown', threshold: 120, description: 'Drawdown exceeded' },
      { type: 'inventory_breach', threshold: 400, description: 'Inventory exceeded limits' },
    ],
    starConditions: [
      { stars: 1, description: 'Reach $65 P&L', condition: (s) => s.pnl >= 65 },
      { stars: 2, description: 'Reach $90 P&L', condition: (s) => s.pnl >= 90 },
      { stars: 3, description: 'Reach $115 P&L with max inventory ≤300', condition: (s) => s.pnl >= 115 && s.maxInventory <= 300 },
    ],
    events: [
      {
        type: 'flow_shock',
        triggerTime: 40,
        duration: 20,
        config: { buyProbability: 0.65 },
        warningText: 'BUYER WAVE INCOMING',
        description: 'Heavy buying in high vol!',
      },
    ],
    learningInsight: 'In high vol with market impact, aggressive trading is costly. Wider spreads protect you but competitors may steal flow.',
  },
  {
    id: 9,
    name: 'Vol Regime',
    subtitle: 'Read the market',
    description: 'Multiple volatility regimes with flow pressure. Use all your tools: spread adjustment, skew, and hedge when needed.',
    tier: 3,
    duration: 120,
    config: {
      volatility: 0.12,
      orderArrivalRate: 1.5,
      buyProbability: 0.5,
      maxInventory: 450,
      maxAggression: 0.12,
      // Tier 3: Multi-regime with moderate complexity
      priceModel: 'microstructure',
      meanReversionStrength: 0.12,
      jumpProbability: 0.01, // Moderate jumps
      jumpSize: 0.0018, // ~18 cents
      useHawkesProcess: true,
      hawkesExcitation: 0.35,
      enableMarketImpact: true,
      marketImpactCoefficient: 0.8,
      enablePartialFills: true,
      enableMarginConstraints: true,
      totalCapital: 15000,
      marginRate: 0.25,
      showTruePrice: false,
      enableCompetitors: true,
      competitorCount: 1,
      enableHedging: true,
    },
    objectives: [
      { type: 'pnl_target', target: 100, description: 'Reach $100 P&L' },
    ],
    failConditions: [
      { type: 'time_expired', threshold: 120, description: 'Time ran out' },
      { type: 'max_drawdown', threshold: 100, description: 'Drawdown exceeded' },
      { type: 'inventory_breach', threshold: 450, description: 'Inventory exceeded ±450' },
    ],
    starConditions: [
      { stars: 1, description: 'Reach $100 P&L', condition: (s) => s.pnl >= 100 },
      { stars: 2, description: 'Reach $130 P&L', condition: (s) => s.pnl >= 130 },
      { stars: 3, description: 'Reach $160 P&L with max inventory ≤350', condition: (s) => s.pnl >= 160 && s.maxInventory <= 350 },
    ],
    events: [
      {
        type: 'volatility_spike',
        triggerTime: 30,
        duration: 20,
        config: { volatility: 0.22, jumpProbability: 0.015, jumpSize: 0.002 },
        warningText: 'HIGH VOL PERIOD',
        description: 'Volatility increasing!',
      },
      {
        type: 'volatility_spike',
        triggerTime: 70,
        duration: 25,
        config: { volatility: 0.28, buyProbability: 0.60, jumpProbability: 0.018, jumpSize: 0.002 },
        warningText: 'VOL + FLOW SURGE',
        description: 'High vol with buyer pressure!',
      },
      {
        type: 'volatility_spike',
        triggerTime: 105,
        duration: 15,
        config: { volatility: 0.20 },
        warningText: 'FINAL VOL PUSH',
        description: 'One more spike!',
      },
    ],
    learningInsight: 'Real markets have regime changes. Professional MMs adjust their parameters based on current conditions.',
  },

  // ============================================
  // TIER 4: MASTER CHALLENGES (Levels 10-12)
  // Features: Full fog of war, 2-3 aggressive competitors, margin pressure, risk-adjusted scoring
  // ============================================
  {
    id: 10,
    name: 'The Squeeze',
    subtitle: 'Tight constraints',
    description: 'You\'re starting short 100 shares with a ±200 limit. Two competitors fight for flow. Flow surges in both directions - use hedge wisely!',
    tier: 4,
    duration: 135,
    config: {
      volatility: 0.18,
      orderArrivalRate: 2.0,
      buyProbability: 0.55,
      maxInventory: 200,
      maxAggression: 0.12,
      startingInventory: -100,
      // Tier 4: Challenging but fair
      priceModel: 'microstructure',
      meanReversionStrength: 0.12,
      jumpProbability: 0.012, // Moderate jumps
      jumpSize: 0.002, // ~20 cents
      useHawkesProcess: true,
      hawkesExcitation: 0.4,
      enableMarketImpact: true,
      marketImpactCoefficient: 1.0, // Noticeable but not punishing
      enablePartialFills: true,
      enableMarginConstraints: true,
      totalCapital: 10000,
      marginRate: 0.3,
      showTruePrice: false,
      enableCompetitors: true,
      competitorCount: 2,
      enableHedging: true,
    },
    objectives: [
      { type: 'pnl_target', target: 80, description: 'Reach $80 P&L' },
      { type: 'max_inventory', target: 200, description: 'Stay within ±200 inventory' },
    ],
    failConditions: [
      { type: 'inventory_breach', threshold: 200, description: 'Inventory exceeded ±200' },
      { type: 'time_expired', threshold: 135, description: 'Time ran out' },
    ],
    starConditions: [
      { stars: 1, description: 'P&L ≥ $80 without breach', condition: (s) => s.pnl >= 80 && s.inventoryBreaches === 0 },
      { stars: 2, description: 'P&L ≥ $110 without breach', condition: (s) => s.pnl >= 110 && s.inventoryBreaches === 0 },
      { stars: 3, description: 'P&L ≥ $140 with max inventory ≤150', condition: (s) => s.pnl >= 140 && s.inventoryBreaches === 0 && s.maxInventory <= 150 },
    ],
    events: [
      {
        type: 'flow_shock',
        triggerTime: 45,
        duration: 20,
        config: { buyProbability: 0.70 },
        warningText: 'BUY FLOW SURGE',
        description: 'Heavy buying pressure!',
      },
      {
        type: 'flow_shock',
        triggerTime: 90,
        duration: 20,
        config: { buyProbability: 0.35 },
        warningText: 'SELL FLOW SURGE',
        description: 'Heavy selling pressure!',
      },
    ],
    learningInsight: 'Tight inventory limits with competitors require constant attention. Risk-adjusted returns matter more than raw P&L.',
  },
  {
    id: 11,
    name: 'Perfect Storm',
    subtitle: 'Everything at once',
    description: 'High vol + imbalanced flow + three competitors + margin pressure. This is what separates professionals from amateurs.',
    tier: 4,
    duration: 150,
    config: {
      volatility: 0.22,
      orderArrivalRate: 2.0,
      buyProbability: 0.6,
      maxInventory: 300,
      maxAggression: 0.15,
      // Tier 4: Challenging but learnable
      priceModel: 'microstructure',
      meanReversionStrength: 0.12,
      jumpProbability: 0.015,
      jumpSize: 0.0022, // ~22 cents max
      useHawkesProcess: true,
      hawkesExcitation: 0.4,
      enableMarketImpact: true,
      marketImpactCoefficient: 1.2,
      enablePartialFills: true,
      enableMarginConstraints: true,
      totalCapital: 12000,
      marginRate: 0.3,
      showTruePrice: false,
      enableCompetitors: true,
      competitorCount: 3,
      enableHedging: true,
    },
    objectives: [
      { type: 'survive_time', target: 150, description: 'Survive 2.5 minutes' },
      { type: 'pnl_target', target: 75, description: 'End with P&L ≥ $75' },
    ],
    failConditions: [
      { type: 'inventory_breach', threshold: 300, description: 'Inventory exceeded limits' },
      { type: 'max_drawdown', threshold: 150, description: 'Drawdown exceeded' },
      { type: 'time_expired', threshold: 150, description: 'Time ran out' },
    ],
    starConditions: [
      { stars: 1, description: 'P&L ≥ $75 without breach', condition: (s) => s.pnl >= 75 && s.inventoryBreaches === 0 },
      { stars: 2, description: 'P&L ≥ $110 without breach', condition: (s) => s.pnl >= 110 && s.inventoryBreaches === 0 },
      { stars: 3, description: 'P&L ≥ $145 with max inventory ≤250', condition: (s) => s.pnl >= 145 && s.inventoryBreaches === 0 && s.maxInventory <= 250 },
    ],
    events: [
      {
        type: 'flow_flip',
        triggerTime: 40,
        duration: 35,
        config: { buyProbability: 0.35 },
        warningText: 'FLOW REVERSAL',
        description: 'Sellers taking over!',
      },
      {
        type: 'dry_spell',
        triggerTime: 75,
        duration: 10,
        config: { orderArrivalRate: 0.8 },
        warningText: 'EYE OF THE STORM',
        description: 'Brief calm - reposition!',
      },
      {
        type: 'volatility_spike',
        triggerTime: 90,
        duration: 40,
        config: { volatility: 0.30, jumpProbability: 0.02, jumpSize: 0.0025 },
        warningText: 'VOLATILITY SURGE',
        description: 'Markets getting wild!',
      },
    ],
    learningInsight: 'Professional market making requires managing multiple risks simultaneously. Prioritize survival over profits.',
  },
  {
    id: 12,
    name: 'Market Maker Final',
    subtitle: 'Prove yourself',
    description: 'The ultimate test. Maximum realism: fog of war, three aggressive competitors, full market impact, tight margins. Show us what you\'ve learned.',
    tier: 4,
    duration: 150,
    config: {
      volatility: 0.20,
      orderArrivalRate: 2.0,
      buyProbability: 0.60,
      maxInventory: 400,
      maxAggression: 0.15,
      startingInventory: 250,
      // Tier 4: Ultimate challenge, still fair
      priceModel: 'microstructure',
      meanReversionStrength: 0.12,
      jumpProbability: 0.018, // Frequent but manageable jumps
      jumpSize: 0.0025, // ~25 cents max
      useHawkesProcess: true,
      hawkesExcitation: 0.45,
      enableMarketImpact: true,
      marketImpactCoefficient: 1.5, // Meaningful but not crushing
      enablePartialFills: true,
      enableMarginConstraints: true,
      totalCapital: 15000,
      marginRate: 0.25,
      showTruePrice: false,
      enableCompetitors: true,
      competitorCount: 3,
      enableHedging: true,
    },
    objectives: [
      { type: 'pnl_target', target: 150, description: 'Reach $150 P&L' },
    ],
    failConditions: [
      { type: 'time_expired', threshold: 150, description: 'Time ran out' },
      { type: 'max_drawdown', threshold: 150, description: 'Drawdown exceeded' },
      { type: 'inventory_breach', threshold: 400, description: 'Inventory exceeded limits' },
    ],
    starConditions: [
      { stars: 1, description: 'Reach $150 P&L', condition: (s) => s.pnl >= 150 },
      { stars: 2, description: 'Reach $190 P&L', condition: (s) => s.pnl >= 190 },
      { stars: 3, description: 'Reach $230 P&L with final inventory ≤±100', condition: (s) => s.pnl >= 230 && Math.abs(s.finalInventory) <= 100 },
    ],
    events: [
      {
        type: 'flow_shock',
        triggerTime: 25,
        duration: 20,
        config: { buyProbability: 0.72 },
        warningText: 'BUYER FRENZY',
        description: 'Heavy buying!',
      },
      {
        type: 'volatility_spike',
        triggerTime: 55,
        duration: 25,
        config: { volatility: 0.28, jumpProbability: 0.025, jumpSize: 0.0025 },
        warningText: 'VOL SPIKE',
        description: 'Hold on tight!',
      },
      {
        type: 'dry_spell',
        triggerTime: 90,
        duration: 15,
        config: { orderArrivalRate: 0.3, buyProbability: 0.35 },
        warningText: 'MARKET QUIET + SELLERS',
        description: 'Few orders, mostly sells...',
      },
      {
        type: 'frenzy',
        triggerTime: 115,
        duration: 25,
        config: { orderArrivalRate: 3.0, buyProbability: 0.4 },
        warningText: 'ORDER FRENZY',
        description: 'Rapid fire orders!',
      },
    ],
    learningInsight: 'Congratulations! You\'ve mastered the core skills of market making: spread management, inventory control, risk-adjusted thinking, and adapting to market conditions.',
  },
];

export function getLevel(id: number): Level | undefined {
  return LEVELS.find(l => l.id === id);
}

export function getLevelsByTier(tier: number): Level[] {
  return LEVELS.filter(l => l.tier === tier);
}

export function getNextLevel(currentId: number): Level | undefined {
  const currentIndex = LEVELS.findIndex(l => l.id === currentId);
  return LEVELS[currentIndex + 1];
}

export function isLevelUnlocked(levelId: number, completedLevels: Record<number, { stars: number }>): boolean {
  if (levelId === 1) return true;
  const prevLevel = LEVELS.find(l => l.id === levelId - 1);
  if (!prevLevel) return false;
  return (completedLevels[prevLevel.id]?.stars ?? 0) > 0;
}

