import test from 'node:test'
import assert from 'node:assert/strict'
import {
  average,
  distribution,
  grid,
  initialQuote,
  odds,
  payoff,
  posterior,
  trade,
  type Turn,
} from '../exchange/pit/game'
import {
  goal,
  instruction,
  practiceHand,
  lastCards,
  reading,
  questions,
  answerFeedback,
  fixedSide,
} from '../exchange/pit/lesson'

const near = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-8, `${x} vs ${y}`)
for (const product of ['Call', 'Digital'] as const) {
  const call = product === 'Call'
  const h = practiceHand(product)
  const allowed = (n: number) =>
    grid(distribution(h.terms, h.cards.slice(0, n + 2)), h.bursts[n].flow, 1, 0).map((c) => c.quote)

  test(product + ' public prices, tie at strike and quiz answers match the deal', () => {
    near(payoff(h.terms, [28]), call ? 10 : 20)
    near(payoff(h.terms, [27]), 10)
    near(payoff(h.terms, [29]), call ? 11 : 20)
    assert.equal(h.value, call ? 13 : 20)
    const pub = [0, 1, 2].map((n) => distribution(h.terms, h.cards.slice(0, 2 + n)))
    near(average(pub[0]), call ? 10 + 85 / 56 : 15)
    near(average(pub[1]), call ? 10 + 4 / 21 : 10 + (10 * 15) / 21)
    near(average(pub[2]), call ? 10 + 4 / 6 : 15)
    const correct = (stage: 'price' | 'flow') =>
      questions[product][stage].answers.filter((_, i) => !answerFeedback(stage, i, product))
    assert.deepEqual(correct('price'), [call ? '$12' : '$15'])
    assert.deepEqual(correct('flow'), [call ? '9 + 10' : '8'])
  })

  test(product + ' price hints recover from every reachable quote without crossing', () => {
    for (const n of [0, 1]) {
      const stage = n === 0 ? 'ask' : 'cover'
      const fixed = fixedSide(product, stage)
      const open = initialQuote(h.bursts[n].flow)
      for (const price of allowed(n)) {
        if (fixed && price[fixed] !== open[fixed]) continue
        const q = { ...price }
        for (let step = 0; step < 42; step++) {
          const move = instruction(stage, q, product)
          if (!move) break
          assert.notEqual(move.side, fixed)
          q[move.side] += move.down ? -0.5 : 0.5
          assert.ok(q.bid < q.ask)
        }
        assert.equal(goal(stage, q, product), 'quote')
      }
    }
  })

  test(product + ' order evidence, last-card probabilities and coaching agree on every guided path', () => {
    const asks = allowed(0).filter((q) => goal('ask', q, product) === 'quote')
    const covers = allowed(1).filter((q) => goal('cover', q, product) === 'quote')
    assert.equal(asks.length, 2)
    assert.equal(covers.length, 2)
    for (const first of asks)
      for (const second of covers) {
        const t = trade(h, [], first)
        const u = trade(h, [t], second)
        assert.deepEqual(t.fills, call ? [1, 0, 1] : [0, -1, 0])
        assert.deepEqual(u.fills, call ? [-1, 0, -1] : [0, 1, 0])
        assert.equal(u.net, 0)
        for (const [n, q] of [first, second].entries()) {
          const prev: Turn[] = n ? [t] : []
          const info = reading(h, prev, q)
          assert(info.current.edge > info.opening.edge)
          const hidden = structuredClone(h)
          hidden.cards.length = 2 + n
          hidden.value = NaN
          hidden.bursts.forEach((b) => (b.clients = []))
          assert.deepEqual(info, reading(hidden, prev, q))
        }
        const prior = [t, u]
        const truncated = structuredClone(h)
        truncated.cards.length = 4
        truncated.value = NaN
        truncated.bursts.forEach((b) => (b.clients = []))
        const possible = lastCards(truncated, prior)
        assert.deepEqual(possible, lastCards(h, prior))
        assert.equal(possible.length, 6)
        const weights = possible.map(({ rank, value }) => {
          assert(!truncated.cards.includes(rank))
          assert.equal(value, payoff(h.terms, [...truncated.cards, rank]))
          let weight = rank > 5 === h.high ? 0.8 : 0.2
          prior.forEach((t, i) => {
            const [b, s] = odds(h.bursts[i].flow, t.quote, value)
            for (const f of t.fills) weight *= f === 1 ? b : f === -1 ? s : 1 - b - s
          })
          return weight
        })
        possible.forEach((c, i) => near(c.p, weights[i] / weights.reduce((a, b) => a + b)))
        const model = posterior(h, prior)
        near(average(possible), average(model))
        assert(
          call ? t.fair > u.fair && u.fair < average(model) : t.fair < u.fair && u.fair > average(model),
        )
        for (const size of [1, 2]) {
          const choices = grid(model, h.bursts[2].flow, size, 0)
          assert.equal(choices.length, 210)
          for (const { quote, edge } of choices) {
            assert.equal(goal('free', quote, product), 'quote')
            const { current } = reading(h, prior, quote)
            near(current.edge, edge)
            if (!call && (current.askChance || current.bidChance)) assert(edge < 0)
          }
          const best = choices.reduce((a, b) => (b.edge > a.edge ? b : a))
          assert.equal(best.quote.ask, call ? 13 : 20)
          if (!call) near(best.edge, 0)
        }
      }
  })
}
