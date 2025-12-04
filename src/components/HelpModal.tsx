import { useState, memo } from 'react';

interface HelpModalProps {
  onClose: () => void;
  onPlayCampaign: () => void;
}

// Expandable glossary term component
function GlossaryTerm({ 
  term, 
  definition, 
  realWorld 
}: { 
  term: string; 
  definition: string; 
  realWorld?: string;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  return (
    <div className="border-b border-terminal-border/50 last:border-b-0">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full py-2 flex items-center justify-between text-left hover:bg-terminal-bg/50 px-2 -mx-2 rounded transition-colors"
      >
        <span className="text-sm font-medium text-gray-300">{term}</span>
        <svg 
          className={`w-4 h-4 text-terminal-muted transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {isExpanded && (
        <div className="pb-3 px-2 -mx-2 space-y-2">
          <p className="text-xs text-terminal-muted leading-relaxed">{definition}</p>
          {realWorld && (
            <div className="flex items-start gap-2 text-xs text-amber-500/80 bg-amber-500/5 rounded px-2 py-1.5">
              <span className="mt-0.5">💡</span>
              <span>{realWorld}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Collapsible section component
function CollapsibleSection({ 
  title, 
  icon, 
  children, 
  defaultOpen = false 
}: { 
  title: string; 
  icon: string; 
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  
  return (
    <div className="border border-terminal-border/50 rounded-lg overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 flex items-center justify-between bg-terminal-bg/50 hover:bg-terminal-bg transition-colors"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-gray-300">
          <span>{icon}</span>
          {title}
        </span>
        <svg 
          className={`w-4 h-4 text-terminal-muted transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {isOpen && (
        <div className="px-4 py-3 border-t border-terminal-border/50">
          {children}
        </div>
      )}
    </div>
  );
}

function HelpModalComponent({ onClose, onPlayCampaign }: HelpModalProps) {
  const [activeTab, setActiveTab] = useState<'basics' | 'concepts' | 'glossary'>('basics');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-terminal-surface rounded-xl border border-terminal-border p-6 max-w-2xl mx-4 shadow-2xl max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 flex-shrink-0">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="text-2xl">💡</span>
            How to Play
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-white hover:bg-terminal-border transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-1 mb-4 p-1 bg-terminal-bg rounded-lg flex-shrink-0">
          {[
            { id: 'basics', label: 'Basics' },
            { id: 'concepts', label: 'Key Concepts' },
            { id: 'glossary', label: 'Glossary' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-terminal-surface text-white'
                  : 'text-terminal-muted hover:text-gray-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 min-h-0">
          {activeTab === 'basics' && (
            <div className="space-y-4">
              <p className="text-terminal-muted text-sm">
                You're a <strong className="text-white">market maker</strong> — you continuously quote prices where you'll buy (bid) and sell (offer), profiting from the spread between them.
              </p>
              
              <ul className="text-terminal-muted space-y-3 text-sm">
                <li className="flex items-start gap-3">
                  <span className="text-terminal-green mt-0.5 text-lg">▸</span>
                  <div>
                    <strong className="text-gray-300">Spread</strong>
                    <p className="text-xs mt-0.5">Wider spreads are safer but get fewer fills. Tighter spreads are riskier but capture more trades. The spread is your potential profit per round-trip.</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-terminal-yellow mt-0.5 text-lg">▸</span>
                  <div>
                    <strong className="text-gray-300">Inventory</strong>
                    <p className="text-xs mt-0.5">When inventory builds up, you're exposed to price risk. If you're long 500 shares and the price drops $0.10, you lose $50 — potentially wiping out your spread profits.</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-terminal-blue mt-0.5 text-lg">▸</span>
                  <div>
                    <strong className="text-gray-300">Offset (Skew)</strong>
                    <p className="text-xs mt-0.5">Adjust your mid-point to attract the opposite side. Negative offset = lower prices = more sells = reduces long position. This is how real MMs manage inventory.</p>
                  </div>
                </li>
              </ul>
              
              <div className="pt-3 border-t border-terminal-border">
                <p className="text-terminal-muted text-sm">
                  <strong className="text-white">Goal:</strong> Keep spread P&L rising (yellow) while keeping inventory P&L (purple) near zero. Professional market makers are judged on <em>risk-adjusted</em> returns, not just raw profit.
                </p>
              </div>

              {/* Simulation disclaimer */}
              <div className="bg-terminal-bg/50 rounded-lg p-3 border border-terminal-border/50">
                <div className="flex items-start gap-2 text-xs text-terminal-muted">
                  <span className="text-amber-500 mt-0.5">ℹ️</span>
                  <div>
                    <strong className="text-gray-400">About this simulation:</strong>
                    <p className="mt-1">This simulator runs at human-playable speeds (100ms ticks). In real markets, this happens in <em>microseconds</em>. We also simplify some mechanics for learning — see Key Concepts for what's different from reality.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'concepts' && (
            <div className="space-y-3">
              <CollapsibleSection title="Adverse Selection" icon="⚠️" defaultOpen>
                <div className="space-y-2 text-xs text-terminal-muted">
                  <p>Some traders are "informed" — they have information (or speed) advantages. When they trade against you, they're usually right, meaning you lose money on the subsequent price move.</p>
                  <p><strong className="text-gray-300">In this sim:</strong> Informed traders use momentum signals. Wide spreads deter uninformed traders but informed traders persist — creating the classic adverse selection problem.</p>
                  <div className="flex items-start gap-2 text-amber-500/80 bg-amber-500/5 rounded px-2 py-1.5 mt-2">
                    <span>💡</span>
                    <span>In real markets, "informed" often means "faster." Firms spend millions on co-location to avoid being picked off by faster traders.</span>
                  </div>
                </div>
              </CollapsibleSection>

              <CollapsibleSection title="Spread vs. Inventory P&L" icon="📊">
                <div className="space-y-2 text-xs text-terminal-muted">
                  <p><strong className="text-terminal-yellow">Spread P&L (yellow):</strong> The cumulative half-spread captured on each trade, minus losses to adverse selection. This should trend up over time if you're quoting well.</p>
                  <p><strong className="text-purple-400">Inventory P&L (purple):</strong> Profit or loss from price moves on your open position. This is noise — it should oscillate around zero if you're managing inventory well.</p>
                  <p className="text-gray-300">Professional MMs are evaluated on spread capture consistency, not lucky inventory bets.</p>
                </div>
              </CollapsibleSection>

              <CollapsibleSection title="Order Flow Clustering" icon="📈">
                <div className="space-y-2 text-xs text-terminal-muted">
                  <p>Orders don't arrive uniformly — they cluster. One trade often triggers more trades (other algorithms reacting, stop-losses hitting, etc.).</p>
                  <p><strong className="text-gray-300">In this sim:</strong> We use a Hawkes process (self-exciting point process) where each trade temporarily increases the arrival rate of future trades.</p>
                </div>
              </CollapsibleSection>

              <CollapsibleSection title="Market Impact" icon="💥">
                <div className="space-y-2 text-xs text-terminal-muted">
                  <p>Large trades move prices. When an informed trader buys from you, the price often continues to move against you afterward.</p>
                  <p><strong className="text-gray-300">In this sim:</strong> We use the industry-standard square-root impact model. Informed trades cause larger adverse price moves.</p>
                </div>
              </CollapsibleSection>

              <CollapsibleSection title="What's Simplified" icon="🎮">
                <div className="space-y-2 text-xs text-terminal-muted">
                  <p>For learning purposes, we simplify several real-world complexities:</p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li><strong className="text-gray-300">Queue position:</strong> Real markets have FIFO queues — being first at a price matters enormously</li>
                    <li><strong className="text-gray-300">Latency:</strong> Real MM happens in microseconds, not seconds</li>
                    <li><strong className="text-gray-300">Multi-asset:</strong> Real MMs trade portfolios and cross-hedge across correlated instruments</li>
                    <li><strong className="text-gray-300">Options:</strong> Most professional MM is in derivatives, involving Greeks (delta, gamma, vega)</li>
                    <li><strong className="text-gray-300">Fees:</strong> Exchange fees, clearing costs, and regulatory requirements aren't modeled</li>
                  </ul>
                </div>
              </CollapsibleSection>

              <CollapsibleSection title="Further Reading" icon="📚">
                <div className="space-y-2 text-xs text-terminal-muted">
                  <p>For deeper understanding, explore these academic foundations:</p>
                  <ul className="space-y-1.5 ml-2">
                    <li>• <strong className="text-gray-300">Avellaneda-Stoikov (2008)</strong> — "High-frequency trading in a limit order book" — foundational MM optimization</li>
                    <li>• <strong className="text-gray-300">Guéant-Lehalle-Fernandez-Tapia (2012)</strong> — "Dealing with inventory risk" — inventory management theory</li>
                    <li>• <strong className="text-gray-300">Kyle (1985)</strong> — Seminal paper on informed trading and price impact</li>
                  </ul>
                </div>
              </CollapsibleSection>
            </div>
          )}

          {activeTab === 'glossary' && (
            <div className="space-y-1">
              <GlossaryTerm
                term="Adverse Selection"
                definition="The risk of trading against someone with better information. When you provide liquidity, informed traders will preferentially trade against you when your price is wrong."
                realWorld="At market makers, traders track 'toxic flow' metrics to identify which order sources consistently trade against them profitably."
              />
              <GlossaryTerm
                term="Bid-Ask Spread"
                definition="The difference between your buy price (bid) and sell price (offer). This is your theoretical profit per round-trip trade, before accounting for adverse selection."
              />
              <GlossaryTerm
                term="Drawdown"
                definition="The peak-to-trough decline in your P&L. A max drawdown of $50 means at some point you were $50 below your highest P&L."
                realWorld="Firms have strict drawdown limits. Exceeding them can mean immediate position liquidation or loss of trading privileges."
              />
              <GlossaryTerm
                term="Fair Value"
                definition="The 'true' price of an asset. In reality, this is never known — you estimate it from market data, your fills, and models."
              />
              <GlossaryTerm
                term="Fill"
                definition="When an incoming order trades against your resting quote. A fill on your bid means you bought; a fill on your offer means you sold."
              />
              <GlossaryTerm
                term="Fog of War"
                definition="In advanced levels, the true price is hidden. You must estimate fair value from your fills and price action — just like real markets."
              />
              <GlossaryTerm
                term="Hawkes Process"
                definition="A mathematical model where events (trades) increase the probability of future events. Used to model order flow clustering."
                realWorld="Order flow is highly clustered in real markets. One aggressive trade often triggers stop-losses, other algorithms, etc."
              />
              <GlossaryTerm
                term="Inventory"
                definition="Your current position (long or short). Positive = you own shares (long). Negative = you owe shares (short)."
              />
              <GlossaryTerm
                term="Market Impact"
                definition="How much a trade moves the price. Larger trades have more impact. Typically modeled as proportional to the square root of size."
              />
              <GlossaryTerm
                term="Realized vs Unrealized P&L"
                definition="Realized P&L is from closed positions. Unrealized is from open positions marked to current price. Unrealized can evaporate; realized is locked in."
              />
              <GlossaryTerm
                term="Sharpe Ratio"
                definition="Return divided by volatility of returns. Measures risk-adjusted performance. A Sharpe of 2+ is excellent."
                realWorld="MM desks are often evaluated on Sharpe ratio, not just raw P&L. Consistent small gains beat volatile large gains."
              />
              <GlossaryTerm
                term="Skew / Offset"
                definition="Shifting your quotes away from fair value to attract one side. Use negative offset when long (to sell), positive when short (to buy)."
              />
              <GlossaryTerm
                term="Slippage"
                definition="The difference between your expected fill price and actual fill price, often due to adverse selection. A cost of providing liquidity."
              />
              <GlossaryTerm
                term="Volatility"
                definition="How much the price moves. Higher volatility means more risk (and potentially more opportunity). Measured as annualized standard deviation of returns."
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-6 flex gap-3 flex-shrink-0 pt-4 border-t border-terminal-border">
          <button
            onClick={onPlayCampaign}
            className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium bg-gradient-to-r from-terminal-blue to-terminal-green text-white hover:opacity-90 transition-opacity"
          >
            Play Campaign
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg text-sm font-medium bg-terminal-border text-gray-300 hover:bg-terminal-border/80 transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

export const HelpModal = memo(HelpModalComponent);

