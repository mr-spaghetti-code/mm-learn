// Reproducible matched-client experiment. Policies never access settlement,
// client identities or unrevealed cards. This isn't a human performance study.
import {
  deal,
  doubled,
  encodeMatch,
  expected,
  missed,
  optimum,
  play,
  position,
  posterior,
  total,
  trade,
  type Hand,
  type Turn,
} from '../exchange/pit/game'

function policy(h: Hand, quant: boolean) {
  const turns: Turn[] = []
  for (let n = 0; n < 3; n++) {
    const { flow } = h.bursts[n]
    let quote = { bid: flow.mid - 2, ask: flow.mid + 2, size: 1 }
    if (quant) {
      const dist = posterior(h, turns)
      const regular = optimum(dist, flow, 1, position(turns))
      const large = optimum(dist, flow, 2, position(turns))
      const premium = n === 2 ? 0 : 1.15
      quote = !doubled(turns) && large.edge > regular.edge + premium ? large.quote : regular.quote
    }
    turns.push(trade(h, turns, quote))
  }
  return turns
}

const seed = process.argv[2]
if (seed) {
  if (!/^[a-z0-9]{1,6}$/i.test(seed)) throw new Error('Use a base-36 seed of at most six characters')
  const value = parseInt(seed, 36)
  const turns = deal(value).flatMap((h) => policy(h, true))
  const code = encodeMatch({ seed: value, blitz: false, quotes: turns.map((t) => t.quote) })
  console.log('Quant challenge', '#pit=' + code, 'P&L', total(turns).toFixed(2))
} else {
  const count = 600
  const stats = [0, 1].map(() => ({ profit: 0, edge: 0, missed: 0, wins: 0, ties: 0 }))
  for (let s = 840989; s < 840989 + count; s++) {
    const hands = deal(s)
    const other = total(play(hands).flat())
    stats.forEach((score, i) => {
      const turns = hands.flatMap((h) => policy(h, i === 1))
      const pnl = total(turns)
      score.profit += pnl / count
      score.edge += expected(turns) / count
      score.missed += missed(turns) / count
      if (pnl > other + 0.001) score.wins++
      if (Math.abs(pnl - other) < 0.001) score.ties++
    })
  }
  console.table(
    stats.map((s, i) => ({
      policy: i ? 'Posterior + size' : 'Default',
      meanProfit: s.profit.toFixed(2),
      meanEdge: s.edge.toFixed(2),
      meanMissed: s.missed.toFixed(2),
      wins: s.wins,
      ties: s.ties,
      matches: count,
    })),
  )
}
