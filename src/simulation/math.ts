// Mathematical utilities for the simulation

/**
 * Box-Muller transform to generate standard normal random variable
 */
export function randomNormal(): number {
  let u1 = 0, u2 = 0;
  while (u1 === 0) u1 = Math.random();
  while (u2 === 0) u2 = Math.random();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Generate a random sample from exponential distribution
 * Used for Poisson process inter-arrival times
 * @param lambda - Rate parameter (events per time unit)
 */
export function randomExponential(lambda: number): number {
  return -Math.log(1 - Math.random()) / lambda;
}

/**
 * Check if an event occurs in a Poisson process
 * @param lambda - Rate (events per second)
 * @param dt - Time interval in seconds
 * @returns true if event occurs
 */
export function poissonEvent(lambda: number, dt: number): boolean {
  // Probability of at least one event in interval dt
  // P(N >= 1) = 1 - P(N = 0) = 1 - e^(-λ*dt)
  const probability = 1 - Math.exp(-lambda * dt);
  return Math.random() < probability;
}

/**
 * Geometric Brownian Motion price update (legacy - kept for compatibility)
 * @param price - Current price
 * @param volatility - Annualized volatility (e.g., 0.2 for 20%)
 * @param dt - Time step in years
 * @returns New price
 */
export function gbmUpdate(price: number, volatility: number, dt: number): number {
  const z = randomNormal();
  // Using log-normal model: S(t+dt) = S(t) * exp(σ * sqrt(dt) * Z)
  // No drift (μ = 0) for martingale property
  return price * Math.exp(volatility * Math.sqrt(dt) * z);
}

/**
 * Microstructure price model with mean reversion and jumps
 * More realistic for intraday dynamics at short timescales
 * @param price - Current price
 * @param anchorPrice - Price to mean-revert towards (e.g., VWAP or initial price)
 * @param volatility - Base volatility (annualized, e.g., 0.2 = 20%)
 * @param dt - Time step in seconds
 * @param meanReversionStrength - How fast price reverts to anchor (0-1, default 0.1)
 * @param jumpProbability - Probability of a jump per second (default 0.01 = 1% per second)
 * @param jumpSize - Size of jumps as fraction of price (default 0.001 = 0.1% = 10 cents on $100)
 * @returns New price and whether a jump occurred
 */
export function microstructurePriceUpdate(
  price: number,
  anchorPrice: number,
  volatility: number,
  dt: number,
  meanReversionStrength: number = 0.1,
  jumpProbability: number = 0.01,
  jumpSize: number = 0.001
): { price: number; jumped: boolean } {
  // Mean-reverting component (Ornstein-Uhlenbeck style)
  // Gentle mean reversion to prevent price from drifting too far
  const meanReversion = -meanReversionStrength * (price - anchorPrice) * dt;
  
  // Random walk component scaled for realistic intraday moves
  // Convert annualized vol to per-tick vol
  // With 252 trading days, 6.5 hours/day, 36000 ticks/hour (at 100ms)
  const ticksPerYear = 252 * 6.5 * 36000;
  const volPerTick = volatility / Math.sqrt(ticksPerYear);
  
  // Scale by sqrt(dt * 10) since dt is in seconds and we assume 10 ticks/sec baseline
  const dtNormalized = dt * 10; // Normalize to "number of 100ms ticks"
  const diffusion = volPerTick * Math.sqrt(dtNormalized) * randomNormal() * price;
  
  // Occasional jumps (news, large orders, etc.)
  // Reduced frequency and size for smoother price action
  let jump = 0;
  let jumped = false;
  if (poissonEvent(jumpProbability, dt)) {
    // Jumps are smaller - typically 5-15 cents on a $100 stock
    jump = randomNormal() * price * jumpSize;
    jumped = true;
  }
  
  const newPrice = price + meanReversion + diffusion + jump;
  return { price: Math.max(newPrice, 0.01), jumped }; // Price floor
}

/**
 * Calculate momentum signal from price history
 * Used by informed traders to estimate direction
 * @param prices - Array of recent prices (oldest to newest)
 * @param lookback - Number of periods to look back
 * @returns Momentum signal (-1 to 1 scale, positive = uptrend)
 */
export function calculateMomentum(prices: number[], lookback: number = 5): number {
  if (prices.length < 2) return 0;
  
  const recentPrices = prices.slice(-lookback);
  if (recentPrices.length < 2) return 0;
  
  const first = recentPrices[0]!;
  const last = recentPrices[recentPrices.length - 1]!;
  
  // Calculate return
  const returnPct = (last - first) / first;
  
  // Normalize to roughly -1 to 1 range (assuming typical moves are < 1%)
  return clamp(returnPct * 100, -1, 1);
}

/**
 * Calculate Hawkes-like dynamic order arrival rate
 * Orders cluster - one order increases probability of more orders
 * @param baseRate - Base arrival rate (orders per second)
 * @param recentTradeTimestamps - Timestamps of recent trades
 * @param now - Current timestamp
 * @param excitationFactor - How much each trade increases rate (0-1)
 * @param halfLife - Half-life of excitation in milliseconds
 * @param recentVolatility - Recent price volatility (optional multiplier)
 * @returns Dynamic arrival rate
 */
export function hawkesArrivalRate(
  baseRate: number,
  recentTradeTimestamps: number[],
  now: number,
  excitationFactor: number = 0.5,
  halfLife: number = 2000,
  recentVolatility: number = 0
): number {
  let dynamicRate = baseRate;
  
  // Add excitation from recent trades
  const decay = Math.log(2) / halfLife;
  for (const timestamp of recentTradeTimestamps) {
    const timeSince = now - timestamp;
    if (timeSince > 0 && timeSince < halfLife * 5) { // Only look at relevant history
      dynamicRate += baseRate * excitationFactor * Math.exp(-decay * timeSince);
    }
  }
  
  // Scale with recent volatility (more vol = more trading)
  if (recentVolatility > 0) {
    dynamicRate *= (1 + recentVolatility * 2);
  }
  
  return dynamicRate;
}

/**
 * Calculate market impact of a trade
 * Larger trades move the price more against the trader
 * For liquid assets, impact should be minimal (sub-cent for normal trades)
 * @param tradeSize - Size of the trade
 * @param averageSize - Average trade size (for normalization)
 * @param impactCoefficient - How sensitive price is to flow (bps per normalized unit, typical 0.5-2)
 * @param direction - 'BUY' or 'SELL' from MM perspective
 * @returns Price impact as a multiplier (e.g., 1.00005 for 0.5bps adverse move)
 */
export function calculateMarketImpact(
  tradeSize: number,
  averageSize: number,
  impactCoefficient: number,
  direction: 'BUY' | 'SELL'
): number {
  // Square-root impact model (common in literature)
  // Tuned so that informed trades cause meaningful adverse price moves
  const normalizedSize = tradeSize / averageSize;
  
  // Cap the normalized size to prevent extreme impact from large trades
  const cappedSize = Math.min(normalizedSize, 3);
  
  // Impact coefficient represents cents of impact per average-sized trade on a $100 stock
  // Default coefficient of 5 = 5 cents impact per trade
  // With 2.5x informed multiplier = 12.5 cents (significant compared to spread)
  const impactCents = impactCoefficient * Math.sqrt(cappedSize);
  
  // Direction is the COUNTERPARTY's direction (opposite of MM)
  // If counterparty buys, price goes UP; if counterparty sells, price goes DOWN
  const sign = direction === 'BUY' ? 1 : -1;
  // Convert cents to percentage of $100 stock price
  return 1 + (sign * impactCents / 10000);
}

/**
 * Calculate recent volatility from price history
 * @param prices - Array of recent prices
 * @param lookback - Number of periods to use
 * @returns Realized volatility (annualized), capped at reasonable levels
 */
export function calculateRecentVolatility(prices: number[], lookback: number = 20): number {
  if (prices.length < 3) return 0;
  
  const recentPrices = prices.slice(-lookback);
  if (recentPrices.length < 3) return 0;
  
  // Calculate log returns
  const returns: number[] = [];
  for (let i = 1; i < recentPrices.length; i++) {
    const prev = recentPrices[i - 1]!;
    const curr = recentPrices[i]!;
    if (prev > 0 && curr > 0) {
      const logReturn = Math.log(curr / prev);
      // Skip extreme outliers (> 10% move per tick is likely data error)
      if (Math.abs(logReturn) < 0.1) {
        returns.push(logReturn);
      }
    }
  }
  
  if (returns.length < 2) return 0;
  
  // Calculate standard deviation of returns
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / returns.length;
  const stdDev = Math.sqrt(variance);
  
  // Annualize (assuming 100ms ticks, ~10 ticks/second, ~23400 seconds/day, 252 days)
  const ticksPerYear = 10 * 23400 * 252;
  const annualizedVol = stdDev * Math.sqrt(ticksPerYear);
  
  // Cap at 200% annualized volatility - anything higher is likely a calculation artifact
  return Math.min(annualizedVol, 2.0);
}

/**
 * Convert milliseconds to years for GBM calculation
 * Assuming 252 trading days, 6.5 hours per day
 */
export function msToYears(ms: number): number {
  const msPerYear = 252 * 6.5 * 60 * 60 * 1000;
  return ms / msPerYear;
}

/**
 * Generate random aggression for incoming order
 * Uniform distribution between 0 and maxAggression
 */
export function randomAggression(maxAggression: number): number {
  return Math.random() * maxAggression;
}

/**
 * Generate random trade size using log-normal distribution
 * This creates realistic order size distribution with occasional large orders
 */
export function randomTradeSize(minSize: number, maxSize: number): number {
  // Use a truncated log-normal distribution
  const mean = (minSize + maxSize) / 2;
  const sigma = 0.5; // Controls the spread of sizes
  
  // Generate log-normal value
  const logNormal = Math.exp(randomNormal() * sigma);
  const scaled = mean * logNormal;
  
  // Clamp to range and round to nearest 10
  const clamped = clamp(scaled, minSize, maxSize);
  return Math.round(clamped / 10) * 10;
}

/**
 * Round to specified decimal places
 */
export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Format price for display
 */
export function formatPrice(price: number): string {
  return price.toFixed(2);
}

/**
 * Format P&L for display with sign
 */
export function formatPnL(pnl: number): string {
  const sign = pnl >= 0 ? '+' : '';
  return `${sign}$${pnl.toFixed(2)}`;
}

/**
 * Format large numbers with K/M suffix
 */
export function formatNumber(num: number): string {
  if (Math.abs(num) >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  }
  if (Math.abs(num) >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toFixed(0);
}

/**
 * Clamp a value between min and max
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Generate unique ID for trades
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

