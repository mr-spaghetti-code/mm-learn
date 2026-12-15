import { icon } from '../icons'
import {
  type Hand,
  type Quote,
  type Turn,
  average,
  distribution,
  risk,
  evaluate,
  grid,
  settle,
  tick,
  radius,
  total,
  expected,
  missed,
} from './game'

export const dollars = (n: number) => '$' + Math.abs(n).toFixed(2)
export const signedCash = (n: number) => (n < -0.0001 ? '−' : n > 0.0001 ? '+' : '') + dollars(n)
export const pnl = (n: number) =>
  `<strong class="${n < -0.0001 ? 'dn' : n > 0.0001 ? 'up' : ''}">${signedCash(n)}</strong>`
export const px = (n: number) => Number(n.toFixed(1)).toString()
export const rate = (n: number) => Math.round(n * 100) + '%'
export const pair = (q: Quote) => px(q.bid) + ' / ' + px(q.ask)
export const prints = (turn: Turn, reveal?: boolean[]) =>
  turn.fills
    .map(
      (f, j) =>
        `<span class="${f > 0 ? 'bought' : f < 0 ? 'sold' : 'passed'}">${f > 0 ? 'Buy' : f < 0 ? 'Sell' : 'Pass'}${reveal?.[j] ? ' •' : ''}</span>`,
    )
    .join('')
export const line = (l: string, v: string) => `<div class="pt-line"><span>${l}</span><b>${v}</b></div>`
export function summary(turns: Turn[], opp: Turn[], rival: string) {
  const quality = missed(turns)
  return `<div class="pt-totals">${[
    ['You', total(turns)],
    [rival, total(opp)],
    ['Expected edge', expected(turns)],
    ['Missed edge', quality],
  ]
    .map(
      ([k, v]) =>
        `<div><span>${k}</span>${k === 'Missed edge' ? '<strong>' + dollars(+v) + '</strong>' : pnl(+v)}</div>`,
    )
    .join('')}</div>`
}

export function heatmap(h: Hand, t: Turn, n: number) {
  const { flow } = h.bursts[n]
  const cells = grid(t.model, flow, t.quote.size, t.before)
  const peak = Math.max(0.05, t.bestEdge)
  const low = Math.max(0.2, -Math.min(...cells.map((v) => v.edge)))
  const tiles = cells
    .map(({ quote: q, edge: e }) => {
      const x = (q.bid - flow.mid) / tick + radius
      const y = radius - (q.ask - flow.mid) / tick
      const here = t.quote.bid === q.bid && t.quote.ask === q.ask
      const best = t.best.bid === q.bid && t.best.ask === q.ask
      const col = e >= 0 ? '50,240,173' : '255,91,111'
      const alpha = (0.13 + 0.82 * Math.sqrt(Math.abs(e) / (e >= 0 ? peak : low))).toFixed(3)
      return `<rect data-cell="${x},${y}" x="${x * 12}" y="${y * 12}" width="11" height="11" rx="1.6" fill="rgba(${col},${alpha})" ${best ? 'stroke="#d6ff51" stroke-width="2.4"' : ''}><title>${pair(q)} · ${signedCash(e)}</title></rect>${here ? `<circle cx="${x * 12 + 5.5}" cy="${y * 12 + 5.5}" r="3.4" fill="white" stroke="#172035" stroke-width="1" pointer-events="none"/>` : ''}`
    })
    .join('')
  return `<div class="pt-map"><svg role="img" aria-label="Expected edge for every bid and ask at this size" viewBox="0 0 243 255">${tiles}
 <g fill="#9bacbf" font-size="10" font-family="monospace" pointer-events="none">
 <text x="4" y="252">Bid →</text><text x="194" y="130" transform="rotate(-90 194 130)">Ask →</text>
 <text x="145" y="171" fill="#fff">● Your quote</text><text x="145" y="188" fill="#d6ff51">□ Best EV</text>
 <text x="145" y="215" fill="#34efaf">+ Positive</text><text x="145" y="231" fill="#ff8394">− Negative</text></g></svg></div>`
}
export function whatIf(h: Hand, t: Turn, n: number, q: Quote) {
  const burst = h.bursts[n]
  const a = evaluate(t.model, burst.flow, q, t.before)
  const downside = risk(t.model, burst.flow, q, t.before)
  const actual = settle(burst, q, h.value, t.before)
  const mark = (v: number | null, p: number) => rate(p) + ' · ' + (v === null ? '—' : dollars(v))
  return `<div class="pt-line pt-trial"><span>Test price</span><b>${pair(q)} &nbsp; ×${q.size}</b></div>
 ${line('Trade edge', pnl(a.gross))}
 ${line('Expected risk fee', dollars(a.fee))}
 ${line('Expected net', pnl(a.edge))}
 ${line('Actual on this tape', pnl(actual.profit))}
 ${line('Loss probability', rate(downside.negative))}
 ${line('Worst 5% average', pnl(downside.tail))}
 <div class="pt-micro">Per client · fill chance and value if filled</div>
 ${line('You buy', mark(a.ifBought, a.bidChance))}
 ${line('You sell', mark(a.ifSold, a.askChance))}
 <div class="pt-shift"><button data-p="trial-b-" aria-label="Lower test bid">−</button>Bid<button data-p="trial-b+" aria-label="Raise test bid">+</button><button data-p="trial-a-" aria-label="Lower test ask">−</button>Ask<button data-p="trial-a+" aria-label="Raise test ask">+</button></div>`
}

export function inspect(hands: Hand[], mine: Turn[][], theirs: Turn[][], turn: number, rival: string) {
  const k = Math.floor(turn / 3),
    n = turn % 3
  const h = hands[k],
    t = mine[k][n],
    opp = theirs[k][n]
  const burst = h.bursts[n],
    f = burst.flow
  const mark = evaluate(t.model, f, t.quote, t.before)
  const loss = t.bestEdge - t.edge
  const board = h.cards.slice(0, n + 2)
  const publicFair = average(distribution(h.terms, board))
  const withSignal = average(distribution(h.terms, board, h.high))
  const bestMark = evaluate(t.model, f, t.best, t.before)
  const saving = mark.fee - bestMark.fee
  const issue =
    loss < 0.005
      ? 'You chose a best price pair for this size. Even the highest expected profit can come with a risk of loss.'
      : saving > loss / 2
        ? `At ${pair(t.best)}, the expected inventory fee falls by ${dollars(saving)}. Compare the fee savings with the change in trading profit.`
        : mark.ifBought != null && mark.ifBought < t.quote.bid - 0.005 && t.best.bid < t.quote.bid
          ? `When a client sells to you, the expected payout is ${dollars(mark.ifBought)}, below your ${dollars(t.quote.bid)} bid. Try a lower bid.`
          : mark.ifSold != null && mark.ifSold > t.quote.ask + 0.005 && t.best.ask > t.quote.ask
            ? `When a client buys from you, the expected payout is ${dollars(mark.ifSold)}, above your ${dollars(t.quote.ask)} ask. Try a higher ask.`
            : `At ${pair(t.best)}, expected trading profit before fees improves by ${dollars(bestMark.gross - mark.gross)}. Compare the fill probabilities with your quote.`
  return `<div class="pt-history">${mine
    .flat()
    .map(
      (s, i) =>
        `<button data-p="round-${i}" class="${i === turn ? 'on' : ''}" aria-label="Hand ${1 + Math.floor(i / 3)}, quote ${1 + (i % 3)}">${i + 1}</button>`,
    )
    .join('')}</div>
 <div class="pt-recall"><b>${h.terms.product}${k ? ' ' + h.terms.strike : ''} · ${h.cards.map((v, i) => (i < n + 2 ? '<strong>' + v + '</strong>' : '·')).join(' ')}</b><span>Street ${px(f.mid)} · Informed ${rate(f.informed)} · Buyers ${rate(f.buyers)}</span></div>
 <div class="pt-line"><span>Signal <b>${h.high ? 'High' : 'Low'}</b> · Lots in <b>${t.before}</b></span><span>Size <b>×${t.quote.size}</b></span></div>
 <div class="pt-belief" aria-label="How the fair price changes with more information">
 <span>Cards<b>${dollars(publicFair)}</b></span>
 <span>+ Signal<b>${dollars(withSignal)}</b></span>
 <span>+ Flow<b>${dollars(t.fair)}</b></span>
 <span>Settled<b>${dollars(h.value)}</b></span></div>
 <div class="pt-observed"><div class="pt-prints">${prints(
   t,
   burst.clients.map((c) => c.informed),
 )}</div><small>• informed client</small></div>
 <div class="pt-compare">${line('You · ' + pair(t.quote) + ' ×' + t.quote.size, pnl(t.profit))}${line(rival + ' · ' + pair(opp.quote) + ' ×' + opp.quote.size, pnl(opp.profit))}</div>
 <p class="pt-lesson">${issue}</p>
 <div class="pt-lab">${heatmap(h, t, n)}<div id="pt-what">${whatIf(h, t, n, t.quote)}</div></div>
 <div class="pt-sim"><button data-p="original">Your quote · ${signedCash(t.edge)}</button><button data-p="optimal" class="lime">${icon('Target', 15)} Best EV · ${signedCash(t.bestEdge)}</button></div>
 <p class="pt-footnote">Cards shows fair value before rounding to Street. Signal adds your private tip. Flow adds all earlier fills and passes. Tap the chart to test any of 210 price pairs. EV uses only your information before this quote, at the same size. The tail averages the worst 5% of possible outcomes. Earlier orders stay fixed. Future decisions are excluded. Actual profit includes this quote’s fee and marks its fills at settlement.</p>`
}
