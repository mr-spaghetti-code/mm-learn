// Skew Advisor - provides context-aware suggestions for quote adjustments

import { SimulationState } from './types';

export interface SkewAdvice {
  type: 'info' | 'warning' | 'danger';
  message: string;
  suggestedOffset?: number;
  suggestedSpread?: number;
  reason: string;
}

/**
 * Generate context-aware skew advice based on current market state
 */
export function getSkewAdvice(state: SimulationState): SkewAdvice | null {
  const {
    inventory,
    config,
    toxicFlowIndicator,
    recentVolatility,
    marginUtilization,
    quote,
  } = state;

  const maxInv = config.maxInventory;
  const inventoryRatio = Math.abs(inventory) / maxInv;

  // Priority 1: Margin pressure - most urgent
  if (marginUtilization > 0.9) {
    return {
      type: 'danger',
      message: 'MARGIN CRITICAL - Flatten immediately',
      suggestedOffset: inventory > 0 ? -0.15 : 0.15,
      suggestedSpread: quote.spread,
      reason: 'Margin utilization above 90%. Risk of margin call.',
    };
  }

  // Priority 2: Extreme inventory
  if (inventoryRatio > 0.8) {
    const isLong = inventory > 0;
    return {
      type: 'danger',
      message: isLong 
        ? 'Heavy LONG - Skew to attract sellers' 
        : 'Heavy SHORT - Skew to attract buyers',
      suggestedOffset: isLong ? -0.10 : 0.10,
      suggestedSpread: quote.spread * 1.1, // Widen slightly
      reason: `Inventory at ${(inventoryRatio * 100).toFixed(0)}% of limit.`,
    };
  }

  // Priority 3: Toxic flow detected
  if (Math.abs(toxicFlowIndicator) > 0.5) {
    const flowDirection = toxicFlowIndicator > 0 ? 'buying' : 'selling';
    const isGettingPicked = (toxicFlowIndicator > 0 && inventory < 0) || 
                            (toxicFlowIndicator < 0 && inventory > 0);
    
    if (isGettingPicked) {
      return {
        type: 'warning',
        message: 'Toxic flow detected - Widen spread',
        suggestedSpread: Math.min(quote.spread * 1.3, config.maxAggression * 2),
        reason: `Informed traders are ${flowDirection}. You're being picked off.`,
      };
    }
  }

  // Priority 4: High volatility
  // Only trigger if config.volatility is set to a reasonable value (> 0)
  if (config.volatility > 0 && recentVolatility > config.volatility * 1.5) {
    // Cap the ratio to prevent insane suggestions
    const rawVolRatio = recentVolatility / config.volatility;
    const volRatio = Math.min(rawVolRatio, 3); // Cap at 3x (200% above normal)
    
    // Cap suggested spread at 2x current spread or maxAggression, whichever is lower
    const spreadMultiplier = 1 + (volRatio - 1) * 0.3; // Max: 1 + (3-1)*0.3 = 1.6
    const maxSuggestedSpread = Math.min(quote.spread * 2, config.maxAggression * 2);
    const suggestedSpread = Math.min(quote.spread * spreadMultiplier, maxSuggestedSpread);
    
    return {
      type: 'warning',
      message: 'High volatility - Consider widening',
      suggestedSpread,
      reason: `Volatility ${Math.min((rawVolRatio * 100 - 100), 200).toFixed(0)}% above normal.`,
    };
  }

  // Priority 5: Moderate inventory
  if (inventoryRatio > 0.5) {
    const isLong = inventory > 0;
    return {
      type: 'info',
      message: isLong 
        ? 'Building long - Consider negative offset' 
        : 'Building short - Consider positive offset',
      suggestedOffset: isLong ? -0.05 : 0.05,
      reason: `Inventory at ${(inventoryRatio * 100).toFixed(0)}% of limit.`,
    };
  }

  // Priority 6: Low margin utilization with flat book - opportunity
  if (marginUtilization < 0.3 && inventoryRatio < 0.2) {
    // Check if spread could be tighter
    if (quote.spread > config.maxAggression * 0.6) {
      return {
        type: 'info',
        message: 'Room to tighten spread',
        suggestedSpread: quote.spread * 0.9,
        reason: 'Low risk state - capture more flow.',
      };
    }
  }

  // No specific advice
  return null;
}

/**
 * Get a quick status summary for display
 */
export function getSkewStatus(state: SimulationState): {
  status: 'optimal' | 'attention' | 'danger';
  label: string;
} {
  const advice = getSkewAdvice(state);
  
  if (!advice) {
    return { status: 'optimal', label: 'Quotes OK' };
  }
  
  if (advice.type === 'danger') {
    return { status: 'danger', label: 'Action Needed' };
  }
  
  if (advice.type === 'warning') {
    return { status: 'attention', label: 'Monitor' };
  }
  
  return { status: 'optimal', label: 'Quotes OK' };
}

