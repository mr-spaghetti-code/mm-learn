import { memo, useState, useEffect } from 'react';
import { SimulationConfig, SimulationPreset, PRESET_CONFIGS, PriceModel } from '../simulation/types';

interface SettingsPanelProps {
  isOpen: boolean;
  config: SimulationConfig;
  onClose: () => void;
  onConfigChange: (config: Partial<SimulationConfig>) => void;
  onPresetSelect: (preset: SimulationPreset) => void;
}

const PRESETS: { key: SimulationPreset; name: string; description: string }[] = [
  { key: 'calm', name: 'Calm Day', description: 'Low volatility, balanced flow' },
  { key: 'volatile', name: 'Volatile Day', description: 'High volatility, balanced flow' },
  { key: 'trending_up', name: 'Trending Up', description: 'More buyers than sellers' },
  { key: 'trending_down', name: 'Trending Down', description: 'More sellers than buyers' },
  { key: 'chaos', name: 'Chaos Mode', description: 'High vol, fast flow, aggressive orders' },
];

function SettingsPanelComponent({
  isOpen,
  config,
  onClose,
  onConfigChange,
  onPresetSelect,
}: SettingsPanelProps) {
  const [localConfig, setLocalConfig] = useState(config);

  useEffect(() => {
    setLocalConfig(config);
  }, [config]);

  if (!isOpen) return null;

  const handleChange = (key: keyof SimulationConfig, value: number | string) => {
    setLocalConfig(prev => ({ ...prev, [key]: value }));
  };

  const handleApply = () => {
    onConfigChange(localConfig);
    onClose();
  };

  const handlePreset = (preset: SimulationPreset) => {
    const presetConfig = PRESET_CONFIGS[preset];
    setLocalConfig(prev => ({ ...prev, ...presetConfig }));
    onPresetSelect(preset);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Panel */}
      <div className="relative bg-terminal-surface border border-terminal-border rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-terminal-surface border-b border-terminal-border px-6 py-4 flex justify-between items-center">
          <h2 className="text-lg font-semibold text-white">Simulation Settings</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Presets */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-terminal-muted uppercase tracking-wider">
              Quick Presets
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  onClick={() => handlePreset(preset.key)}
                  className="text-left p-3 rounded-lg border border-terminal-border hover:border-terminal-blue hover:bg-terminal-blue/10 transition-colors"
                >
                  <div className="text-sm font-medium text-white">{preset.name}</div>
                  <div className="text-xs text-terminal-muted">{preset.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Price Model Selection */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-terminal-muted uppercase tracking-wider">
              Price Model
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleChange('priceModel', 'gbm' as PriceModel)}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  localConfig.priceModel === 'gbm'
                    ? 'border-terminal-blue bg-terminal-blue/20'
                    : 'border-terminal-border hover:border-terminal-blue hover:bg-terminal-blue/10'
                }`}
              >
                <div className="text-sm font-medium text-white">GBM</div>
                <div className="text-xs text-terminal-muted">Simple random walk</div>
              </button>
              <button
                onClick={() => handleChange('priceModel', 'microstructure' as PriceModel)}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  localConfig.priceModel === 'microstructure'
                    ? 'border-terminal-blue bg-terminal-blue/20'
                    : 'border-terminal-border hover:border-terminal-blue hover:bg-terminal-blue/10'
                }`}
              >
                <div className="text-sm font-medium text-white">Microstructure</div>
                <div className="text-xs text-terminal-muted">Realistic dynamics</div>
              </button>
            </div>
            <p className="text-xs text-terminal-muted">
              {localConfig.priceModel === 'gbm' 
                ? 'Geometric Brownian Motion: Classic model with pure random volatility.' 
                : 'Microstructure: Includes mean reversion, jumps, and market impact.'}
            </p>
          </div>

          {/* Volatility */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm text-gray-400">Volatility (annualized)</label>
              <span className="text-sm font-mono text-terminal-blue">
                {(localConfig.volatility * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min="0.05"
              max="0.50"
              step="0.01"
              value={localConfig.volatility}
              onChange={(e) => handleChange('volatility', parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-terminal-muted">
              <span>5% (calm)</span>
              <span>50% (chaotic)</span>
            </div>
          </div>

          {/* Order Arrival Rate */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm text-gray-400">Order Arrival Rate</label>
              <span className="text-sm font-mono text-terminal-blue">
                {localConfig.orderArrivalRate.toFixed(1)}/sec
              </span>
            </div>
            <input
              type="range"
              min="0.2"
              max="3"
              step="0.1"
              value={localConfig.orderArrivalRate}
              onChange={(e) => handleChange('orderArrivalRate', parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-terminal-muted">
              <span>0.2/sec (slow)</span>
              <span>3/sec (busy)</span>
            </div>
          </div>

          {/* Buy Probability */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm text-gray-400">Buy/Sell Balance</label>
              <span className="text-sm font-mono text-terminal-blue">
                {(localConfig.buyProbability * 100).toFixed(0)}% buys
              </span>
            </div>
            <input
              type="range"
              min="0.3"
              max="0.7"
              step="0.05"
              value={localConfig.buyProbability}
              onChange={(e) => handleChange('buyProbability', parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-terminal-muted">
              <span>30% (sellers dominate)</span>
              <span>70% (buyers dominate)</span>
            </div>
          </div>

          {/* Max Inventory */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm text-gray-400">Max Inventory</label>
              <span className="text-sm font-mono text-terminal-blue">
                ±{localConfig.maxInventory} shares
              </span>
            </div>
            <input
              type="range"
              min="500"
              max="2000"
              step="100"
              value={localConfig.maxInventory}
              onChange={(e) => handleChange('maxInventory', parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-terminal-muted">
              <span>500 (tight)</span>
              <span>2000 (loose)</span>
            </div>
          </div>

          {/* Trade Size */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm text-gray-400">Trade Size</label>
              <span className="text-sm font-mono text-terminal-blue">
                {localConfig.tradeSize} shares
              </span>
            </div>
            <input
              type="range"
              min="50"
              max="500"
              step="50"
              value={localConfig.tradeSize}
              onChange={(e) => handleChange('tradeSize', parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-terminal-muted">
              <span>50</span>
              <span>500</span>
            </div>
          </div>

          {/* Max Aggression */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm text-gray-400">Max Order Aggression</label>
              <span className="text-sm font-mono text-terminal-blue">
                {(localConfig.maxAggression * 100).toFixed(0)}¢
              </span>
            </div>
            <input
              type="range"
              min="0.02"
              max="0.25"
              step="0.01"
              value={localConfig.maxAggression}
              onChange={(e) => handleChange('maxAggression', parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-terminal-muted">
              <span>2¢ (passive)</span>
              <span>25¢ (aggressive)</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-terminal-surface border-t border-terminal-border px-6 py-4 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-terminal-border transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-terminal-blue text-white hover:bg-terminal-blue/80 transition-colors"
          >
            Apply Changes
          </button>
        </div>
      </div>
    </div>
  );
}

export const SettingsPanel = memo(SettingsPanelComponent);

