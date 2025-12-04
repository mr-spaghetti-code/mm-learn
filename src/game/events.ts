// Dynamic events system for the market making game

import { LevelEvent, LevelConfig } from './types';
import { SimulationConfig } from '../simulation/types';

export interface ActiveEvent {
  event: LevelEvent;
  startTime: number;
  endTime: number;
  originalConfig: Partial<SimulationConfig>;
}

export function checkEventTriggers(
  events: LevelEvent[],
  elapsedTime: number,
  activeEvents: ActiveEvent[],
  currentConfig: SimulationConfig
): {
  newActiveEvents: ActiveEvent[];
  configChanges: Partial<SimulationConfig> | null;
  warnings: LevelEvent[];
} {
  const newActiveEvents: ActiveEvent[] = [];
  const warnings: LevelEvent[] = [];
  let configChanges: Partial<SimulationConfig> | null = null;

  for (const event of events) {
    // Check if event should trigger
    if (elapsedTime >= event.triggerTime && elapsedTime < event.triggerTime + 0.2) {
      // Event is triggering now
      const isAlreadyActive = activeEvents.some(ae => ae.event === event);
      if (!isAlreadyActive) {
        // Store original config values we're about to change
        const originalConfig: Partial<SimulationConfig> = {};
        for (const key of Object.keys(event.config) as (keyof LevelConfig)[]) {
          if (key in currentConfig) {
            originalConfig[key as keyof SimulationConfig] = currentConfig[key as keyof SimulationConfig] as never;
          }
        }

        newActiveEvents.push({
          event,
          startTime: elapsedTime,
          endTime: elapsedTime + event.duration,
          originalConfig,
        });

        // Apply config changes
        configChanges = { ...(configChanges ?? {}), ...convertLevelConfig(event.config) };
      }
    }

    // Check for warnings (5 seconds before event)
    const warningTime = event.triggerTime - 5;
    if (elapsedTime >= warningTime && elapsedTime < warningTime + 0.2) {
      const isAlreadyActive = activeEvents.some(ae => ae.event === event);
      if (!isAlreadyActive) {
        warnings.push(event);
      }
    }
  }

  return { newActiveEvents, configChanges, warnings };
}

export function checkEventExpiry(
  activeEvents: ActiveEvent[],
  elapsedTime: number
): {
  expiredEvents: ActiveEvent[];
  remainingEvents: ActiveEvent[];
  configResets: Partial<SimulationConfig> | null;
} {
  const expiredEvents: ActiveEvent[] = [];
  const remainingEvents: ActiveEvent[] = [];
  let configResets: Partial<SimulationConfig> | null = null;

  for (const activeEvent of activeEvents) {
    if (elapsedTime >= activeEvent.endTime) {
      expiredEvents.push(activeEvent);
      // Restore original config
      configResets = { ...(configResets ?? {}), ...activeEvent.originalConfig };
    } else {
      remainingEvents.push(activeEvent);
    }
  }

  return { expiredEvents, remainingEvents, configResets };
}

export function convertLevelConfig(levelConfig: Partial<LevelConfig>): Partial<SimulationConfig> {
  const simConfig: Partial<SimulationConfig> = {};
  
  // Core simulation overrides
  if (levelConfig.volatility !== undefined) simConfig.volatility = levelConfig.volatility;
  if (levelConfig.orderArrivalRate !== undefined) simConfig.orderArrivalRate = levelConfig.orderArrivalRate;
  if (levelConfig.buyProbability !== undefined) simConfig.buyProbability = levelConfig.buyProbability;
  if (levelConfig.maxInventory !== undefined) simConfig.maxInventory = levelConfig.maxInventory;
  if (levelConfig.tradeSize !== undefined) simConfig.tradeSize = levelConfig.tradeSize;
  if (levelConfig.minTradeSize !== undefined) simConfig.minTradeSize = levelConfig.minTradeSize;
  if (levelConfig.maxTradeSize !== undefined) simConfig.maxTradeSize = levelConfig.maxTradeSize;
  if (levelConfig.maxAggression !== undefined) simConfig.maxAggression = levelConfig.maxAggression;
  if (levelConfig.informedTraderProbability !== undefined) simConfig.informedTraderProbability = levelConfig.informedTraderProbability;
  if (levelConfig.startingInventory !== undefined) simConfig.startingInventory = levelConfig.startingInventory;
  
  // Price model settings
  if (levelConfig.priceModel !== undefined) simConfig.priceModel = levelConfig.priceModel;
  if (levelConfig.meanReversionStrength !== undefined) simConfig.meanReversionStrength = levelConfig.meanReversionStrength;
  if (levelConfig.jumpProbability !== undefined) simConfig.jumpProbability = levelConfig.jumpProbability;
  if (levelConfig.jumpSize !== undefined) simConfig.jumpSize = levelConfig.jumpSize;
  if (levelConfig.priceDrift !== undefined) simConfig.priceDrift = levelConfig.priceDrift;
  
  // Order flow dynamics
  if (levelConfig.useHawkesProcess !== undefined) simConfig.useHawkesProcess = levelConfig.useHawkesProcess;
  if (levelConfig.hawkesExcitation !== undefined) simConfig.hawkesExcitation = levelConfig.hawkesExcitation;
  
  // Market impact
  if (levelConfig.enableMarketImpact !== undefined) simConfig.enableMarketImpact = levelConfig.enableMarketImpact;
  if (levelConfig.marketImpactCoefficient !== undefined) simConfig.marketImpactCoefficient = levelConfig.marketImpactCoefficient;
  
  // Partial fills
  if (levelConfig.enablePartialFills !== undefined) simConfig.enablePartialFills = levelConfig.enablePartialFills;
  
  // Capital constraints
  if (levelConfig.enableMarginConstraints !== undefined) simConfig.enableMarginConstraints = levelConfig.enableMarginConstraints;
  if (levelConfig.totalCapital !== undefined) simConfig.totalCapital = levelConfig.totalCapital;
  if (levelConfig.marginRate !== undefined) simConfig.marginRate = levelConfig.marginRate;
  
  // Advanced features
  if (levelConfig.showTruePrice !== undefined) simConfig.showTruePrice = levelConfig.showTruePrice;
  if (levelConfig.enableCompetitors !== undefined) simConfig.enableCompetitors = levelConfig.enableCompetitors;
  if (levelConfig.competitorCount !== undefined) simConfig.competitorCount = levelConfig.competitorCount;
  if (levelConfig.enableHedging !== undefined) simConfig.enableHedging = levelConfig.enableHedging;
  
  return simConfig;
}

export function getEventIcon(type: LevelEvent['type']): string {
  switch (type) {
    case 'flow_shock':
    case 'flow_flip':
      return '🌊';
    case 'volatility_spike':
      return '⚡';
    case 'flash_move':
      return '💥';
    case 'dry_spell':
      return '🏜️';
    case 'frenzy':
      return '🔥';
    default:
      return '⚠️';
  }
}

export function getEventColor(type: LevelEvent['type']): string {
  switch (type) {
    case 'flow_shock':
    case 'flow_flip':
      return '#00d4ff';
    case 'volatility_spike':
      return '#ffd700';
    case 'flash_move':
      return '#ff3366';
    case 'dry_spell':
      return '#6b7280';
    case 'frenzy':
      return '#ff6b35';
    default:
      return '#ffffff';
  }
}

