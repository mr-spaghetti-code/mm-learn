import test from 'node:test'
import assert from 'node:assert/strict'
import { average, distribution, initialQuote, grid, trade, valid, type Turn } from '../exchange/pit/game'
import { practiceHand, goal, reading, answerFeedback, stages, lessonRounds } from '../exchange/pit/lesson'

test('guided hand starts from public fair, and includes no hidden information in live feedback', () => {
  const h = practiceHand()
  const { flow } = h.bursts[0]
  assert.equal(flow.mid, 27.5)
  assert.equal(answerFeedback('price', 1), '')
  assert.equal(answerFeedback('flow', 2), '')
  assert.ok(answerFeedback('flow', 0))
  assert.ok(answerFeedback('price', 2))
  const turns: Turn[] = []
  for (const q of [
    { bid: 25.5, ask: 31, size: 1 },
    { bid: 27.5, ask: 33, size: 1 },
    { bid: 26, ask: 31, size: 2 },
  ]) {
    const visible = structuredClone(h)
    visible.cards.length = turns.length + 2
    visible.value = NaN
    for (const b of visible.bursts) b.clients = []
    assert.deepEqual(reading(visible, turns, q), reading(h, turns, q))
    turns.push(trade(h, turns, q))
  }
  assert.deepEqual(
    stages.map((s) => lessonRounds[s]),
    [0, 0, 0, 1, 1, 2, 3],
  )
})

test('every allowed combination of guided quotes teaches adverse selection and a buyback', () => {
  const h = practiceHand()
  const prices = h.bursts.map(({ flow }, i) =>
    grid(distribution(h.terms, h.cards.slice(0, i + 2)), flow, 1, 0).map((x) => x.quote),
  )
  const start = reading(h, [], initialQuote(h.bursts[0].flow))
  assert(start.fair > 27.5 && start.current.ifSold! > 29.5)
  const asks = prices[0].filter((q) => goal('ask', q) === 'quote')
  const covers = prices[1].filter((q) => goal('cover', q) === 'quote')
  assert.equal(asks.length, 2)
  assert.equal(covers.length, 4)
  for (const q of asks) {
    assert.notEqual(goal('ask', { ...q, size: 2 }), 'quote')
    const t = trade(h, [], q)
    assert.deepEqual(t.fills, [-1, 0, -1])
    assert.equal(t.net, -2)
    assert.equal(t.fee, 0.4)
    assert(t.edge > start.current.edge)
    const afterBuy = average(
      distribution(h.terms, h.cards.slice(0, 3), h.high, [
        { flow: h.bursts[0].flow, turn: { ...t, fills: [-1] } },
      ]),
    )
    const afterPass = average(
      distribution(h.terms, h.cards.slice(0, 3), h.high, [
        { flow: h.bursts[0].flow, turn: { ...t, fills: [-1, 0] } },
      ]),
    )
    assert(afterPass < afterBuy)
    for (const next of covers) {
      const info = reading(h, [t], next)
      assert(info.fair > info.beforeFlow)
      assert(info.current.bidChance > info.opening.bidChance)
      assert(info.current.askChance < info.opening.askChance)
      assert(info.current.edge > info.opening.edge)
      const u = trade(h, [t], next)
      assert.deepEqual(u.fills, [1, 0, 1])
      assert.equal(u.net, 0)
      assert(Math.abs(t.profit + u.profit - (2 * (q.ask - next.bid) - 0.4)) < 1e-6)
      for (const small of prices[2]) {
        const large = { ...small, size: 2 }
        assert(valid(h.bursts[2].flow, large, false))
        assert.equal(goal('free', small), 'quote')
        assert.equal(goal('free', large), 'quote')
        const live = reading(h, [t, u], large)
        assert.equal(live.current.fee, live.single.fee * 4)
        assert.equal(live.current.edge, trade(h, [t, u], large).edge)
      }
    }
  }
})
