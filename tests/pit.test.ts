import test from 'node:test'
import assert from 'node:assert/strict'
import {
  average,
  deal,
  decodeMatch,
  distribution,
  encodeMatch,
  evaluate,
  execute,
  grid,
  missed,
  odds,
  payoff,
  play,
  posterior,
  risk,
  settle,
  total,
  trade,
  valid,
  vector,
  type Flow,
  type Turn,
} from '../exchange/pit/game'

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, `expected ${a} ≈ ${b}`)
const flow: Flow = { mid: 20, buyers: 0.7, informed: 0.25 }
const q = { bid: 18, ask: 22, size: 1 }
test('every hand draws five without replacement and settles the advertised contract', () => {
  for (let i = 0; i < 32; i++) {
    const hands = deal(i)
    assert.deepEqual(hands, deal(i))
    for (const h of hands) {
      assert.equal(new Set(h.cards).size, 5)
      assert(h.cards.every((c) => c >= 1 && c <= 10))
      const s = h.cards.reduce((a, b) => a + b)
      const k = h.terms.strike
      assert.equal(
        h.value,
        h.terms.product === 'Sum'
          ? s
          : h.terms.product === 'Call'
            ? 10 + Math.max(s - k, 0)
            : s >= k
              ? 20
              : 10,
      )
    }
  }
  assert.equal(payoff({ product: 'Digital', strike: 15 }, [1, 2, 3, 4, 5]), 20)
})
test('private signal is a likelihood, not an unconditional posterior', () => {
  const t = { product: 'Sum' as const, strike: 28 }
  near(average(distribution(t, [1, 2])), 3 + (3 * 52) / 8)
  const bucket = distribution(t, [1, 2, 3, 4], true)
  near(bucket.find((x) => x.value === 15)!.p, 1 / 21)
  near(bucket.find((x) => x.value === 20)!.p, 4 / 21)
})
test('liquidity limits include ties, informed clients only trade a strict edge', () => {
  const burst = {
    flow,
    clients: [
      { informed: true, buyer: false, distance: 0 },
      { informed: false, buyer: true, distance: 2 },
      { informed: false, buyer: false, distance: 1.5 },
    ],
  }
  assert.deepEqual(execute(burst, q, 22), [0, -1, 0])
  assert.deepEqual(execute(burst, q, 17), [1, -1, 0])
  const [b, s] = odds(flow, q, 23)
  near(b, (0.75 * 0.3 * 5) / 8)
  near(s, 0.25 + (0.75 * 0.7 * 5) / 8)
  const result = settle(burst, { ...q, size: 2 }, 23, -1)
  assert.equal(result.net, -5)
  near(result.profit, -6.5)
})
test('exact enumeration matches the closed form EV including inventory charges', () => {
  const model = [
    { value: 15, p: 0.25 },
    { value: 19, p: 0.3 },
    { value: 22, p: 0.2 },
    { value: 27, p: 0.25 },
  ]
  for (const size of [1, 2]) {
    const values = grid(model, flow, size, 2)
    assert.equal(values.length, 210)
    for (const { quote, edge } of values) {
      assert(valid(flow, quote, false))
      const r = risk(model, flow, quote, 2)
      near(r.mean, edge)
      assert(r.negative >= 0 && r.negative <= 1.00001)
      assert(r.tail <= r.mean + 1e-8)
    }
  }
  const r = risk([{ value: 17, p: 1 }], { ...flow, informed: 1 }, q, 0)
  near(r.negative, 1)
  near(r.tail, -3.9)
})
test('hidden cards and identities cannot leak into scans or rival prices', () => {
  for (const h of deal(31234)) {
    const previous: Turn[] = []
    for (let i = 0; i < 3; i++) {
      const copy = structuredClone(h)
      copy.cards = copy.cards.slice(0, i + 2)
      copy.value = NaN
      for (const b of copy.bursts) b.clients = []
      assert.deepEqual(posterior(h, previous), posterior(copy, previous))
      copy.high = !h.high
      assert.deepEqual(vector(h, previous), vector(copy, previous))
      const quote = vector(h, previous)
      const t = trade(h, previous, quote)
      near(evaluate(t.model, h.bursts[i].flow, quote, t.before).edge, t.edge)
      previous.push(t)
    }
  }
})
test('passes have information and the last card is never double-counted', () => {
  const h = deal(23)[0]
  const burst = h.bursts[0],
    mid = burst.flow.mid
  burst.flow.informed = 0.4
  const quote = { bid: mid - 2, ask: mid + 2, size: 1 }
  const t = trade(h, [], quote)
  t.fills = [0, 0, 0]
  const next = posterior(h, [t])
  const before = distribution(h.terms, h.cards.slice(0, 3), h.high)
  const weights = before.map(({ value, p }) => {
    const [b, s] = odds(burst.flow, quote, value)
    return p * (1 - b - s) ** 3
  })
  assert.notDeepEqual(before, next)
  next.forEach((b, i) => near(b.p, weights[i] / weights.reduce((a, b) => a + b)))
})
test('shared matches reproduce all nine quotes, balances and the price review', () => {
  for (let seed = 55; seed < 70; seed++) {
    const hands = deal(seed),
      series = play(hands)
    const match = { seed, blitz: seed % 2 === 0, quotes: series.flat().map((t) => t.quote) }
    const decoded = decodeMatch(encodeMatch(match))
    assert.deepEqual(decoded, match)
    assert.deepEqual(play(deal(decoded.seed), decoded.quotes), series)
    series.forEach((ts, i) => {
      assert(ts.filter((t) => t.quote.size === 2).length <= 1)
      assert(missed(ts) >= 0)
      near(total(ts), ts.reduce((a, t) => a + t.cash, 0) + ts[2].net * hands[i].value)
    })
  }
})
test('rejects crossing quotes, invalid encodings and a second size boost', () => {
  for (const bad of ['4-bz21', '6-t', '1234567-s', '8-sa21', '4-saa2', '4-s8c28c2'])
    assert.throws(() => decodeMatch(bad))
  assert(!valid(flow, { bid: 18, ask: 21.1, size: 1 }, false))
  assert(!valid(flow, { ...q, size: 2 }, true))
})
