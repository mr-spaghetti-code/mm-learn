# Market Making Simulator

A browser-based simulator for learning the fundamentals of market making. I built this because I wanted to understand how market makers actually work — not just the theory from textbooks, but the intuition you develop from actually doing it.

The idea is simple: you're a market maker. You quote a bid (where you'll buy) and an offer (where you'll sell). Orders come in, you get filled, your inventory changes, and the price moves around. Your job is to capture spread while not getting killed by inventory risk or adverse selection. Sounds easy until you try it.

## Why I Built This

I've been interested in quantitative finance for a while, and market making always seemed like this black box. You read about bid-ask spreads and inventory management in academic papers, but there's a gap between understanding the math and actually feeling what it's like when your position builds up in the wrong direction while the price is moving against you.

Most educational resources either stay at the theoretical level or jump straight to production systems that are way too complex. I wanted something in between — a playground where you can develop intuition for the core tradeoffs without needing a trading account or risking real money.

## What You'll Learn

### The Core Insight

Market making P&L breaks down into two components:

1. **Spread P&L** — You make money every time you complete a round-trip (buy then sell, or sell then buy). The half-spread is your theoretical edge per trade.

2. **Inventory P&L** — Your open position is exposed to price movements. If you're long 500 shares and the price drops $0.10, you just lost $50, which might be more than all your spread profits.

The whole game is making sure your spread P&L trends upward while your inventory P&L oscillates around zero. If you nail this, you're thinking like a market maker.

### Adverse Selection

Here's the thing they don't emphasize enough in textbooks: not all fills are created equal.

Some traders are "informed" — they know something you don't (or they're just faster). When they trade against you, they're usually right about the direction. So you get filled, feel good about capturing spread, and then watch the price immediately move against you.

Wide spreads seem like a good defense, but they mostly deter uninformed traders. Informed traders will still cross your spread because they have an edge. So widening your spread can actually make your average fill more toxic, not less.

The simulator models this explicitly. You'll see trades marked with a warning icon when they came from informed flow, and over time you'll start to notice the pattern in your P&L.

### Inventory Management Through Skew

The primary tool for managing inventory is skewing your quotes. If you're long and want to reduce, you shift your prices down (negative offset). This makes your bid less attractive and your offer more attractive, so you'll tend to sell more than you buy.

It sounds obvious when explained, but the timing and magnitude of skew adjustments is where the skill comes in. Too aggressive and you give up edge. Too passive and your inventory runs away from you.

### Volatility Regimes

Markets aren't stationary. Sometimes things are calm and you can quote tight spreads and accumulate small profits. Other times volatility spikes, flow becomes one-sided, and you need to widen out and play defense.

The simulator has events that change market conditions mid-level: volatility spikes, flow imbalances, reversals. Learning to recognize and adapt to regime changes is a big part of the skill.

## The Campaign

The simulator has a 12-level campaign organized into four tiers:

### Tier 1: Basics (Levels 1-3)
You start with training wheels. The true price is visible, there's no market impact, and order flow is simple. You learn the mechanics: how spreads work, how fills happen, how inventory accumulates, and how to use offset to flatten your book.

### Tier 2: Inventory Management (Levels 4-6)
Things get more interesting. You'll face imbalanced flow (70% of orders on one side), margin constraints, and events that flip the market direction mid-level. The focus is on skew — learning to aggressively attract the side you need to flatten.

### Tier 3: Volatility (Levels 7-9)
Now we add fog of war. You can't see the true price anymore — just your fills and an estimate. Competitors appear who might steal your flow if your quotes aren't competitive. Hedging instruments become available. Volatility spikes, price jumps, and clustered order flow all come into play.

### Tier 4: Master Challenges (Levels 10-12)
Everything at once. Tight inventory limits, multiple aggressive competitors, margin pressure, extreme events. The final level starts you with a position and throws multiple regime changes at you. These levels are hard — they're supposed to be.

Each level has objectives (trade count, P&L targets, inventory limits) and star ratings based on performance quality. The feedback after each level explains what went well or poorly and reinforces the key concepts.

## Sandbox Mode

If you just want to experiment without objectives, there's a sandbox mode with full control over market parameters: volatility, order arrival rate, informed trader probability, market impact coefficients, etc. You can also connect to live Pyth price feeds if you want to trade against real price movements.

## Technical Details

### Price Model

The simulation uses a microstructure model rather than simple GBM. It includes:

- Mean reversion toward an anchor price (prevents unrealistic drift)
- Occasional price jumps (modeling news/large orders)
- Configurable volatility with realistic intraday scaling

### Order Flow

Order arrival follows a Hawkes process (self-exciting point process), which means trades cluster together — one trade increases the probability of more trades in the near term. This matches how real order flow behaves.

Trade sizes are log-normally distributed rather than fixed, and the simulator tracks recent volatility to adjust flow dynamics.

### Informed Traders

Informed traders in the simulation use momentum signals with added noise. They're not omniscient — they have an edge, not perfect information. Their aggression scales with signal strength, and their trades cause larger market impact than uninformed flow.

The key insight modeled here: at wide spreads, uninformed traders give up (the cost exceeds their expected value from trading), but informed traders persist because their edge exceeds the spread. This creates the adverse selection trap where wide spreads lead to more toxic fills.

### Fill Logic

When an order arrives, the simulator checks if your quote is within the order's aggression range. Queue position matters — more aggressive quotes (closer to fair value) get better queue priority. Partial fills are supported in later levels.

Competitors can "steal" fills by having better prices than you. This creates realistic pressure to stay competitive rather than just quoting wide and hoping for the best.

### P&L Attribution

The simulator tracks P&L with granularity:

- **Gross spread** — Theoretical half-spread captured per fill
- **Slippage** — Losses from adverse selection (informed traders, bad timing)
- **Realized spread** — Gross minus slippage (your actual edge)
- **Inventory P&L** — Mark-to-market on open position
- **Market impact costs** — Price moves caused by your trading

This breakdown helps you understand where your edge is coming from (or leaking to).

## What's Simplified

This is an educational tool, not a production simulator. Some things are deliberately simplified:

**Queue dynamics** — Real markets have complex queue priority (FIFO, pro-rata, various exchange rules). The simulation approximates this but doesn't model it precisely. In reality, queue position is everything.

**Latency** — The simulation runs at human-playable speeds (100ms ticks). Real market making happens in microseconds. The "informed trader" advantage in real markets is often just speed, not information.

**Multi-asset** — Real market makers trade portfolios and cross-hedge across correlated instruments. This simulator focuses on single-asset market making.

**Options** — Most professional market making is in derivatives, where you're managing Greeks (delta, gamma, vega) rather than just inventory. That's a whole different curriculum.

**Fees and regulations** — Exchange fees, clearing costs, position limits, and regulatory requirements aren't modeled.

**Execution** — You can't "hit your own bid" or cross the spread to aggressively flatten. In reality, urgent inventory management often requires paying to trade.

These simplifications are intentional — they keep the focus on the core concepts without overwhelming complexity. Once you have strong intuition for the basics, you're better positioned to learn the additional layers.

## Running Locally

```bash
npm install
npm run dev
```

The app runs at `http://localhost:5173` (or whatever port Vite assigns).

## Stack

- React + TypeScript
- Vite for bundling
- Tailwind CSS for styling
- Recharts and Lightweight Charts for visualizations
- Pyth Network integration for real-time prices (optional)

## What's Next

Some things I'm thinking about adding:

- Options market making levels (teaching delta hedging and gamma risk)
- Multi-asset mode with correlated instruments
- Replay mode to review your decisions
- More detailed post-game analytics
- Leaderboards for competitive play

But honestly, the current version covers the fundamentals pretty well. If you go through all 12 levels and really understand why you succeeded or failed at each one, you'll have a solid foundation for thinking about market making.

---

If you find this useful or have suggestions, I'd love to hear about it. This started as a learning project for myself and turned into something I think others might benefit from too.

