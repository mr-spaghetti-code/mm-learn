import test from 'node:test'
import assert from 'node:assert/strict'
import { Market, actions, simulate } from '../exchange/engine'
import { encode, decode } from '../exchange/replay'

test('market orders walk prices, use FIFO and leave a partial fill', () => {
  const m = new Market({ desk: 1, seed: 0 })
  assert.equal(m.ahead(m.bid), 40)
  m['match'](1, 55, 3)
  assert.equal(m.position, 15)
  assert.equal(m.ahead(m.bid), 0)
  assert.equal(m.bid[0].qty, 35)
  assert.equal(m.trades[0].price, m.mid - 3)
})
test('cancels are delayed and resumption loses time priority', () => {
  const m = new Market({ desk: 1, seed: 2 })
  m.act('pull')
  assert(m.working)
  m.step()
  assert(m.working)
  m.step()
  assert(!m.working)
  m.act('pull')
  m.step()
  m.step()
  assert(m.working)
})
test('the hedge offsets risk without changing stock and flattening crosses the book', () => {
  const m = new Market({ desk: 1, seed: 1 })
  m['match'](1, 90, 4)
  assert.equal(m.position, 50)
  m.act('hedge')
  assert.equal(m.position, 50)
  assert.equal(m.risk, 0)
  const estimate = m.sweepCost(),
    before = m.pnl
  m.act('flat')
  assert.equal(m.position, 0)
  assert.equal(m.hedgePos, 0)
  assert(Math.abs(before - m.pnl - estimate) < 0.001)
})
test('seeded market path is independent of player actions', () => {
  const a = new Market({ desk: 3, seed: 479 }),
    b = new Market(a.config)
  while (!a.done) {
    if (a.tick % 13 === 0) a.act(actions[(a.tick / 13) % actions.length])
    a.step()
    b.step()
    assert.equal(a.mid, b.mid)
    assert.equal(a.future, b.future)
  }
})
test('ledger balances under many strategies and encoded input logs reproduce outcomes', () => {
  for (let i = 0; i < 75; i++) {
    const m = new Market({
      desk: i % 5,
      seed: 231 + i,
      ...(i % 5 === 4 ? { vol: 1.7, flow: 0.44, latency: 6 } : {}),
    })
    while (!m.done) {
      if (m.block) m.act('take')
      if (m.tick % 17 === 0) m.act(actions[(m.tick / 17 + i) % actions.length])
      if (m.tick % 23 === 0) m.act('up')
      m.step()
      assert(Math.abs(m.position) <= m.spec.limit)
      assert(Math.abs(m.pnl - (m.edge + m.carry + m.basis - m.costs - m.spreadCost)) < 0.001)
      assert(m.bid.filter((o) => o.own).length <= 1 && m.ask.filter((o) => o.own).length <= 1)
      assert(!m.bidPx || m.bidPx < m.mid)
      assert(!m.askPx || m.askPx > m.mid)
    }
    assert.equal(m.risk, 0)
    assert.equal(m.position, 0)
    assert.equal(m.hedgePos, 0)
    assert(m.score >= 0 && m.score <= 1000)
    const restored = simulate(decode(encode({ v: 1, config: m.config, orders: m.commands })))
    assert.deepEqual(restored.path, m.path)
    assert.deepEqual(restored.trades, m.trades)
    assert.equal(restored.score, m.score)
  }
})
test('a block is actionable for eight seconds only and capped', () => {
  const m = new Market({ desk: 1, seed: 321 })
  while (!m.block) m.step()
  const b = m.block
  const price = b.price
  for (let i = 0; i < 79; i++) m.step()
  assert.equal(m.block?.price, price)
  m.step()
  assert.equal(m.block, null)
  m.block = { qty: m.spec.limit * 3, price, until: m.tick + 80 }
  m.act('take')
  assert.equal(m.accepted, 0)
})
test('reject malformed or out-of-order replay inputs', () => {
  for (const s of [
    '',
    'v2_0_1-0000',
    'v1_8_1-',
    'v1_1_1-zzzz',
    'v1_0_1-00200010',
    'v1_0_1-000q',
    'v1_4_2_2_2_2-',
  ])
    assert.throws(() => decode(s))
})

test('taking over a replay preserves the earlier commands and correctly forks the ledger', () => {
  const cfg = { desk: 3, seed: 21167294 }
  const original = simulate({
    v: 1,
    config: cfg,
    orders: [
      [18, 'widen'],
      [62, 'down'],
      [444, 'hedge'],
      [763, 'flat'],
    ],
  })
  const branch = simulate({ v: 1, config: cfg, orders: original.commands }, 443)
  assert.deepEqual(branch.path, original.path.slice(0, branch.path.length))
  branch.act('flat')
  branch.act('pull')
  while (!branch.done) branch.step()
  assert.notEqual(branch.pnl, original.pnl)
  const replay = simulate({ v: 1, config: cfg, orders: branch.commands })
  assert.deepEqual(branch.path, replay.path)
  assert.deepEqual(branch.trades, replay.trades)
})
test('change in quote controls affects queue position but does not change a block price', () => {
  const m = new Market({ desk: 3, seed: 11 })
  const n = new Market(m.config)
  m.act('tighten')
  m.act('smaller')
  m.act('up')
  while (!m.block) {
    m.step()
    n.step()
  }
  assert.notEqual(m.count, n.count)
  assert.deepEqual(m.block, n.block)
})
