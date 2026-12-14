import { useState, useEffect, memo, useCallback } from 'react';

interface OnboardingModalProps {
  onClose: () => void;
  onPlayCampaign: () => void;
  onStartSandbox: () => void;
}

type TourPosition = 'top' | 'bottom' | 'left' | 'right';

interface TourStep {
  target: string;
  title: string;
  description: string;
  position: TourPosition;
}

// UI Tour target definitions
const UI_TOUR_STEPS: TourStep[] = [
  {
    target: 'priceSource',
    title: 'Price Source Toggle',
    description: 'Switch between simulated prices or real-time Google (GOOG) stock prices powered by Pyth Network. Live prices add real market dynamics to your practice!',
    position: 'bottom' as const,
  },
  {
    target: 'chart',
    title: 'Price Chart',
    description: 'Live price movements with your bid (green) and offer (red) quotes overlaid. Watch for fills when the price crosses your levels.',
    position: 'bottom' as const,
  },
  {
    target: 'spread',
    title: 'Spread Control',
    description: 'Set the gap between your buy and sell prices. Wider spreads are safer but get fewer fills. Tighter spreads are riskier but capture more trades.',
    position: 'left' as const,
  },
  {
    target: 'offset',
    title: 'Offset (Skew)',
    description: 'Shift your quotes to attract one side. When long, use negative offset to encourage sells. When short, use positive offset to encourage buys.',
    position: 'left' as const,
  },
  {
    target: 'pnl',
    title: 'P&L Display',
    description: 'Track your spread P&L (yellow) vs inventory P&L (purple). Good traders keep spread P&L rising steadily while inventory P&L stays flat.',
    position: 'top' as const,
  },
  {
    target: 'inventory',
    title: 'Inventory Monitor',
    description: 'Your current position. Positive = long (you own shares), negative = short. Keep it balanced to minimize directional risk.',
    position: 'top' as const,
  },
];

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

// Step indicator component
function StepIndicator({ currentStep, totalSteps }: { currentStep: number; totalSteps: number }) {
  return (
    <div className="flex justify-center gap-2 mb-6">
      {Array.from({ length: totalSteps }).map((_, i) => (
        <div
          key={i}
          className={`h-1.5 rounded-full transition-all duration-300 ${
            i === currentStep
              ? 'w-8 bg-terminal-blue'
              : i < currentStep
              ? 'w-4 bg-terminal-green'
              : 'w-4 bg-gray-700'
          }`}
        />
      ))}
    </div>
  );
}

// Step 1: Welcome
function WelcomeStep() {
  return (
    <div className="text-center">
      {/* Logo/Icon */}
      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-terminal-blue to-terminal-green mx-auto mb-6 flex items-center justify-center shadow-lg shadow-terminal-blue/20">
        <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      </div>

      <h2 className="text-2xl font-bold text-white mb-3">
        Welcome to the Market Making Simulator
      </h2>
      
      <p className="text-terminal-muted text-sm leading-relaxed max-w-md mx-auto mb-6">
        Learn how professional market makers profit from bid-ask spreads while managing 
        inventory risk — all in a risk-free simulated environment.
      </p>

      {/* Key features */}
      <div className="grid grid-cols-3 gap-4 text-center mt-8">
        <div>
          <div className="w-12 h-12 rounded-full bg-terminal-green/10 border border-terminal-green/30 mx-auto mb-2 flex items-center justify-center">
            <span className="text-xl">📊</span>
          </div>
          <p className="text-xs text-gray-400">Simulated or live prices</p>
        </div>
        <div>
          <div className="w-12 h-12 rounded-full bg-terminal-blue/10 border border-terminal-blue/30 mx-auto mb-2 flex items-center justify-center">
            <span className="text-xl">🎮</span>
          </div>
          <p className="text-xs text-gray-400">Campaign mode with levels</p>
        </div>
        <div>
          <div className="w-12 h-12 rounded-full bg-terminal-yellow/10 border border-terminal-yellow/30 mx-auto mb-2 flex items-center justify-center">
            <span className="text-xl">💡</span>
          </div>
          <p className="text-xs text-gray-400">Learn pro strategies</p>
        </div>
      </div>

      {/* Pyth Network badge */}
      <div className="mt-6 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#E6007A]/10 to-[#9747FF]/10 border border-[#9747FF]/30">
        <svg className="w-4 h-4 text-[#E6007A]" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
        </svg>
        <span className="text-xs font-medium bg-gradient-to-r from-[#E6007A] to-[#9747FF] bg-clip-text text-transparent">
          Real-time GOOG prices powered by Pyth Network
        </span>
      </div>
    </div>
  );
}

// Step 2: What is Market Making
function ConceptsStep() {
  return (
    <div>
      <h2 className="text-xl font-bold text-white mb-2 text-center">What is Market Making?</h2>
      <p className="text-terminal-muted text-sm text-center mb-6">
        You'll continuously quote prices where you'll buy and sell, profiting from the spread.
      </p>

      <div className="space-y-4">
        {/* Spread */}
        <div className="flex items-start gap-4 p-3 bg-terminal-bg/50 rounded-lg border border-terminal-border/50">
          <div className="w-10 h-10 rounded-lg bg-terminal-green/20 flex items-center justify-center flex-shrink-0">
            <span className="text-terminal-green text-lg">↔</span>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white mb-1">Spread</h4>
            <p className="text-xs text-terminal-muted leading-relaxed">
              The gap between your buy price (bid) and sell price (offer). Wider spreads are safer 
              but get fewer fills. This is your potential profit per round-trip trade.
            </p>
          </div>
        </div>

        {/* Inventory */}
        <div className="flex items-start gap-4 p-3 bg-terminal-bg/50 rounded-lg border border-terminal-border/50">
          <div className="w-10 h-10 rounded-lg bg-terminal-yellow/20 flex items-center justify-center flex-shrink-0">
            <span className="text-terminal-yellow text-lg">📦</span>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white mb-1">Inventory Risk</h4>
            <p className="text-xs text-terminal-muted leading-relaxed">
              When inventory builds up, you're exposed to price risk. If you're long 500 shares 
              and the price drops, you lose money — potentially wiping out your spread profits.
            </p>
          </div>
        </div>

        {/* Offset/Skew */}
        <div className="flex items-start gap-4 p-3 bg-terminal-bg/50 rounded-lg border border-terminal-border/50">
          <div className="w-10 h-10 rounded-lg bg-terminal-blue/20 flex items-center justify-center flex-shrink-0">
            <span className="text-terminal-blue text-lg">⚖</span>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white mb-1">Offset (Skew)</h4>
            <p className="text-xs text-terminal-muted leading-relaxed">
              Shift your quotes to attract the opposite side. When long, skew down to encourage 
              sells. This is how real market makers manage their inventory.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Step 3: Interactive UI Tour
function UITourStep({
  tourIndex,
  onTourNext,
  onTourBack,
}: {
  tourIndex: number;
  onTourNext: () => void;
  onTourBack: () => void;
}) {
  const [highlightRect, setHighlightRect] = useState<HighlightRect | null>(null);
  const [cardPosition, setCardPosition] = useState<{ top?: number; left?: number; bottom?: number; right?: number }>({});
  
  const currentTourStep = UI_TOUR_STEPS[tourIndex]!;
  const isFirstTourStep = tourIndex === 0;
  const isLastTourStep = tourIndex === UI_TOUR_STEPS.length - 1;

  // Guard against invalid tour index
  if (!UI_TOUR_STEPS[tourIndex]) {
    return null;
  }

  // Find and measure the target element
  useEffect(() => {
    const findTargetElement = () => {
      const targetElement = document.querySelector(`[data-tutorial-target="${currentTourStep.target}"]`);
      
      if (targetElement) {
        const rect = targetElement.getBoundingClientRect();
        const padding = 8;
        
        setHighlightRect({
          top: rect.top - padding,
          left: rect.left - padding,
          width: rect.width + padding * 2,
          height: rect.height + padding * 2,
        });

        // Position the card relative to the element
        const cardWidth = 320;
        const cardHeight = 160;
        const gap = 20;

        switch (currentTourStep.position) {
          case 'bottom':
            setCardPosition({
              top: rect.bottom + gap,
              left: Math.max(16, Math.min(rect.left + rect.width / 2 - cardWidth / 2, window.innerWidth - cardWidth - 16)),
            });
            break;
          case 'top':
            setCardPosition({
              top: rect.top - cardHeight - gap,
              left: Math.max(16, Math.min(rect.left, window.innerWidth - cardWidth - 16)),
            });
            break;
          case 'left':
            setCardPosition({
              top: Math.max(16, rect.top),
              left: Math.max(16, rect.left - cardWidth - gap),
            });
            break;
          case 'right':
            setCardPosition({
              top: rect.top,
              left: rect.right + gap,
            });
            break;
        }
      } else {
        setHighlightRect(null);
        setCardPosition({
          top: window.innerHeight / 2 - 80,
          left: window.innerWidth / 2 - 160,
        });
      }
    };

    const timer = setTimeout(findTargetElement, 50);
    window.addEventListener('resize', findTargetElement);
    
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', findTargetElement);
    };
  }, [currentTourStep.target, currentTourStep.position]);

  return (
    <>
      {/* Semi-transparent overlay with cutout */}
      <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 40 }}>
        {/* Highlight cutout */}
        {highlightRect && (
          <div
            className="absolute border-2 border-terminal-blue rounded-lg transition-all duration-300 ease-out"
            style={{
              top: highlightRect.top,
              left: highlightRect.left,
              width: highlightRect.width,
              height: highlightRect.height,
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.75), 0 0 40px rgba(0, 212, 255, 0.4), inset 0 0 30px rgba(0, 212, 255, 0.1)',
              animation: 'pulseGlow 2s ease-in-out infinite',
            }}
          />
        )}
      </div>

      {/* Tour card - positioned near the element */}
      <div
        className="fixed w-80 bg-terminal-surface border border-terminal-blue/50 rounded-xl shadow-2xl shadow-terminal-blue/20 overflow-hidden transition-all duration-300 ease-out pointer-events-auto"
        style={{
          top: cardPosition.top,
          left: cardPosition.left,
          zIndex: 51,
        }}
      >
        {/* Tour progress */}
        <div className="flex items-center justify-between px-4 pt-3 pb-1">
          <span className="text-xs text-terminal-muted">
            UI Tour {tourIndex + 1} of {UI_TOUR_STEPS.length}
          </span>
          <div className="flex gap-1">
            {UI_TOUR_STEPS.map((_, i) => (
              <div
                key={i}
                className={`w-1.5 h-1.5 rounded-full transition-colors ${
                  i === tourIndex ? 'bg-terminal-blue' : 
                  i < tourIndex ? 'bg-terminal-green' : 'bg-gray-700'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="p-4 pt-2">
          <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-terminal-blue animate-pulse" />
            {currentTourStep.title}
          </h3>
          <p className="text-sm text-gray-300 leading-relaxed mb-4">
            {currentTourStep.description}
          </p>

          <div className="flex justify-between items-center">
            <button
              onClick={onTourBack}
              disabled={isFirstTourStep}
              className={`text-xs transition-colors flex items-center gap-1 ${
                isFirstTourStep 
                  ? 'text-gray-700 cursor-not-allowed' 
                  : 'text-terminal-muted hover:text-white'
              }`}
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Previous
            </button>
            <button
              onClick={onTourNext}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-terminal-blue text-white hover:bg-terminal-blue/80 transition-colors flex items-center gap-1"
            >
              {isLastTourStep ? 'Continue' : 'Next'}
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        {/* Pointer arrow */}
        {highlightRect && (
          <div
            className={`absolute w-3 h-3 bg-terminal-surface border-terminal-blue/50 rotate-45 ${
              currentTourStep.position === 'bottom' ? 'top-[-6px] left-1/2 -translate-x-1/2 border-t border-l' :
              currentTourStep.position === 'top' ? 'bottom-[-6px] left-8 border-b border-r' :
              currentTourStep.position === 'left' ? 'right-[-6px] top-8 border-r border-t' :
              'left-[-6px] top-8 border-l border-b'
            }`}
          />
        )}
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes pulseGlow {
          0%, 100% { box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.75), 0 0 30px rgba(0, 212, 255, 0.3), inset 0 0 20px rgba(0, 212, 255, 0.1); }
          50% { box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.75), 0 0 50px rgba(0, 212, 255, 0.5), inset 0 0 30px rgba(0, 212, 255, 0.2); }
        }
      `}</style>
    </>
  );
}

// Step 4: Get Started
function GetStartedStep({
  onPlayCampaign,
  onStartSandbox,
}: {
  onPlayCampaign: () => void;
  onStartSandbox: () => void;
}) {
  return (
    <div className="text-center">
      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-terminal-green to-terminal-blue mx-auto mb-6 flex items-center justify-center">
        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
        </svg>
      </div>

      <h2 className="text-xl font-bold text-white mb-2">Ready to Start Trading?</h2>
      <p className="text-terminal-muted text-sm mb-8 max-w-sm mx-auto">
        Choose how you'd like to begin your market making journey.
      </p>

      <div className="space-y-3 max-w-xs mx-auto">
        <button
          onClick={onPlayCampaign}
          className="w-full px-6 py-4 rounded-xl text-sm font-semibold bg-gradient-to-r from-terminal-blue to-terminal-green text-white hover:opacity-90 transition-all shadow-lg shadow-terminal-blue/20 hover:shadow-terminal-blue/30"
        >
          <div className="flex items-center justify-center gap-3">
            <span className="text-lg">🎮</span>
            <div className="text-left">
              <div>Play Campaign</div>
              <div className="text-xs font-normal opacity-80">Learn with guided levels</div>
            </div>
          </div>
        </button>

        <button
          onClick={onStartSandbox}
          className="w-full px-6 py-4 rounded-xl text-sm font-medium bg-terminal-surface border border-terminal-border text-gray-300 hover:bg-terminal-border/50 transition-all"
        >
          <div className="flex items-center justify-center gap-3">
            <span className="text-lg">🧪</span>
            <div className="text-left">
              <div>Free Practice</div>
              <div className="text-xs font-normal text-terminal-muted">Sandbox mode - no objectives</div>
            </div>
          </div>
        </button>
      </div>

      <p className="text-xs text-terminal-muted mt-6">
        You can always switch between modes from the main menu.
      </p>
    </div>
  );
}

function OnboardingModalComponent({ onClose, onPlayCampaign, onStartSandbox }: OnboardingModalProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [tourIndex, setTourIndex] = useState(0);
  const totalSteps = 4; // Welcome, Concepts, UI Tour, Get Started

  const handleNext = useCallback(() => {
    if (currentStep < totalSteps - 1) {
      setCurrentStep(currentStep + 1);
      if (currentStep + 1 === 2) {
        // Reset tour index when entering UI Tour step
        setTourIndex(0);
      }
    }
  }, [currentStep, totalSteps]);

  const handleBack = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  }, [currentStep]);

  const handleSkip = useCallback(() => {
    onClose();
  }, [onClose]);

  const handleTourNext = useCallback(() => {
    if (tourIndex < UI_TOUR_STEPS.length - 1) {
      setTourIndex(tourIndex + 1);
    } else {
      // Move to Get Started step
      setCurrentStep(3);
    }
  }, [tourIndex]);

  const handleTourBack = useCallback(() => {
    if (tourIndex > 0) {
      setTourIndex(tourIndex - 1);
    }
  }, [tourIndex]);

  // UI Tour step renders differently (fullscreen with highlights)
  if (currentStep === 2) {
    return (
      <div className="fixed inset-0 z-50">
        <UITourStep
          tourIndex={tourIndex}
          onTourNext={handleTourNext}
          onTourBack={handleTourBack}
        />
        
        {/* Skip button for tour */}
        <button
          onClick={() => setCurrentStep(3)}
          className="fixed bottom-6 right-6 px-4 py-2 text-xs text-gray-500 hover:text-gray-300 transition-colors bg-terminal-surface/80 backdrop-blur rounded-lg border border-terminal-border/50 z-50"
        >
          Skip tour →
        </button>

        {/* Back to previous step */}
        <button
          onClick={handleBack}
          className="fixed bottom-6 left-6 px-4 py-2 text-xs text-gray-500 hover:text-gray-300 transition-colors bg-terminal-surface/80 backdrop-blur rounded-lg border border-terminal-border/50 z-50 flex items-center gap-1"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to concepts
        </button>
      </div>
    );
  }

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return <WelcomeStep />;
      case 1:
        return <ConceptsStep />;
      case 3:
        return (
          <GetStartedStep
            onPlayCampaign={onPlayCampaign}
            onStartSandbox={onStartSandbox}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div 
        className="bg-terminal-surface rounded-2xl border border-terminal-border p-6 max-w-lg mx-4 shadow-2xl shadow-terminal-blue/10 relative overflow-hidden"
        style={{
          animation: 'fadeIn 0.3s ease-out',
        }}
      >
        {/* Background gradient decoration */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-terminal-blue/5 to-transparent rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-gradient-to-tr from-terminal-green/5 to-transparent rounded-full blur-3xl pointer-events-none" />

        {/* Close button */}
        <button
          onClick={handleSkip}
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:text-white hover:bg-terminal-border/50 transition-colors z-10"
          title="Skip introduction"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Content */}
        <div className="relative">
          <StepIndicator currentStep={currentStep} totalSteps={totalSteps} />
          
          <div 
            className="min-h-[360px] flex flex-col justify-center"
            style={{
              animation: 'slideIn 0.3s ease-out',
            }}
            key={currentStep}
          >
            {renderStep()}
          </div>

          {/* Navigation */}
          {currentStep < totalSteps - 1 && (
            <div className="flex justify-between items-center mt-6 pt-4 border-t border-terminal-border/50">
              <div>
                {currentStep > 0 ? (
                  <button
                    onClick={handleBack}
                    className="px-4 py-2 text-sm text-terminal-muted hover:text-white transition-colors flex items-center gap-1"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    Back
                  </button>
                ) : (
                  <button
                    onClick={handleSkip}
                    className="px-4 py-2 text-sm text-gray-600 hover:text-gray-400 transition-colors"
                  >
                    Skip intro
                  </button>
                )}
              </div>
              
              <button
                onClick={handleNext}
                className="px-6 py-2.5 rounded-lg text-sm font-medium bg-terminal-blue text-white hover:bg-terminal-blue/80 transition-colors flex items-center gap-2"
              >
                {currentStep === 1 ? 'Start UI Tour' : 'Next'}
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* CSS for animations */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes slideIn {
          from { opacity: 0; transform: translateX(10px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}

export const OnboardingModal = memo(OnboardingModalComponent);
