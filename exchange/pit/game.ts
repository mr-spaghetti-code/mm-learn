import { random } from '../random'

// Prices are dollars per contract. A quote is firm for exactly three clients.
export const tick = 0.5
export const radius = 10
export const carryRate = 0.1
export const accuracy = 0.8
export type Product = 'Sum' | 'Call' | 'Digital'
export const products: Product[] = ['Sum', 'Call', 'Digital']
export interface Quote {
  bid: number
  ask: number
  size: number
}
export type Print = -1 | 0 | 1 // from the dealer's perspective
export interface Terms {
  product: Product
  strike: number
}
export interface Flow {
  informed: number
  buyers: number
  mid: number
}
export interface Client {
  informed: boolean
  buyer: boolean
  distance: number
}
export interface Burst {
  flow: Flow
  clients: Client[]
}
export interface Hand {
  terms: Terms
  cards: number[]
  high: boolean
  value: number
  bursts: Burst[]
}
export interface Bucket {
  value: number
  p: number
}
export interface Turn {
  quote: Quote
  fills: Print[]
  before: number
  net: number
  fee: number
  cash: number
  profit: number
  fair: number
  model: Bucket[]
  edge: number
  best: Quote
  bestEdge: number
}
export const ranks = Array.from({ length: 10 }, (_, i) => i + 1)
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)
export const average = (a: Bucket[]) => sum(a.map((x) => x.p * x.value))
export function payoff(terms: Terms, cards: number[]) {
  const s = sum(cards)
  if (terms.product === 'Sum') return s
  if (terms.product === 'Call') return 10 + Math.max(0, s - terms.strike)
  return s >= terms.strike ? 20 : 10
}

// Enumerate ordered completions. The last card matters separately because of the wire.
// Observations are just dealer fills or passes. A pass is evidence too.
export function distribution(
  terms: Terms,
  visible: number[],
  high?: boolean,
  prior: { flow: Flow; turn: Turn }[] = [],
): Bucket[] {
  const tally = new Map<number, number>()
  const cards = visible.slice()
  function deal() {
    if (cards.length === 5) {
      const v = payoff(terms, cards)
      const weight = high === undefined ? 1 : cards[4] > 5 === high ? accuracy : 1 - accuracy
      tally.set(v, (tally.get(v) ?? 0) + weight)
      return
    }
    for (const card of ranks)
      if (!cards.includes(card)) {
        cards.push(card)
        deal()
        cards.pop()
      }
  }
  deal()
  for (const { flow, turn } of prior) {
    for (const [value, w] of tally) {
      const [buy, sell] = odds(flow, turn.quote, value)
      let mass = w
      for (const f of turn.fills) mass *= f === 1 ? buy : f === -1 ? sell : Math.max(0, 1 - buy - sell)
      tally.set(value, mass)
    }
  }
  const total = sum([...tally.values()])
  if (!total) throw Error('Impossible history')
  return [...tally]
    .filter(([, n]) => n > 0)
    .map(([value, n]) => ({ value, p: n / total }))
    .sort((a, b) => a.value - b.value)
}
export function posterior(h: Hand, turns: Turn[], useWire = true) {
  return distribution(
    h.terms,
    h.cards.slice(0, 2 + turns.length),
    useWire ? h.high : undefined,
    turns.map((turn, i) => ({ turn, flow: h.bursts[i].flow })),
  )
}

export function deal(seed: number): Hand[] {
  // Mix neighbouring daily seeds before Fisher-Yates so early cards vary.
  const r = random(Math.imul(seed ^ 0x5151, 0x9e3779b1))
  for (let n = 0; n < 9; n++) r()
  return products.map((product, hand) => {
    const deck = ranks.slice()
    for (let i = 9; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    const cards = deck.slice(0, 5)
    const start = cards[0] + cards[1]
    const strike = Math.round(start + (3 * (55 - start)) / 8)
    const terms = { product, strike }
    const high = r() < accuracy ? cards[4] > 5 : cards[4] <= 5
    const bursts = Array.from({ length: 3 }, (_, n) => {
      const mid = tick * Math.round(average(distribution(terms, cards.slice(0, 2 + n))) / tick)
      const informed = [0.1, 0.25, 0.4][(Math.floor(r() * 3) + hand) % 3]
      const buyers = [0.3, 0.5, 0.7][Math.floor(r() * 3)]
      const clients = Array.from({ length: 3 }, () => ({
        informed: r() < informed,
        buyer: r() < buyers,
        distance: tick * (1 + Math.floor(r() * 8)),
      }))
      return { flow: { mid, informed, buyers }, clients }
    })
    return { terms, cards, high, value: payoff(terms, cards), bursts }
  })
}

export function execute(burst: Burst, q: Quote, value: number): Print[] {
  return burst.clients.map((c) => {
    if (c.informed) return value < q.bid ? 1 : value > q.ask ? -1 : 0
    if (c.buyer) return q.ask <= burst.flow.mid + c.distance ? -1 : 0
    return q.bid >= burst.flow.mid - c.distance ? 1 : 0
  })
}
const acceptance = (distance: number) => Math.min(1, Math.max(0, (9 - Math.ceil(distance / tick)) / 8))
export function odds(flow: Flow, q: Quote, value: number) {
  const { informed, mid, buyers } = flow
  const buy = (1 - informed) * (1 - buyers) * acceptance(mid - q.bid) + (value < q.bid ? informed : 0)
  const sell = (1 - informed) * buyers * acceptance(q.ask - mid) + (value > q.ask ? informed : 0)
  return [buy, sell] as const
}

// Given the payout, the three client decisions are independent. Integrate the
// SECOND moment of the position before averaging over possible payouts.
export function evaluate(model: Bucket[], flow: Flow, q: Quote, inventory: number) {
  let bidChance = 0,
    askChance = 0,
    bidMark = 0,
    askMark = 0,
    fee = 0
  for (const { value, p } of model) {
    const [buy, sell] = odds(flow, q, value)
    bidChance += p * buy
    askChance += p * sell
    bidMark += p * buy * value
    askMark += p * sell * value
    const mean = buy - sell
    const variance = buy + sell - mean ** 2
    fee += p * carryRate * ((inventory + 3 * q.size * mean) ** 2 + 3 * q.size ** 2 * variance)
  }
  const gross = 3 * q.size * (bidMark - q.bid * bidChance + q.ask * askChance - askMark)
  return {
    edge: gross - fee,
    gross,
    fee,
    bidChance,
    askChance,
    ifBought: bidChance ? bidMark / bidChance : null,
    ifSold: askChance ? askMark / askChance : null,
  }
}
export function grid(model: Bucket[], flow: Flow, size: number, inventory: number) {
  const values: { quote: Quote; edge: number }[] = []
  for (let b = -radius; b < radius; b++) {
    for (let a = b + 1; a <= radius; a++) {
      const quote = { bid: flow.mid + tick * b, ask: flow.mid + tick * a, size }
      values.push({ quote, edge: evaluate(model, flow, quote, inventory).edge })
    }
  }
  return values
}
export function optimum(model: Bucket[], flow: Flow, size: number, inventory: number) {
  return grid(model, flow, size, inventory).reduce((a, b) => (b.edge > a.edge + 1e-9 ? b : a))
}
export const initialQuote = (flow: Flow): Quote => ({ bid: flow.mid - 2, ask: flow.mid + 2, size: 1 })
export const doubled = (turns: Turn[]) => turns.some((t) => t.quote.size === 2)
export const position = (turns: Turn[]) => turns.at(-1)?.net ?? 0
export const total = (turns: Turn[]) => sum(turns.map((t) => t.profit))
export const expected = (turns: Turn[]) => sum(turns.map((t) => t.edge))
export const missed = (turns: Turn[]) => sum(turns.map((t) => Math.max(0, t.bestEdge - t.edge)))
export function valid(flow: Flow, q: Quote, used: boolean) {
  return (
    (q.size === 1 || (!used && q.size === 2)) &&
    Number.isInteger(q.bid / tick) &&
    Number.isInteger(q.ask / tick) &&
    q.bid >= flow.mid - tick * radius &&
    q.ask <= flow.mid + tick * radius &&
    q.bid < q.ask
  )
}
export function settle(burst: Burst, q: Quote, value: number, before: number) {
  const fills = execute(burst, q, value)
  const net = before + sum(fills) * q.size
  const fee = carryRate * net ** 2
  const cash = sum(fills.map((f) => -q.size * f * (f === 1 ? q.bid : q.ask))) - fee
  const profit = cash + (net - before) * value
  return { fills, before, net, fee, cash, profit }
}
export function trade(h: Hand, turns: Turn[], quote: Quote): Turn {
  const burst = h.bursts[turns.length]
  if (!burst || !valid(burst.flow, quote, doubled(turns))) throw Error('Invalid quote')
  const before = position(turns)
  const model = posterior(h, turns)
  const best = optimum(model, burst.flow, quote.size, before)
  return {
    quote: { ...quote },
    ...settle(burst, quote, h.value, before),
    fair: average(model),
    model,
    edge: evaluate(model, burst.flow, quote, before).edge,
    best: best.quote,
    bestEdge: best.edge,
  }
}

// Vector is a systematic dealer. It uses the board and its own tape, but has
// no wire feed and cannot see the player's actions or any unrevealed cards.
export function vector(h: Hand, turns: Turn[]): Quote {
  const model = posterior(h, turns, false),
    flow = h.bursts[turns.length].flow
  const base = optimum(model, flow, 1, position(turns))
  if (!doubled(turns)) {
    const large = optimum(model, flow, 2, position(turns))
    if (large.edge - base.edge > (turns.length === 2 ? 0 : 1.15)) return large.quote
  }
  return base.quote
}

export interface Match {
  seed: number
  blitz: boolean
  quotes: Quote[]
}
export function encodeMatch(m: Match) {
  const hands = deal(m.seed)
  const moves = m.quotes
    .map((q, i) => {
      const mid = hands[Math.floor(i / 3)].bursts[i % 3].flow.mid
      return [(q.bid - mid) / tick + radius, (q.ask - mid) / tick + radius, q.size]
        .map((n) => n.toString(36))
        .join('')
    })
    .join('')
  return m.seed.toString(36) + '-' + (m.blitz ? 'b' : 's') + moves
}
export function decodeMatch(code: string): Match {
  if (!/^[a-z0-9]{1,6}-[bs]([a-k0-9]{2}[12]){0,9}$/.test(code)) throw Error('Invalid challenge')
  const [id, log] = code.split('-'),
    seed = parseInt(id, 36)
  const hands = deal(seed),
    quotes: Quote[] = []
  for (let i = 1; i < log.length; i += 3) {
    const n = quotes.length,
      flow = hands[Math.floor(n / 3)].bursts[n % 3].flow
    const price = (s: string) => flow.mid + (parseInt(s, 36) - radius) * tick
    const q = { bid: price(log[i]), ask: price(log[i + 1]), size: Number(log[i + 2]) }
    if (
      !valid(
        flow,
        q,
        quotes.slice(n - (n % 3)).some((v) => v.size === 2),
      )
    )
      throw Error('Invalid quote')
    quotes.push(q)
  }
  return { seed, blitz: log[0] === 'b', quotes }
}
export function play(hands: Hand[], quotes?: Quote[]) {
  return hands.map((h, i) => {
    const turns: Turn[] = []
    for (let n = 0; n < 3; n++) turns.push(trade(h, turns, quotes ? quotes[i * 3 + n] : vector(h, turns)))
    return turns
  })
}

// Resolve all 27 side sequences for each possible payout. Split a mass at
// the 5% boundary rather than treating the last entire atom as tail loss.
export function risk(model: Bucket[], flow: Flow, q: Quote, inventory: number) {
  const outcomes: { p: number; net: number }[] = []
  for (const { value, p } of model) {
    const [buy, sell] = odds(flow, q, value)
    const choices = [buy, sell, Math.max(0, 1 - buy - sell)]
    for (let n = 0; n < 27; n++) {
      let weight = p,
        exposure = inventory,
        net = 0
      for (let k = 0; k < 3; k++) {
        const side = Math.floor(n / 3 ** k) % 3
        weight *= choices[side]
        if (side === 2) continue
        const qty = q.size * (side === 0 ? 1 : -1)
        exposure += qty
        net += qty * (value - (side === 0 ? q.bid : q.ask))
      }
      if (weight > 0) outcomes.push({ p: weight, net: net - carryRate * exposure ** 2 })
    }
  }
  outcomes.sort((a, b) => a.net - b.net)
  let remaining = 0.05,
    low = 0,
    negative = 0,
    mean = 0
  for (const item of outcomes) {
    const slice = Math.min(item.p, remaining)
    low += slice * item.net
    remaining -= slice
    if (item.net < -0.00001) negative += item.p
    mean += item.net * item.p
  }
  return { tail: low / 0.05, negative, mean }
}
