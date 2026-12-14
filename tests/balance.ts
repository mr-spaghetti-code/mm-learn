import { Market } from '../exchange/engine'
for (const desk of [0, 1, 2, 3]) {
  for (const strategy of ['passive', 'lean', 'defend']) {
    const data = []
    for (let seed = 832; seed < 896; seed++) {
      const m = new Market({ desk, seed })
      while (!m.done) {
        if (strategy !== 'passive' && m.tick % 12 === 0) {
          const guard = strategy === 'defend' && (m.phase.vol > 1.4 || Math.abs(m.future - m.mid) >= 5)
          const target = guard ? 10 : 6
          if (m.spread !== target) m.act(m.spread > target ? 'tighten' : 'widen')
          const skew = m.position > 75 ? -1 : m.position < -75 ? 1 : 0
          if (m.skew !== skew) m.act(m.skew > skew ? 'down' : 'up')
          if (Math.abs(m.risk) > (guard ? 75 : 225)) m.act('hedge')
          if (m.block && (m.mid - m.block.price) * m.block.qty > 1800) m.act('take')
          if (guard !== m.pulled) m.act('pull')
        }
        m.step()
      }
      data.push([
        m.pnl / 100,
        m.score,
        m.count,
        m.quoteVolume,
        m.markout / m.marked,
        m.drawdown / 100,
        +(m.pnl >= m.spec.target * 100),
      ])
    }
    console.log(
      desk,
      strategy,
      ...data[0].map((_, k) => (data.reduce((v, x) => v + x[k], 0) / data.length).toFixed(2)),
    )
  }
}
