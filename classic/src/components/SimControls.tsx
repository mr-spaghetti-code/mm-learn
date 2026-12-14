import { memo, useState, useRef, useEffect } from 'react';
import { PriceSource, SimulationPreset } from '../simulation/types';
import { PythConnectionState } from '../hooks/useSimulation';

interface SimControlsProps {
  isRunning: boolean;
  speed: number;
  priceSource: PriceSource;
  pythState: PythConnectionState;
  currentPreset: SimulationPreset | null;
  onToggleRunning: () => void;
  onSpeedChange: (speed: number) => void;
  onReset: () => void;
  onOpenSettings: () => void;
  onPriceSourceChange: (source: PriceSource) => void;
  onPresetSelect: (preset: SimulationPreset) => void;
}

const SPEED_OPTIONS = [0.5, 1, 2, 5];

const PRESETS: { key: SimulationPreset; name: string; description: string }[] = [
  { key: 'calm', name: 'Calm Day', description: 'Low volatility, balanced flow' },
  { key: 'volatile', name: 'Volatile Day', description: 'High volatility, balanced flow' },
  { key: 'trending_up', name: 'Trending Up', description: 'More buyers than sellers' },
  { key: 'trending_down', name: 'Trending Down', description: 'More sellers than buyers' },
  { key: 'chaos', name: 'Chaos Mode', description: 'High vol, fast flow, aggressive orders' },
];

function SimControlsComponent({
  isRunning,
  speed,
  priceSource,
  pythState,
  currentPreset,
  onToggleRunning,
  onSpeedChange,
  onReset,
  onOpenSettings,
  onPriceSourceChange,
  onPresetSelect,
}: SimControlsProps) {
  const [isPresetsOpen, setIsPresetsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const isLivePrice = priceSource === 'pyth';
  
  // Get the display name for the current preset
  const currentPresetName = currentPreset 
    ? PRESETS.find(p => p.key === currentPreset)?.name 
    : null;

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsPresetsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePresetSelect = (preset: SimulationPreset) => {
    onPresetSelect(preset);
    setIsPresetsOpen(false);
  };

  return (
    <div className="flex items-center justify-between bg-terminal-surface rounded-lg border border-terminal-border px-4 py-3">
      <div className="flex items-center gap-3">
        {/* Play/Pause button */}
        <button
          onClick={onToggleRunning}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
            isRunning
              ? 'bg-terminal-yellow/20 text-terminal-yellow hover:bg-terminal-yellow/30'
              : 'bg-terminal-green/20 text-terminal-green hover:bg-terminal-green/30'
          }`}
        >
          {isRunning ? (
            <>
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              Pause
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
              </svg>
              Start
            </>
          )}
        </button>

        {/* Speed selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-terminal-muted">Speed:</span>
          <div className="flex rounded-lg overflow-hidden border border-terminal-border">
            {SPEED_OPTIONS.map((s) => (
              <button
                key={s}
                onClick={() => onSpeedChange(s)}
                className={`px-3 py-1.5 text-xs font-mono transition-colors ${
                  speed === s
                    ? 'bg-terminal-blue text-white'
                    : 'bg-terminal-bg text-gray-400 hover:bg-terminal-border hover:text-white'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        {/* Price Source Toggle */}
        <div className="flex items-center gap-2 border-l border-terminal-border pl-3 ml-1" data-tutorial-target="priceSource">
          <span className="text-xs text-terminal-muted">Price:</span>
          <div className="flex rounded-lg overflow-hidden border border-terminal-border">
            <button
              onClick={() => onPriceSourceChange('simulation')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                priceSource === 'simulation'
                  ? 'bg-terminal-blue text-white'
                  : 'bg-terminal-bg text-gray-400 hover:bg-terminal-border hover:text-white'
              }`}
            >
              Simulated
            </button>
            <button
              onClick={() => onPriceSourceChange('pyth')}
              disabled={pythState.isConnecting}
              className={`px-3 py-1.5 text-xs font-medium transition-colors flex items-center gap-1.5 ${
                priceSource === 'pyth'
                  ? 'bg-gradient-to-r from-[#E6007A] to-[#9747FF] text-white'
                  : 'bg-terminal-bg text-gray-400 hover:bg-terminal-border hover:text-white'
              } ${pythState.isConnecting ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {pythState.isConnecting ? (
                <>
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Connecting...
                </>
              ) : (
                <>
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                  </svg>
                  GOOG Live
                </>
              )}
            </button>
          </div>
          
          {/* Connection Status Indicator */}
          {priceSource === 'pyth' && (
            <div className="flex items-center gap-1.5 ml-1">
              <div 
                className={`w-2 h-2 rounded-full ${
                  pythState.isConnected 
                    ? 'bg-terminal-green animate-pulse' 
                    : pythState.error 
                      ? 'bg-terminal-red' 
                      : 'bg-terminal-yellow'
                }`} 
              />
              <span className="text-xs text-terminal-muted">
                {pythState.isConnected 
                  ? 'Connected' 
                  : pythState.error 
                    ? 'Error' 
                    : 'Connecting'}
              </span>
            </div>
          )}
        </div>

        {/* Reset button */}
        <button
          onClick={onReset}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-terminal-border transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Reset
        </button>
      </div>

      {/* Right side - Settings & Pyth info */}
      <div className="flex items-center gap-3">
        {/* Pyth Price Info */}
        {priceSource === 'pyth' && pythState.lastPrice && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-terminal-bg rounded-lg border border-terminal-border">
            <span className="text-xs text-terminal-muted">GOOG:</span>
            <span className="text-sm font-mono text-white">
              ${pythState.lastPrice.price.toFixed(2)}
            </span>
            <span className="text-xs text-terminal-muted">
              ±${pythState.lastPrice.confidence.toFixed(2)}
            </span>
          </div>
        )}
        
        {/* Presets dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => !isLivePrice && setIsPresetsOpen(!isPresetsOpen)}
            disabled={isLivePrice}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
              isLivePrice
                ? 'text-gray-600 cursor-not-allowed'
                : currentPresetName
                  ? 'text-terminal-blue hover:bg-terminal-border'
                  : 'text-gray-400 hover:text-white hover:bg-terminal-border'
            }`}
            title={isLivePrice ? 'Presets disabled when using live prices' : 'Quick presets'}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
            </svg>
            {currentPresetName || 'Presets'}
            <svg className={`w-3 h-3 transition-transform ${isPresetsOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          {/* Dropdown menu */}
          {isPresetsOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-terminal-surface border border-terminal-border rounded-lg shadow-xl z-50 overflow-hidden">
              <div className="px-3 py-2 border-b border-terminal-border">
                <span className="text-xs font-semibold text-terminal-muted uppercase tracking-wider">Quick Presets</span>
              </div>
              <div className="py-1">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    onClick={() => handlePresetSelect(preset.key)}
                    className={`w-full text-left px-3 py-2 transition-colors ${
                      currentPreset === preset.key
                        ? 'bg-terminal-blue/20 border-l-2 border-terminal-blue'
                        : 'hover:bg-terminal-border/50'
                    }`}
                  >
                    <div className={`text-sm font-medium ${currentPreset === preset.key ? 'text-terminal-blue' : 'text-white'}`}>
                      {preset.name}
                    </div>
                    <div className="text-xs text-terminal-muted">{preset.description}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        
        {/* Settings button */}
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-terminal-border transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          Settings
        </button>
      </div>
    </div>
  );
}

export const SimControls = memo(SimControlsComponent);
