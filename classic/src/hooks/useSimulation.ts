import { useState, useCallback, useEffect, useRef } from 'react';
import {
  SimulationState,
  SimulationConfig,
  SimulationPreset,
  PriceSource,
  PRESET_CONFIGS,
} from '../simulation/types';
import {
  createInitialState,
  tick,
  setRunning,
  setSpeed,
  updateQuote,
  updateConfig,
  applyPreset,
  resetSimulation,
  updateExternalPrice,
  executeHedge,
  calculateHedgeCost,
} from '../simulation/engine';
import {
  PythPriceFeedService,
  getPythPriceFeedService,
  PythPrice,
} from '../services/pythPriceFeed';

export interface PythConnectionState {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  lastPrice: PythPrice | null;
}

const DEFAULT_PRESET: SimulationPreset = 'calm';

export function useSimulation(initialConfig?: Partial<SimulationConfig>) {
  // Start with a preset loaded for engaging initial experience
  const [state, setState] = useState<SimulationState>(() =>
    createInitialState({ ...PRESET_CONFIGS[DEFAULT_PRESET], ...initialConfig })
  );
  
  const [pythState, setPythState] = useState<PythConnectionState>({
    isConnected: false,
    isConnecting: false,
    error: null,
    lastPrice: null,
  });
  
  const [currentPreset, setCurrentPreset] = useState<SimulationPreset | null>(DEFAULT_PRESET);
  
  const intervalRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  const pythServiceRef = useRef<PythPriceFeedService | null>(null);
  const initialPriceSetRef = useRef(false);
  
  // Keep ref in sync with state
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  
  // Handle price updates from Pyth
  const handlePythPrice = useCallback((price: PythPrice) => {
    setPythState(prev => ({
      ...prev,
      lastPrice: price,
    }));
    
    // Update simulation with new price if running in pyth mode
    setState(prevState => {
      if (prevState.config.priceSource === 'pyth') {
        // Set initial price on first update - reset the simulation with the new price
        if (!initialPriceSetRef.current) {
          initialPriceSetRef.current = true;
          const now = Date.now();
          // Reset price history to start fresh with Pyth price
          return {
            ...prevState,
            truePrice: price.price,
            priceHistory: [{ timestamp: now, price: price.price }],
            config: { ...prevState.config, initialPrice: price.price },
            quote: {
              ...prevState.quote,
              bid: price.price - prevState.quote.spread / 2,
              offer: price.price + prevState.quote.spread / 2,
              mid: price.price,
              offset: 0,
            },
          };
        }
        return updateExternalPrice(prevState, price.price, price.timestamp);
      }
      return prevState;
    });
  }, []);
  
  // Connect to Pyth price feed
  const connectToPyth = useCallback(async () => {
    setPythState(prev => ({
      ...prev,
      isConnecting: true,
      error: null,
    }));
    
    try {
      if (!pythServiceRef.current) {
        pythServiceRef.current = getPythPriceFeedService();
      }
      
      const service = pythServiceRef.current;
      
      // First, get the latest price to initialize
      const latestPrice = await service.getLatestPrice();
      if (latestPrice) {
        handlePythPrice(latestPrice);
      }
      
      // Then start streaming
      await service.startStreaming({
        onPrice: handlePythPrice,
        onError: (error) => {
          console.error('Pyth error:', error);
          setPythState(prev => ({
            ...prev,
            error: error.message,
            isConnected: false,
          }));
        },
        onConnected: () => {
          setPythState(prev => ({
            ...prev,
            isConnected: true,
            isConnecting: false,
            error: null,
          }));
        },
        onDisconnected: () => {
          setPythState(prev => ({
            ...prev,
            isConnected: false,
          }));
        },
      });
    } catch (error) {
      console.error('Failed to connect to Pyth:', error);
      setPythState(prev => ({
        ...prev,
        isConnecting: false,
        error: error instanceof Error ? error.message : 'Failed to connect',
      }));
    }
  }, [handlePythPrice]);
  
  // Disconnect from Pyth
  const disconnectFromPyth = useCallback(() => {
    if (pythServiceRef.current) {
      pythServiceRef.current.stopStreaming();
    }
    setPythState({
      isConnected: false,
      isConnecting: false,
      error: null,
      lastPrice: null,
    });
    initialPriceSetRef.current = false;
  }, []);
  
  // Switch price source - RESETS the entire simulation to avoid P&L jumps
  const setPriceSource = useCallback(async (source: PriceSource) => {
    if (source === 'pyth') {
      // Reset the initial price flag so we start fresh with Pyth prices
      initialPriceSetRef.current = false;
      
      // Completely reset simulation state for Pyth mode
      // Keep the current preset's config but change price source
      setState(prevState => {
        const newState = createInitialState({ 
          ...prevState.config, 
          priceSource: 'pyth' 
        });
        // Clear price history - will be populated by first Pyth price
        return {
          ...newState,
          priceHistory: [],
        };
      });
      
      // Reset the current preset since we're starting fresh
      setCurrentPreset(null);
      
      // Now connect to Pyth - first price will populate the cleared history
      await connectToPyth();
    } else {
      // Switch back to simulation mode - completely reset
      disconnectFromPyth();
      
      // Reset to fresh simulation with default preset
      setState(prevState => createInitialState({ 
        ...PRESET_CONFIGS[DEFAULT_PRESET],
        ...prevState.config,
        priceSource: 'simulation',
        initialPrice: 100,
      }));
      
      // Restore default preset
      setCurrentPreset(DEFAULT_PRESET);
    }
  }, [connectToPyth, disconnectFromPyth]);
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pythServiceRef.current) {
        pythServiceRef.current.stopStreaming();
      }
    };
  }, []);
  
  // Simulation loop
  useEffect(() => {
    if (state.isRunning) {
      const interval = state.config.tickInterval / state.speed;
      
      intervalRef.current = window.setInterval(() => {
        setState(prevState => tick(prevState));
      }, interval);
      
      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
      };
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
  }, [state.isRunning, state.speed, state.config.tickInterval]);
  
  const play = useCallback(() => {
    setState(prevState => setRunning(prevState, true));
  }, []);
  
  const pause = useCallback(() => {
    setState(prevState => setRunning(prevState, false));
  }, []);
  
  const toggleRunning = useCallback(() => {
    setState(prevState => setRunning(prevState, !prevState.isRunning));
  }, []);
  
  const changeSpeed = useCallback((speed: number) => {
    setState(prevState => setSpeed(prevState, speed));
  }, []);
  
  const setQuote = useCallback((spread: number, offset: number) => {
    setState(prevState => updateQuote(prevState, spread, offset));
  }, []);
  
  const changeConfig = useCallback((config: Partial<SimulationConfig>) => {
    setState(prevState => updateConfig(prevState, config));
  }, []);
  
  const selectPreset = useCallback((preset: SimulationPreset) => {
    setState(prevState => applyPreset(prevState, preset));
    setCurrentPreset(preset);
  }, []);
  
  const reset = useCallback(() => {
    initialPriceSetRef.current = false;
    setState(resetSimulation(state.config));
  }, [state.config]);
  
  // Reset with a specific config (used for level starts)
  const resetWithConfig = useCallback((config: Partial<SimulationConfig>) => {
    initialPriceSetRef.current = false;
    setState(resetSimulation(config));
  }, []);
  
  // Execute a hedge trade to flatten inventory
  const hedge = useCallback(() => {
    setState(prevState => executeHedge(prevState));
  }, []);
  
  // Calculate current hedge cost (for display)
  const getHedgeCost = useCallback(() => {
    return calculateHedgeCost(state);
  }, [state]);
  
  return {
    state,
    pythState,
    currentPreset,
    play,
    pause,
    toggleRunning,
    changeSpeed,
    setQuote,
    changeConfig,
    selectPreset,
    reset,
    resetWithConfig,
    setPriceSource,
    connectToPyth,
    disconnectFromPyth,
    hedge,
    getHedgeCost,
  };
}
