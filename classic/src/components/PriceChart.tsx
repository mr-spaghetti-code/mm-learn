import { useEffect, useRef, memo } from 'react';
import { createChart, IChartApi, ISeriesApi, LineStyle, Time } from 'lightweight-charts';
import { PricePoint, FillMarker, Quote, CompetitorQuote } from '../simulation/types';

interface PriceChartProps {
  priceHistory: PricePoint[];
  fillMarkers: FillMarker[];
  quote: Quote;
  currentPrice: number;
  // Fog of war mode props
  showTruePrice?: boolean;
  estimatedFairValue?: number;
  fairValueConfidence?: number;
  // Competitor quotes
  competitorQuotes?: CompetitorQuote[];
}

function PriceChartComponent({ 
  priceHistory, 
  fillMarkers, 
  quote, 
  currentPrice,
  showTruePrice = true,
  estimatedFairValue,
  fairValueConfidence = 1,
  competitorQuotes = [],
}: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const priceSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bidLineRef = useRef<ISeriesApi<'Line'> | null>(null);
  const offerLineRef = useRef<ISeriesApi<'Line'> | null>(null);
  const buyMarkersRef = useRef<ISeriesApi<'Line'> | null>(null);
  const sellMarkersRef = useRef<ISeriesApi<'Line'> | null>(null);

  // Initialize chart
  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: '#0a0e14' },
        textColor: '#9ca3af',
        fontFamily: 'JetBrains Mono, monospace',
      },
      grid: {
        vertLines: { color: '#1f2937' },
        horzLines: { color: '#1f2937' },
      },
      rightPriceScale: {
        borderColor: '#1f2937',
        scaleMargins: {
          top: 0.1,
          bottom: 0.1,
        },
      },
      timeScale: {
        borderColor: '#1f2937',
        timeVisible: true,
        secondsVisible: true,
      },
      crosshair: {
        mode: 1,
        vertLine: {
          color: '#4b5563',
          labelBackgroundColor: '#374151',
        },
        horzLine: {
          color: '#4b5563',
          labelBackgroundColor: '#374151',
        },
      },
      handleScale: {
        axisPressedMouseMove: true,
      },
      handleScroll: {
        vertTouchDrag: false,
      },
    });

    // Main price line (or estimated fair value in fog of war mode)
    const priceSeries = chart.addLineSeries({
      color: showTruePrice ? '#00d4ff' : '#fbbf24', // Cyan for true price, yellow for estimate
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 4,
    });

    // Bid line (green, dashed)
    const bidLine = chart.addLineSeries({
      color: '#00ff88',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    // Offer line (red, dashed)
    const offerLine = chart.addLineSeries({
      color: '#ff3366',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    // Buy markers (green dots)
    const buyMarkers = chart.addLineSeries({
      color: '#00ff88',
      lineWidth: 1 as const,
      lineVisible: false,
      pointMarkersVisible: true,
      pointMarkersRadius: 5,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    // Sell markers (red dots)
    const sellMarkers = chart.addLineSeries({
      color: '#ff3366',
      lineWidth: 1 as const,
      lineVisible: false,
      pointMarkersVisible: true,
      pointMarkersRadius: 5,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    chartRef.current = chart;
    priceSeriesRef.current = priceSeries;
    bidLineRef.current = bidLine;
    offerLineRef.current = offerLine;
    buyMarkersRef.current = buyMarkers;
    sellMarkersRef.current = sellMarkers;

    // Handle resize
    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [showTruePrice]); // Re-create chart when fog of war mode changes

  // Update price data
  useEffect(() => {
    if (!priceSeriesRef.current || priceHistory.length === 0) return;

    // Deduplicate and ensure ascending order by time (in seconds)
    // The chart library requires unique timestamps in seconds
    const seenTimes = new Set<number>();
    const data: { time: Time; value: number }[] = [];
    
    for (const p of priceHistory) {
      const timeInSeconds = Math.floor(p.timestamp / 1000);
      if (!seenTimes.has(timeInSeconds)) {
        seenTimes.add(timeInSeconds);
        data.push({
          time: timeInSeconds as Time,
          value: p.price,
        });
      } else {
        // Update the existing entry with the latest price for this second
        const existingIndex = data.findIndex(d => (d.time as number) === timeInSeconds);
        if (existingIndex >= 0) {
          data[existingIndex] = { time: timeInSeconds as Time, value: p.price };
        }
      }
    }

    // Sort by time to ensure ascending order
    data.sort((a, b) => (a.time as number) - (b.time as number));

    priceSeriesRef.current.setData(data);

    // Auto-scroll to latest
    if (chartRef.current) {
      chartRef.current.timeScale().scrollToRealTime();
    }
  }, [priceHistory]);

  // Update bid/offer lines
  useEffect(() => {
    if (!bidLineRef.current || !offerLineRef.current || priceHistory.length === 0) return;

    const timeRange = priceHistory.slice(-2);
    if (timeRange.length < 2) return;

    const startTime = Math.floor(timeRange[0]!.timestamp / 1000) as Time;
    let endTime = Math.floor(timeRange[1]!.timestamp / 1000) as Time;
    
    // Ensure end time is after start time
    if ((endTime as number) <= (startTime as number)) {
      endTime = ((startTime as number) + 1) as Time;
    }

    // Create horizontal lines at bid/offer levels
    bidLineRef.current.setData([
      { time: startTime, value: quote.bid },
      { time: endTime, value: quote.bid },
    ]);

    offerLineRef.current.setData([
      { time: startTime, value: quote.offer },
      { time: endTime, value: quote.offer },
    ]);
  }, [quote, priceHistory]);

  // Update fill markers
  useEffect(() => {
    if (!buyMarkersRef.current || !sellMarkersRef.current) return;

    // Helper to deduplicate and sort markers
    const dedupeMarkers = (markers: FillMarker[]): { time: Time; value: number }[] => {
      const seenTimes = new Map<number, number>();
      for (const m of markers) {
        const timeInSeconds = Math.floor(m.timestamp / 1000);
        seenTimes.set(timeInSeconds, m.price);
      }
      return Array.from(seenTimes.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([time, value]) => ({ time: time as Time, value }));
    };

    const buyData = dedupeMarkers(fillMarkers.filter(m => m.direction === 'BUY'));
    const sellData = dedupeMarkers(fillMarkers.filter(m => m.direction === 'SELL'));

    buyMarkersRef.current.setData(buyData);
    sellMarkersRef.current.setData(sellData);
  }, [fillMarkers]);

  // Display price based on fog of war mode
  const displayPrice = showTruePrice ? currentPrice : (estimatedFairValue ?? currentPrice);
  const priceLabel = showTruePrice ? 'Price' : 'Est. Fair Value';
  const priceColor = showTruePrice ? 'bg-[#00d4ff]' : 'bg-[#fbbf24]';
  const priceTextColor = showTruePrice ? 'text-white' : 'text-amber-400';

  return (
    <div className="relative w-full h-full bg-terminal-bg rounded-lg overflow-hidden border border-terminal-border" data-tutorial-target="chart">
      {/* Header overlay with legend and price display */}
      <div className="absolute top-3 left-3 z-10 px-3 py-2 rounded-md bg-terminal-bg/90 backdrop-blur-sm border border-terminal-border/50">
        {/* Legend */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className={`w-3 h-0.5 ${priceColor}`}></div>
            <span className="text-xs text-terminal-muted">{priceLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-0.5 bg-terminal-green border-dashed"></div>
            <span className="text-xs text-terminal-muted">Bid</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-0.5 bg-terminal-red border-dashed"></div>
            <span className="text-xs text-terminal-muted">Offer</span>
          </div>
          {competitorQuotes.length > 0 && (
            <div className="flex items-center gap-2">
              <div className="w-3 h-0.5 bg-purple-500 opacity-50"></div>
              <span className="text-xs text-terminal-muted">Competition</span>
            </div>
          )}
        </div>
        
        {/* Price display */}
        <div className="flex items-baseline gap-3 mt-1.5 pt-1.5 border-t border-terminal-border/30">
          <div className={`text-xl font-mono font-bold ${priceTextColor}`}>
            ${displayPrice.toFixed(2)}
          </div>
          <div className="text-xs text-terminal-muted">
            Spread: ${quote.spread.toFixed(2)}
          </div>
          {!showTruePrice && (
            <div className="text-xs text-amber-500/70">
              Confidence: {(fairValueConfidence * 100).toFixed(0)}%
            </div>
          )}
        </div>
      </div>

      {/* Fog of war indicator */}
      {!showTruePrice && (
        <div className="absolute bottom-3 left-3 z-10 flex items-center gap-2 px-2 py-1 rounded bg-amber-500/20 border border-amber-500/30">
          <svg className="w-3.5 h-3.5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          <span className="text-xs text-amber-500 font-medium">FOG OF WAR</span>
        </div>
      )}

      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}

export const PriceChart = memo(PriceChartComponent);

