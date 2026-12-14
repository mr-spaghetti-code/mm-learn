import { random } from './random'
export interface Bar {
  o: number
  c: number
  h: number
  l: number
  volume?: number
}
export interface Plot {
  bars: Bar[]
  mid: number
  bid: number
  ask: number
  position: number
}

// One tick is 100 ms. Prices, fees and P&L are in cents internally.
// Positive quantities mean we bought. Client side is the opposite.
export const desks = [
  {
    title: 'Opening bell',
    tag: 'Guided',
    duration: 60,
    limit: 600,
    target: 35,
    goal: 950,
    symbol: 'NOVA',
    brief:
      'Win your first orders, collect the spread and learn to unwind a position. Your desk coach will guide you.',
  },
  {
    title: 'Heavy traffic',
    tag: 'Inventory',
    duration: 75,
    limit: 500,
    target: 65,
    goal: 2850,
    symbol: 'APEX',
    brief:
      'A large fund is trading in waves. Lean your quotes against inventory and watch for a reversal. Decide which blocks to take.',
  },
  {
    title: 'The release',
    tag: 'Volatility',
    duration: 90,
    limit: 450,
    target: 75,
    goal: 2200,
    symbol: 'VOLT',
    brief:
      'Three news releases hit a thin book. The index can move first. Cut size, protect stale quotes and hedge before the print.',
  },
  {
    title: 'The combine',
    tag: 'Desk challenge',
    duration: 120,
    limit: 400,
    target: 105,
    goal: 6400,
    symbol: 'LUMA',
    brief:
      'Compete for priority through changing regimes, news and four block offers. Share a code to put another trader on the same tape.',
  },
  {
    title: 'Free practice',
    tag: 'Sandbox',
    duration: 90,
    limit: 650,
    target: 90,
    goal: 2900,
    symbol: 'KITE',
    brief:
      'Build your own session. Tune the trading environment and practice without risking a record on the challenge desks.',
  },
]
export interface Config {
  desk: number
  seed: number
  flow?: number
  vol?: number
  latency?: number
}
export const actions = [
  'widen',
  'tighten',
  'down',
  'up',
  'smaller',
  'bigger',
  'flat',
  'hedge',
  'pull',
  'center',
  'take',
  'pass',
] as const
export type Action = (typeof actions)[number]
export type Command = [number, Action]
export interface RecordRun {
  v: 1
  config: Config
  orders: Command[]
}
export interface Fill {
  tick: number
  qty: number
  price: number
  kind: 'Quote' | 'Block' | 'Index' | 'Sweep' | 'Close'
  mid: number
  mark?: number
}
export interface Block {
  qty: number
  price: number
  until: number
}
export interface Phase {
  title: string
  note: string
  bias: number
  vol: number
  speed: number
  shock?: number
}
interface Order {
  price: number
  qty: number
  own: boolean
  id: number
}
export const sizes = [25, 50, 100, 150, 200]
// Worst rolling five seconds, measured on the half-second equity samples.
export function decisionWindow(path: number[]) {
  let end = 10
  for (let i = 11; i < path.length; i++) {
    if (path[i] - path[i - 10] < path[end] - path[end - 10]) end = i
  }
  return { startTick: (end - 10) * 5, loss: path[end] - path[end - 10] }
}
export const clamp = (v: number, l: number, h: number) => Math.min(h, Math.max(l, v))
const sum = (q: Order[]) => q.reduce((v, o) => v + o.qty, 0)
const base: Phase = {
  title: 'Open market',
  note: 'Compete for orders on both sides of the book.',
  bias: 0,
  vol: 1,
  speed: 1,
}
const closing: Phase = {
  title: 'Closing auction',
  note: 'Remaining positions cross the book at the bell.',
  bias: 0,
  vol: 1.2,
  speed: 1.65,
}
const buyer: Phase = {
  title: 'Fund buying',
  note: 'Buyers lift offers. Raise your skew to buy back shorts.',
  bias: 0.35,
  vol: 1.12,
  speed: 1.32,
}
const seller: Phase = {
  title: 'Fund selling',
  note: 'Sellers hit bids. Lower your skew to lighten a long.',
  bias: -0.35,
  vol: 1.12,
  speed: 1.32,
}
const thin: Phase = {
  title: 'Thin liquidity',
  note: 'Rivals back away. Check the index before you add size.',
  bias: 0,
  vol: 1.65,
  speed: 1.3,
}
const calm: Phase = {
  ...base,
  title: 'Two-way flow',
  note: 'Balanced order flow returns. Check your quote width.',
}
const news: Phase = {
  ...thin,
  title: 'Data due in 5s',
  note: 'Quotes can go stale. Consider reducing size or hedging.',
  speed: 0.86,
}
const shock = (dir: number): Phase => ({
  title: dir > 0 ? 'Upside surprise' : 'Downside surprise',
  note: 'Fast traders are sweeping stale prices. Watch your exposure.',
  bias: dir * 0.29,
  speed: 1.6,
  vol: 2.05,
  shock: dir,
})
function schedule(d: number, seed: number, duration: number): [number, Phase][] {
  const dir = seed % 2 ? 1 : -1,
    first = dir > 0 ? buyer : seller,
    other = dir > 0 ? seller : buyer
  const jumps = random(seed ^ 86738)
  const surprise = () => shock(jumps() > 0.5 ? 1 : -1)
  const events: [number, Phase][] =
    d === 0
      ? [
          [0, base],
          [25, first],
          [40, calm],
        ]
      : d === 1
        ? [
            [0, base],
            [10, first],
            [28, calm],
            [36, other],
            [54, first],
          ]
        : d === 2
          ? [
              [0, base],
              [10, news],
              [15, surprise()],
              [25, calm],
              [38, news],
              [43, surprise()],
              [56, thin],
              [68, news],
              [73, surprise()],
            ]
          : d === 3
            ? [
                [0, base],
                [12, first],
                [27, news],
                [32, surprise()],
                [43, calm],
                [51, other],
                [63, thin],
                [73, news],
                [78, surprise()],
                [90, first],
                [102, other],
              ]
            : [
                [0, base],
                [18, first],
                [37, news],
                [42, surprise()],
                [55, other],
                [70, calm],
              ]
  events.push([duration - 8, closing])
  return events
}
export class Market {
  config: Config
  spec: (typeof desks)[number]
  tick = 0
  duration: number
  mid: number
  future: number
  origin: number
  position = 0
  hedgePos = 0
  cash = 0
  trades: Fill[] = []
  commands: Command[] = []
  phases: [number, Phase][]
  phase = base
  phaseStart = 0
  bid: Order[] = []
  ask: Order[] = []
  spread = 6
  skew = 0
  size = 1
  pulled = false
  bidPx = 0
  askPx = 0
  block: Block | null = null
  message = ''
  until = 0
  accepted = 0
  passed = 0
  inactive = 0
  competitive = 0
  volume = 0
  quoteVolume = 0
  count = 0
  edge = 0
  carry = 0
  basis = 0
  costs = 0
  spreadCost = 0
  marked = 0
  markout = 0
  negative = 0
  markIndex = 0
  peak = 0
  drawdown = 0
  worst = 0
  riskArea = 0
  peakRisk = 0
  peakShares = 0
  lead = 0
  pressure = 0
  private impact = 0
  private intensity = 0
  private noise = 0
  private direction = 0
  private orderId = 0
  private rng: () => number
  private blockTicks: number[]
  private pending: { at: number; bid: number; ask: number; qty: number }[] = []
  private lastQuote = ''
  private recent = 0
  bars: Bar[] = []
  path: number[] = [0]
  inventory: number[] = [0]
  tape: { qty: number; tick: number; price: number }[] = []
  get risk() {
    return this.position + this.hedgePos
  }
  get pnl() {
    return this.cash + this.position * this.mid + this.hedgePos * this.future
  }
  get done() {
    return this.tick >= this.duration
  }
  get delay() {
    return this.config.latency ?? [1, 2, 3, 3, 2][this.config.desk]
  }
  get working() {
    return this.bid.some((o) => o.own) || this.ask.some((o) => o.own)
  }
  get plot(): Plot {
    return { bars: this.bars, mid: this.mid, bid: this.bidPx, ask: this.askPx, position: this.risk }
  }
  get components() {
    const active = clamp(this.quoteVolume / this.spec.goal, 0, 1)
    const profit = clamp(0.42 + this.pnl / (this.spec.target * 175), 0, 1)
    const safety = clamp(
      1 - (this.riskArea / Math.max(1, this.tick)) * 1.5 - this.drawdown / (this.spec.target * 300),
      0,
      1,
    )
    const quality = clamp(0.48 + this.markout / Math.max(1, this.marked) / 6, 0, 1)
    return {
      profit: 400 * profit,
      risk: 220 * safety,
      markout: 180 * quality,
      quotes: 200 * clamp(this.competitive / Math.max(1, this.tick) / 0.75, 0, 1),
      multiplier: Math.sqrt(active),
    }
  }
  get score() {
    const c = this.components
    return Math.round((c.profit + c.risk + c.markout + c.quotes) * c.multiplier)
  }
  constructor(config: Config) {
    this.config = { ...config }
    this.spec = desks[config.desk]
    this.rng = random(config.seed)
    this.duration = this.spec.duration * 10
    this.mid = this.origin = [10000, 6450, 17500, 12830, 9200][config.desk]
    this.future = this.mid
    this.phases = schedule(config.desk, config.seed, this.spec.duration)
    this.blockTicks = [[], [175, 428, 578], [89, 310, 642], [181, 467, 684, 975], [152, 493, 733]][
      config.desk
    ]
    if (!config.desk) this.spread = 10
    if (config.desk === 3) this.size = 2
    const seed = random(config.seed + 562)
    let p = this.mid
    for (let i = 0; i < 27; i++) {
      const last = p
      p += Math.round(seed() * 6 - 3)
      this.bars.unshift({
        o: p,
        c: last,
        h: Math.max(last, p) + seed() * 1.7,
        l: Math.min(last, p) - seed() * 1.7,
      })
    }
    this.restock(1, 3, 42)
    this.restock(-1, 3, 32)
    this.quote(true)
  }
  notify(message: string) {
    this.message = message
    this.until = this.tick + 21
  }
  act(a: Action) {
    if (this.done) return
    this.commands.push([this.tick, a])
    switch (a) {
      case 'widen':
        this.spread = Math.min(18, this.spread + 2)
        break
      case 'tighten':
        this.spread = Math.max(2, this.spread - 2)
        break
      case 'up':
        this.skew = Math.min(4, this.skew + 1)
        break
      case 'down':
        this.skew = Math.max(-4, this.skew - 1)
        break
      case 'center':
        this.skew = 0
        break
      case 'smaller':
        this.size = Math.max(0, this.size - 1)
        break
      case 'bigger':
        this.size = Math.min(sizes.length - 1, this.size + 1)
        break
      case 'pull':
        this.pulled = !this.pulled
        this.notify(this.pulled ? 'Cancel sent' : 'Quotes restarting')
        break
      case 'flat':
        this.liquidate(false)
        this.skew = 0
        break
      case 'hedge':
        this.hedge(-this.risk)
        break
      case 'pass':
        if (this.block) {
          this.passed++
          this.block = null
          this.notify('Block declined')
        }
        break
      case 'take':
        if (this.block) {
          if (Math.abs(this.position + this.block.qty) > this.spec.limit) {
            this.notify('Block exceeds stock limit')
            return
          }
          this.fill(this.block.qty, this.block.price, 'Block')
          this.accepted++
          this.block = null
          this.notify('Block executed')
        }
        break
    }
    this.quote()
  }
  // Displayed stock risk is hard capped. Index futures offset net exposure,
  // but do not release stock limit. Price-time priority applies within a side.
  private sort(side: 1 | -1) {
    ;(side === 1 ? this.bid : this.ask).sort((a, b) => side * (b.price - a.price) || a.id - b.id)
  }
  private restock(side: 1 | -1, half: number, depth: number) {
    const list = side === 1 ? this.bid : this.ask
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i],
        dist = side * (this.mid - o.price)
      if (!o.own && (dist < half || dist >= half + 5 || o.qty === 0)) list.splice(i, 1)
    }
    for (let j = 0; j < 5; j++) {
      const price = this.mid - side * (half + j)
      if (!list.some((o) => !o.own && o.price === price))
        list.push({
          price,
          qty: Math.max(5, Math.round((depth + 9 * j) / 5) * 5),
          id: this.orderId++,
          own: false,
        })
    }
    this.sort(side)
  }
  private quote(immediate = false) {
    // Passive limits stop one tick from the reference. Crossing the market
    // intentionally is a separate sweep action with a taker fee.
    const bid = Math.min(this.mid - 1, this.mid + this.skew - this.spread / 2)
    const ask = Math.max(this.mid + 1, this.mid + this.skew + this.spread / 2)
    const qty = this.pulled ? 0 : sizes[this.size],
      key = [bid, ask, qty].join()
    if (
      key !== this.lastQuote ||
      (!this.pending.length && (!this.bid.some((o) => o.own) || !this.ask.some((o) => o.own)) && qty)
    ) {
      this.pending.push({ at: this.tick + (immediate ? 0 : this.delay), bid, ask, qty })
      this.lastQuote = key
    }
    while (this.pending.length && this.pending[0].at <= this.tick) {
      const next = this.pending.shift()!
      for (const side of [1, -1] as const) {
        const book = side === 1 ? this.bid : this.ask
        const price = side === 1 ? next.bid : next.ask
        const existing = book.find((o) => o.own)
        if (existing && existing.price === price && existing.qty <= next.qty && next.qty === this.recent)
          continue
        if (existing) book.splice(book.indexOf(existing), 1)
        if (next.qty && side * (this.mid - price) > 0)
          book.push({ id: this.orderId++, price, qty: next.qty, own: true })
        this.sort(side)
      }
      this.recent = next.qty
    }
    this.bidPx = this.bid.find((o) => o.own)?.price ?? 0
    this.askPx = this.ask.find((o) => o.own)?.price ?? 0
  }
  private fill(qty: number, price: number, kind: Fill['kind']) {
    const index = kind === 'Index',
      ref = index ? this.future : this.mid
    const fee = Math.abs(qty) * (kind === 'Quote' ? 0.08 : kind === 'Block' ? 0.15 : 0.25)
    if (index) this.hedgePos += qty
    else this.position += qty
    this.cash -= qty * price + fee
    this.costs += fee
    if (kind === 'Quote' || kind === 'Block') {
      this.edge += (ref - price) * qty
      this.volume += Math.abs(qty)
      if (kind === 'Quote') {
        this.count++
        this.quoteVolume += Math.abs(qty)
      }
    } else this.spreadCost += (price - ref) * qty
    this.trades.push({ qty, price, kind, mid: ref, tick: this.tick })
    this.peakShares = Math.max(this.peakShares, Math.abs(this.position))
  }
  private hedge(qty: number) {
    if (!qty) return
    this.fill(qty, this.future + Math.sign(qty) * 1, 'Index')
    this.notify('Net exposure hedged via index')
  }
  sweepCost() {
    let left = Math.abs(this.position),
      cost = 0
    const side = this.position > 0 ? 1 : -1
    for (const o of side > 0 ? this.bid : this.ask) {
      if (o.own) continue
      const n = Math.min(o.qty, left)
      left -= n
      cost += Math.abs(this.mid - o.price) * n
    }
    return cost + left * 10 + Math.abs(this.position) * 0.25 + Math.abs(this.hedgePos) * 1.25
  }
  private liquidate(close: boolean) {
    const side = this.position > 0 ? 1 : -1
    let left = Math.abs(this.position)
    const book = side > 0 ? this.bid : this.ask
    const qty = left
    let total = 0
    for (const o of book) {
      if (o.own || !left) continue
      const n = Math.min(left, o.qty)
      total += o.price * n
      left -= n
      o.qty -= n
    }
    if (qty)
      this.fill(-side * qty, (total + (this.mid - side * 10) * left) / qty, close ? 'Close' : 'Sweep')
    if (this.hedgePos) this.hedge(-this.hedgePos)
    if (!close) this.notify('Stock and index flattened')
  }
  ahead(side: Order[]) {
    const i = side.findIndex((o) => o.own)
    return i < 0 ? null : sum(side.slice(0, i))
  }
  private match(side: 1 | -1, qty: number, limit: number) {
    const book = side === 1 ? this.bid : this.ask
    let last = 0,
      filled = 0
    for (const o of book) {
      if (!qty || side * (this.mid - o.price) > limit) break
      const room = this.spec.limit - side * this.position
      const n = Math.min(qty, o.qty, o.own ? room : Infinity)
      if (n <= 0) continue
      qty -= n
      o.qty -= n
      filled += n
      last = o.price
      if (o.own) this.fill(side * n, o.price, 'Quote')
    }
    for (let i = book.length - 1; i >= 0; i--) if (!book[i].qty) book.splice(i, 1)
    if (filled) {
      this.pressure -= side * filled
      this.tape.unshift({ tick: this.tick, qty: -side * filled, price: last })
      this.tape.length = Math.min(7, this.tape.length)
    }
  }
  step() {
    if (this.done) return
    this.tick++
    // Draw a fixed count per step so quote changes never alter the tape seed.
    const r = this.rng,
      d = this.config.desk
    const [arrive, sign, mag, move, jump, info, depth, wide, noise, limit, block, dir] = Array.from(
      { length: 12 },
      () => r(),
    )
    const phase = this.phases.find(([t]) => t * 10 === this.tick)
    if (phase) {
      this.phase = phase[1]
      this.phaseStart = this.tick
    }
    const vol = (this.config.vol ?? [0.46, 0.78, 1.15, 1.03, 1][d]) * this.phase.vol
    const chance = (this.config.flow ?? [0.19, 0.26, 0.265, 0.265, 0.28][d]) * this.phase.speed
    const informed = info < Math.min(0.38, 0.16 * vol)
    const bias = this.phase.bias
    this.pressure *= 0.934
    this.intensity *= 0.8
    const shock = phase?.[1].shock ?? 0
    const drift =
      move < Math.min(0.58, 0.128 * vol)
        ? (jump < 0.5 + bias * 0.31 + this.direction * 0.05 ? 1 : -1) * Math.ceil(1.15 * vol * mag)
        : 0
    const change = shock * (17 + Math.round(12 * jump)) + drift + this.impact
    this.impact = 0
    // Fast participants can lift a stale order just before the public mark.
    if ((informed && change) || shock)
      this.match(change > 0 ? -1 : 1, shock ? 385 : 80, Math.abs(change) + 1)
    const prior = this.mid,
      prevIndex = this.future
    this.mid += change
    this.noise = clamp(
      this.noise +
        (noise < 0.07 ? 1 : noise > 0.93 ? -1 : 0) -
        Math.sign(this.noise) * (block < 0.12 ? 1 : 0),
      -8,
      8,
    )
    const upcoming = this.phases.find(([t, p]) => p.shock && t * 10 > this.tick && t * 10 - this.tick <= 19)
    this.lead = upcoming
      ? Math.round((upcoming[1].shock ?? 0) * (20 - (upcoming[0] * 10 - this.tick)) * 0.56)
      : 0
    this.future = this.mid + this.noise + this.lead
    this.carry += this.position * (this.mid - prior)
    this.basis += this.hedgePos * (this.future - prevIndex)
    this.direction = change ? Math.sign(change) : this.direction * 0.95
    if (this.tick % 6 === 1 || change) {
      const width = clamp(Math.round(2 + vol * 0.85 + (wide - 0.46) * 1.9), 2, 6)
      this.restock(1, width, 20 + 60 * depth)
      this.restock(-1, width, 80 - 60 * depth)
    }
    // Apply arriving replacements after fast participants get a chance to trade.
    this.quote()
    if (arrive < chance + this.intensity) {
      const side = sign < 0.5 + bias ? -1 : 1
      const qty = (1 + Math.floor(Math.pow(mag, 2) * 6)) * 25
      this.match(side, qty, Math.ceil(vol) + 2 + Math.floor(limit * 4))
      this.intensity += 0.051
      if (informed) this.impact = -side * Math.ceil((1.15 + mag * 1.93) * Math.min(1.48, vol))
    }
    for (const side of [1, -1] as const) {
      const list = side === 1 ? this.bid : this.ask
      const i = list.findIndex((o) => o.own)
      if (i >= 0 && (side * (this.mid - list[i].price) <= 0 || side * this.position >= this.spec.limit))
        list.splice(i, 1)
    }
    this.quote()
    if (this.bidPx && this.askPx) {
      if (this.bidPx >= this.mid - 4 && this.askPx <= this.mid + 4) this.competitive++
    } else this.inactive++
    if (this.blockTicks.includes(this.tick)) {
      const side = dir > 0.5 ? 1 : -1
      this.block = {
        qty: side * (block < 0.48 ? 150 : 250),
        price: this.mid - side * (3 + Math.round(mag * 4)),
        until: this.tick + 80,
      }
    }
    if (this.block && this.tick >= this.block.until) {
      this.passed++
      this.block = null
      this.notify('Block expired')
    }
    if (this.tick % 10 === 1) {
      this.bars.push({ o: prior, c: this.mid, h: prior, l: prior, volume: 0 })
      this.bars.shift()
    }
    const b = this.bars[this.bars.length - 1]
    if (this.tape[0]?.tick === this.tick)
      b.volume =
        (b.volume ?? 0) +
        this.tape.filter((t) => t.tick === this.tick).reduce((v, t) => v + Math.abs(t.qty), 0)
    b.c = this.mid
    b.h = Math.max(b.h, this.mid)
    b.l = Math.min(b.l, this.mid)
    while (this.markIndex < this.trades.length && this.trades[this.markIndex].tick <= this.tick - 20) {
      const trade = this.trades[this.markIndex++]
      if (trade.kind !== 'Quote') continue
      trade.mark = (this.mid - trade.price) * trade.qty
      this.marked += Math.abs(trade.qty)
      this.markout += trade.mark
      if (trade.mark < 0) this.negative += Math.abs(trade.qty)
    }
    if (this.done) {
      this.liquidate(true)
      this.bid = this.bid.filter((o) => !o.own)
      this.ask = this.ask.filter((o) => !o.own)
      this.bidPx = this.askPx = 0
    }
    this.peak = Math.max(this.peak, this.pnl)
    this.drawdown = Math.max(this.drawdown, this.peak - this.pnl)
    this.worst = Math.min(this.worst, this.pnl)
    this.peakRisk = Math.max(this.peakRisk, Math.abs(this.risk))
    this.riskArea += Math.abs(this.risk) / this.spec.limit
    if (this.tick % 5 === 0) {
      this.path.push(this.pnl)
      this.inventory.push(this.risk)
    }
  }
}
export function simulate(record: RecordRun, end = Infinity) {
  const market = new Market(record.config)
  let n = 0
  while (!market.done && market.tick < end) {
    while (record.orders[n]?.[0] === market.tick) market.act(record.orders[n++][1])
    market.step()
  }
  return market
}
