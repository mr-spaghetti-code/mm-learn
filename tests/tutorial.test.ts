import test from 'node:test'
import assert from 'node:assert/strict'
import { Tutorial, type Choice } from '../exchange/tutorial'
import { simulate } from '../exchange/engine'

function exercise() {
  const t = new Tutorial()
  for (const action of ['bid', 'tighten', 'tighten', 'down', 'next']) t.choose(action)
  return t
}

test('the lesson only advances on the intended actions and pays the actual spread less fees', () => {
  const t = new Tutorial()
  t.choose('ask')
  assert.match(t.hint, /buy price/)
  assert.equal(t.market.tick, 0)
  t.choose('bid')
  assert.equal(t.hint, '')
  t.choose('widen')
  assert.equal(t.market.spread, 10)
  t.choose('tighten')
  assert.deepEqual([t.market.bidPx, t.market.askPx], [9996, 10004])
  t.choose('tighten')
  assert.equal(t.market.spread, 6)
  assert.equal(t.market.position, 50)
  assert.equal(t.market.trades[0].price, 9997)
  assert.equal(t.market.askPx, 10003)
  t.choose('up')
  assert.equal(t.market.skew, 0)
  t.choose('down')
  assert.equal(t.stage, 'profit')
  assert.equal(t.market.position, 0)
  assert.equal(t.market.trades[1].price, 10002)
  assert.equal(t.market.costs, 8)
  assert.equal(t.market.pnl, 242)
})

test('both answers compare the same tape after the next purchase, including hedge costs', () => {
  for (const choice of ['hold', 'hedge'] as Choice[]) {
    const t = exercise()
    assert.equal(t.stage, 'risk')
    assert.equal(t.market.working, false)
    assert.equal(t.market.position, 50)
    const before = t.market.pnl
    t.choose(choice)
    assert.deepEqual(t.comparison, {
      choice,
      hold: -500,
      hedge: -112.5,
      offset: 450,
      cost: 62.5,
      move: -10,
      indexMove: -9,
    })
    assert.equal(t.market.pnl - before, t.comparison![choice])
    assert.equal(t.market.position, 50)
    assert.equal(t.market.risk, choice === 'hold' ? 50 : 0)
    const m = t.market
    assert.deepEqual(simulate({ v: 1, config: m.config, orders: m.commands }, m.tick).trades, m.trades)
  }
})

test('stepping back restores the decision and allows trying the other path', () => {
  const t = exercise()
  const first = t.market.pnl
  t.choose('hold')
  t.choose('back')
  assert.equal(t.comparison, undefined)
  assert.equal(t.market.pnl, first)
  t.choose('hedge')
  assert.equal(t.market.hedgePos, -50)
  for (let i = 0; i < 7; i++) t.choose('back')
  assert.equal(t.stage, 'quote')
  assert.equal(t.market.tick, 0)
  assert.deepEqual(t.market.commands, [])
  assert.deepEqual(t.market.bid, new Tutorial().market.bid)
})
