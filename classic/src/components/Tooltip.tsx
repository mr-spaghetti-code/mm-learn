import { useState, useRef, useEffect, memo, ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  maxWidth?: number;
}

function TooltipComponent({ 
  content, 
  children, 
  position = 'top',
  delay = 300,
  maxWidth = 320 
}: TooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({});
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const showTooltip = () => {
    timeoutRef.current = setTimeout(() => setIsVisible(true), delay);
  };

  const hideTooltip = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsVisible(false);
  };

  // Calculate tooltip position relative to viewport
  useEffect(() => {
    if (!isVisible || !triggerRef.current) return;

    const updatePosition = () => {
      if (!triggerRef.current) return;
      
      const triggerRect = triggerRef.current.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const padding = 12;
      const gap = 8;
      
      // Estimate tooltip size (will adjust after render)
      const tooltipWidth = Math.min(maxWidth, viewportWidth - padding * 2);
      const tooltipHeight = tooltipRef.current?.offsetHeight || 150;

      let top = 0;
      let left = 0;
      let actualPosition = position;

      // Calculate initial position
      switch (position) {
        case 'top':
          top = triggerRect.top - tooltipHeight - gap;
          left = triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2;
          if (top < padding) actualPosition = 'bottom';
          break;
        case 'bottom':
          top = triggerRect.bottom + gap;
          left = triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2;
          if (top + tooltipHeight > viewportHeight - padding) actualPosition = 'top';
          break;
        case 'left':
          top = triggerRect.top + triggerRect.height / 2 - tooltipHeight / 2;
          left = triggerRect.left - tooltipWidth - gap;
          if (left < padding) actualPosition = 'right';
          break;
        case 'right':
          top = triggerRect.top + triggerRect.height / 2 - tooltipHeight / 2;
          left = triggerRect.right + gap;
          if (left + tooltipWidth > viewportWidth - padding) actualPosition = 'left';
          break;
      }

      // Recalculate if position changed
      if (actualPosition !== position) {
        switch (actualPosition) {
          case 'top':
            top = triggerRect.top - tooltipHeight - gap;
            left = triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2;
            break;
          case 'bottom':
            top = triggerRect.bottom + gap;
            left = triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2;
            break;
          case 'left':
            top = triggerRect.top + triggerRect.height / 2 - tooltipHeight / 2;
            left = triggerRect.left - tooltipWidth - gap;
            break;
          case 'right':
            top = triggerRect.top + triggerRect.height / 2 - tooltipHeight / 2;
            left = triggerRect.right + gap;
            break;
        }
      }

      // Clamp to viewport bounds
      left = Math.max(padding, Math.min(left, viewportWidth - tooltipWidth - padding));
      top = Math.max(padding, Math.min(top, viewportHeight - tooltipHeight - padding));

      setTooltipStyle({
        position: 'fixed',
        top,
        left,
        width: tooltipWidth,
        zIndex: 9999,
      });
    };

    updatePosition();
    
    // Also update on scroll/resize
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isVisible, position, maxWidth]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const tooltipElement = isVisible ? (
    <div 
      ref={tooltipRef}
      style={tooltipStyle}
    >
      <div className="bg-terminal-bg border border-terminal-border rounded-lg shadow-2xl p-3 text-xs leading-relaxed">
        {content}
      </div>
    </div>
  ) : null;

  return (
    <div 
      ref={triggerRef}
      className="relative inline-flex"
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
    >
      {children}
      {tooltipElement && createPortal(tooltipElement, document.body)}
    </div>
  );
}

export const Tooltip = memo(TooltipComponent);

// Info icon that triggers a tooltip on hover
interface InfoTooltipProps {
  content: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  maxWidth?: number;
}

function InfoTooltipComponent({ content, position = 'top', maxWidth = 320 }: InfoTooltipProps) {
  return (
    <Tooltip content={content} position={position} maxWidth={maxWidth}>
      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] text-terminal-muted hover:text-gray-300 hover:bg-terminal-border/50 cursor-help transition-colors">
        ?
      </span>
    </Tooltip>
  );
}

export const InfoTooltip = memo(InfoTooltipComponent);

// Educational tooltip with special styling
interface EducationalTooltipProps {
  title: string;
  content: string;
  realWorld?: string;
  children: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
}

function EducationalTooltipComponent({ 
  title, 
  content, 
  realWorld, 
  children,
  position = 'top' 
}: EducationalTooltipProps) {
  const tooltipContent = (
    <div className="space-y-2">
      <div className="font-medium text-gray-200">{title}</div>
      <p className="text-terminal-muted leading-relaxed">{content}</p>
      {realWorld && (
        <div className="flex items-start gap-1.5 text-amber-500/90 bg-amber-500/10 rounded px-2 py-1.5 mt-2">
          <span className="mt-0.5 flex-shrink-0">💡</span>
          <span className="leading-relaxed">{realWorld}</span>
        </div>
      )}
    </div>
  );

  return (
    <Tooltip content={tooltipContent} position={position} maxWidth={360}>
      {children}
    </Tooltip>
  );
}

export const EducationalTooltip = memo(EducationalTooltipComponent);

