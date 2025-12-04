import { memo, useEffect, useState } from 'react';
import { TutorialStep } from '../game/types';

interface TutorialOverlayProps {
  step: TutorialStep;
  currentIndex: number;
  totalSteps: number;
  onNext: () => void;
  onSkip: () => void;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function TutorialOverlayComponent({
  step,
  currentIndex,
  totalSteps,
  onNext,
  onSkip,
}: TutorialOverlayProps) {
  const [highlightRect, setHighlightRect] = useState<HighlightRect | null>(null);
  const [cardPosition, setCardPosition] = useState<{ top?: number; left?: number; bottom?: number; right?: number }>({});

  // Find and measure the target element
  useEffect(() => {
    const findTargetElement = () => {
      // Look for elements with data-tutorial-target attribute
      const targetElement = document.querySelector(`[data-tutorial-target="${step.target}"]`);
      
      if (targetElement) {
        const rect = targetElement.getBoundingClientRect();
        const padding = 8; // Padding around the highlight
        
        setHighlightRect({
          top: rect.top - padding,
          left: rect.left - padding,
          width: rect.width + padding * 2,
          height: rect.height + padding * 2,
        });

        // Position the card relative to the element
        const cardWidth = 320;
        const cardHeight = 200; // Approximate
        const gap = 16;

        // Default: position to the left of right-side elements, below top elements
        if (step.target === 'chart') {
          setCardPosition({
            top: rect.bottom + gap,
            left: rect.left + rect.width / 2 - cardWidth / 2,
          });
        } else if (['spread', 'offset', 'inventory'].includes(step.target)) {
          // Position to the left of right-sidebar elements
          setCardPosition({
            top: rect.top,
            left: rect.left - cardWidth - gap,
          });
        } else if (step.target === 'pnl') {
          setCardPosition({
            top: rect.top - cardHeight - gap,
            left: rect.left,
          });
        } else {
          // Center for 'general'
          setCardPosition({
            top: window.innerHeight / 2 - cardHeight / 2,
            left: window.innerWidth / 2 - cardWidth / 2,
          });
        }
      } else {
        // Fallback for 'general' or if element not found
        setHighlightRect(null);
        setCardPosition({
          top: window.innerHeight / 2 - 100,
          left: window.innerWidth / 2 - 160,
        });
      }
    };

    // Small delay to ensure DOM is ready
    const timer = setTimeout(findTargetElement, 50);
    
    // Recalculate on resize
    window.addEventListener('resize', findTargetElement);
    
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', findTargetElement);
    };
  }, [step.target]);

  return (
    <div className="fixed inset-0 z-50">
      {/* Semi-transparent overlay */}
      <div className="absolute inset-0 bg-black/60" />

      {/* Highlight cutout - dynamically positioned */}
      {highlightRect && (
        <div
          className="absolute border-2 border-terminal-blue rounded-lg pointer-events-none transition-all duration-200"
          style={{
            top: highlightRect.top,
            left: highlightRect.left,
            width: highlightRect.width,
            height: highlightRect.height,
            boxShadow: '0 0 30px rgba(0, 212, 255, 0.3), inset 0 0 30px rgba(0, 212, 255, 0.1), 0 0 0 9999px rgba(0, 0, 0, 0.6)',
          }}
        />
      )}

      {/* Tutorial card - dynamically positioned */}
      <div
        className="absolute w-80 bg-terminal-surface border border-terminal-blue rounded-xl shadow-2xl shadow-terminal-blue/20 overflow-hidden transition-all duration-200"
        style={{
          top: cardPosition.top,
          left: cardPosition.left,
          right: cardPosition.right,
          bottom: cardPosition.bottom,
        }}
      >
        {/* Progress dots */}
        <div className="flex justify-center gap-1.5 pt-3 pb-1">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full transition-colors ${
                i === currentIndex ? 'bg-terminal-blue' : 
                i < currentIndex ? 'bg-terminal-green' : 'bg-gray-700'
              }`}
            />
          ))}
        </div>

        <div className="p-4">
          <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
          <p className="text-sm text-gray-300 leading-relaxed mb-4">
            {step.content}
          </p>

          <div className="flex justify-between items-center">
            <button
              onClick={onSkip}
              className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
            >
              Skip tutorial
            </button>
            <button
              onClick={onNext}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-terminal-blue text-white hover:bg-terminal-blue/80 transition-colors"
            >
              {currentIndex === totalSteps - 1 ? 'Got it!' : 'Next'}
            </button>
          </div>
        </div>

        {/* Pointer arrow - points toward the highlighted element */}
        {step.target !== 'general' && highlightRect && (
          <div
            className={`absolute w-3 h-3 bg-terminal-surface border-terminal-blue rotate-45 ${
              step.target === 'chart' ? 'top-[-6px] left-1/2 -translate-x-1/2 border-t border-l' :
              ['spread', 'offset', 'inventory'].includes(step.target) ? 'right-[-6px] top-8 border-r border-t' :
              'left-[-6px] top-1/2 -translate-y-1/2 border-l border-b'
            }`}
          />
        )}
      </div>
    </div>
  );
}

export const TutorialOverlay = memo(TutorialOverlayComponent);

