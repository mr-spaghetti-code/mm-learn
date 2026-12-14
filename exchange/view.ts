import { desks, Market, decisionWindow, simulate, type Config, type RecordRun } from './engine'
import { icon, type Glyph } from './icons'
export const num = (v: number) => v.toLocaleString('en-US')
export const price = (v: number) => (v / 100).toFixed(2)
export const money = (v: number) =>
  (Math.round(v) < 0 ? '−' : Math.round(v) > 0 ? '+' : '') + '$' + price(Math.abs(v))
export const signed = (v: number) => (v > 0 ? '+' : '') + v
export const tint = (v: number) => (Math.round(v * 100) === 0 ? '' : v > 0 ? 'up' : 'dn')
export const time = (seconds: number) =>
  String(Math.floor(seconds / 60)).padStart(2, '0') +
  ':' +
  String(Math.floor(seconds % 60)).padStart(2, '0')
export const id = (seed: number) => seed.toString(36).toUpperCase().padStart(5, '0')
export const cta = (a: string, text: string, g: Glyph = 'ArrowRight', primary = true) =>
  `<button data-a="${a}" class="action ${primary ? 'primary' : ''}">${text}${icon(g, 18)}</button>`
export const modes: Glyph[] = ['GraduationCap', 'Layers', 'Activity', 'Trophy', 'SlidersHorizontal']
export const head = (s: string) => `<span class="eyebrow">${s}</span>`
export const metric = (title: string, value: string, cls = '') =>
  `<div class="metric"><label>${title}</label><b class="${cls}">${value}</b></div>`
export function choose(cfg: Config, bests: number[]) {
  const d = desks[cfg.desk]
  return `<div class="pick">
  <div class="list">${desks
    .map(
      (desk, i) => `
    <button data-a="desk${i}" class="${cfg.desk === i ? 'selected' : ''}">
      ${icon(modes[i], 25)}<div>${desk.title}<small>${desk.tag}</small></div><span>${bests[i] ? bests[i] + ' pts' : time(desk.duration)}</span>
    </button>`,
    )
    .join('')}</div>
  <section class="brief">
    ${head(d.tag + ' &nbsp; / &nbsp; ' + d.symbol)}
    <h3>${d.title}</h3><p>${d.brief}</p>
    <div class="row">${metric('Time', time(d.duration))}${metric('P&L goal', '$' + d.target)}${metric('Stock limit', '±' + d.limit)}</div>
    ${
      cfg.desk === 4
        ? `<div class="sandbox">${[
            ['vol', 'Volatility', [0.45, 1, 1.7]],
            ['flow', 'Flow', [0.14, 0.28, 0.44]],
            ['latency', 'Delay', [1, 3, 6]],
          ]
            .map(
              ([key, name, options]) =>
                `<label>${name}<select id="${key}">${(options as number[]).map((x, i) => `<option value="${x}" ${i === 1 ? 'selected' : ''}>${key === 'latency' ? x * 100 + ' ms' : ['Low', 'Mid', 'High'][i]}</option>`).join('')}</select></label>`,
            )
            .join('')}</div>`
        : `<div class="goal">${icon('Target', 17)} Fill ${num(d.goal)} shares with quotes and finish at or above your P&L goal.</div>`
    }
    <div class="code"><label for="seed">Tape code</label><input id="seed" value="${id(cfg.seed)}" spellcheck="false" maxlength="6" autocomplete="off"><button title="New tape" aria-label="New tape" data-a="random">${icon('RotateCcw', 16)}</button></div>
    <div class="duo copyline"><small id="hint">Same code, same market events.</small><button data-a="copydesk">${icon('Share2', 13)} Copy link</button></div>
    ${cta('start', cfg.desk === 0 ? 'Start guided shift' : 'Start session', 'Play')}
  </section></div>`
}
export const lessons = [
  [
    'Quote both sides',
    'A client sells to your bid and buys at your ask. Your goal is to earn the difference, called the spread, without carrying too much stock. Your desk automatically follows the market midpoint.',
    'At a $100.00 midpoint, a 6¢ spread posts $99.97 to buy and $100.03 to sell. A matched 100 shares earns $6 before fees.',
    'A / D',
    'Tighten or widen the spread. A tighter quote wins more orders. A wider one earns more per round trip.',
  ],
  [
    'Read the queue',
    'Better prices execute first. At the same price the oldest order wins. Repricing or resizing puts you at the back. The book shows shares ahead of you. Point to a candle for its one-second range and volume.',
    'A customer sells 100 shares. You bid for 50 behind another 75. You buy the last 25. The unfilled 25 stay in line.',
    'Z / X',
    'Change shares per side. A fill uses up size until your replacement arrives. Space pulls or resumes both quotes.',
  ],
  [
    'Steer inventory',
    'A positive stock position gains when the price rises. A short position gains when it falls. Shift both quotes lower to encourage sales or higher to win more buys.',
    'Long 200? Move skew to −2¢. Your ask is cheaper, making you more likely to sell. Your bid moves down too. Each side stays at least 1¢ from the mid when submitted.',
    '← / →',
    'Adjust skew by one cent. Press C to center. At the stock limit the desk stops adding to that side.',
  ],
  [
    'Hedge or exit',
    'Net exposure is stock plus the index hedge. Hedging trades a correlated index to offset your net exposure. The two can drift apart, so your hedge still has risk.',
    'Long 200 stock and short 200 index means zero net exposure. If the stock falls 5¢ while the index falls 3¢, the combined loss is $4 before costs.',
    'H / F',
    'H buys or sells the index. F closes both positions at a cost. Remaining positions are automatically closed at the bell.',
  ],
  [
    'Trade the news',
    'Fast traders can hit old quotes before you react. Watch changes in the index gap, incoming orders and news alerts. A fill that looks profitable now may lose money two seconds later.',
    'The 2s markout measures your gain per share against the midpoint two seconds after each quote fill. Negative means price moved through your execution.',
    'Y / N',
    'Take or pass on a time-limited block. The price is fixed while the market moves. Check whether you have room and how it affects risk.',
  ],
  [
    'Own the result',
    'Points reward profit (400), risk control (220), two-second markouts (180) and time quoting competitively on both sides (200). Missing the quote volume goal scales the entire score down.',
    'All scenarios are synthetic. Each tape code fixes external events. A passive desk faces the same clients without changing its controls. Compare it with your run at the close.',
    'P / Esc',
    'Pause the clock to inspect the desk, check the controls or restart. Replay or share completed shifts in Desk records. Use Take over in a replay to trade the remaining tape as unranked practice.',
  ],
]
export function lesson(i: number) {
  const [title, p, example, keys, how] = lessons[i]
  return `<div class="lesson">
   ${head('Desk manual &nbsp; / &nbsp; 0' + (i + 1) + ' of 0' + lessons.length)}
   <h3>${title}</h3><p>${p}</p>
   <div class="example">${example}</div>
   <div class="shortcut"><kbd>${keys}</kbd><p>${how}</p></div>
   <div class="feet">${i ? cta('prev', 'Back', 'ArrowLeft', false) : ''}${cta(i === lessons.length - 1 ? 'learned' : 'next', i === lessons.length - 1 ? 'Finish' : 'Next')}</div></div>`
}
export function spark(values: number[], other: number[] = [], pos = 1) {
  const hi = Math.max(1, ...values, ...other),
    lo = Math.min(0, ...values, ...other)
  const y = (v: number) => 99 - (95 * (v - lo)) / (hi - lo)
  const points = (a: number[]) =>
    a.map((n, i) => [(i / Math.max(1, values.length - 1)) * 600, y(n)].join(',')).join(' ')
  const zero = y(0)
  return `<svg class="spark" viewBox="0 0 600 104" preserveAspectRatio="none">
 <path d="M0 ${zero} H600" stroke="#5e748b" stroke-dasharray="4 4"/>
 <polyline points="${points(other)}" fill="none" stroke="#869ab5" stroke-width="1.6"/>
 <polyline points="${points(values)}" fill="none" stroke="#c3fc38" stroke-width="2.2"/>
 ${pos < 1 ? '<path d="M' + 600 * pos + ' 0 v104" stroke="white" stroke-width="2"/>' : ''}
 </svg>`
}
export function book(m: Market) {
  const side = (list: Market['bid'], bid: boolean) => {
    const levels = Array.from(new Set(list.filter((o) => o.qty).map((o) => o.price))).slice(0, 4)
    const ahead = m.ahead(list)
    return `<div class="depth">
     <label>${bid ? 'Bid' : 'Ask'} <span>Size</span></label>
     ${levels
       .map((n) => {
         const orders = list.filter((o) => o.price === n)
         const size = orders.reduce((v, o) => v + o.qty, 0)
         return `<div class="${orders.some((o) => o.own) ? 'mine' : ''}" style="--level:${Math.min(100, size * 0.51)}%"><b>${price(n)}</b><span>${size}</span></div>`
       })
       .join('')}
     <small>${ahead === null ? 'Off' : ahead + ' ahead'}</small></div>`
  }
  return side(m.bid, true) + side(m.ask, false)
}
export function fills(m: Market, n = 5) {
  return m.trades.length
    ? m.trades
        .slice(-n)
        .reverse()
        .map(
          (f) =>
            `<div class="print"><span class="${tint(f.qty)}">${f.qty > 0 ? 'BUY' : 'SELL'} ${Math.abs(f.qty)}</span><span>${price(f.price)}</span><small>${f.kind}</small></div>`,
        )
        .join('')
    : '<p class="empty">Waiting for your first fill</p>'
}
export function flow(m: Market) {
  const buy = 50 + Math.round(Math.tanh(m.pressure / 340) * 50)
  return `<div class="pressure" style="--value:${buy}%"></div><div class="duo"><small class="up">${buy}% buy</small><small class="dn">${100 - buy}% sell</small></div>`
}
export function dashboard(m: Market, tools: string, replay = false) {
  const ctrl = (
    name: string,
    label: string,
    down: string,
    up: string,
    a: string,
    b: string,
    note: string,
  ) => `<div class="ctrl" id="ctrl-${name}">
   <label>${label}</label><div><button data-a="${down}" aria-label="Decrease ${label}" title="${a}">−</button><b id="${name}"></b><button data-a="${up}" aria-label="Increase ${label}" title="${b}">+</button></div>
   <small><kbd>${a}</kbd>${note}<kbd>${b}</kbd></small></div>`
  const action = (a: string, label: string, k: string) =>
    `<button data-a="${a}" id="${a}"><kbd>${k}</kbd><span>${label}</span></button>`
  return `<div class="desk ${replay ? 'review' : ''}">
   <div class="top">
     <div class="asset"><img src="/mark.svg" alt=""><div><label>${replay ? 'Replay' : m.spec.title}</label><b>${m.spec.symbol} <span id="mid"></span></b></div></div>
     <div class="metric"><label>Net P&L</label><b id="pnl"></b></div>
     <div class="metric"><label>Quoted fills</label><b id="vol"></b></div>
     <div class="metric exposure"><label>Net risk</label><b id="net"></b><div id="risk"></div></div>
     <div class="count"><label>${replay ? 'Elapsed' : 'Time left'}</label><b id="time"></b></div>
     ${tools}
   </div>
   <aside class="panel left">
     <h4>${icon('Layers', 16)}Order book <span>${m.delay * 100} ms</span></h4>
     <div id="book"></div>
     <h4>Client flow</h4><div id="flow"></div>
   </aside>
   <aside class="panel right">
     <h4>${icon('Shield', 16)}Positions</h4>
     <div id="positions"></div>
     <h4>My fills <span id="count"></span></h4><div id="fills"></div>
   </aside>
   <button class="depthkey" aria-label="Order book and positions" data-a="depth">${icon('Layers', 17)} Book</button><div id="versus"></div><div id="signal"></div>
   <div id="hit"></div>
   <div class="quotes"><div id="bid" class="bid"></div><div id="ask" class="ask"></div></div>
   <div id="message"></div>
   <div class="smallrisk" id="smallrisk"></div>
   <div class="console">
    ${replay ? '' : ctrl('spread', 'Spread', 'tighten', 'widen', 'A', 'D', 'Tighten / widen') + ctrl('skew', 'Skew', 'down', 'up', '←', '→', 'Sell / buy') + ctrl('size', 'Size', 'smaller', 'bigger', 'Z', 'X', 'Shares per side')}
    ${replay ? '' : `<div class="triggers">${action('hedge', 'Hedge', 'H')}${action('flat', 'Flatten', 'F')}${action('pull', 'Pull quotes', 'Space')}</div>`}
   </div>
 </div>`
}
export function analysis(m: Market, record: RecordRun, alternate?: Market) {
  const base = alternate ?? simulate({ ...record, orders: [] })
  const diff = m.pnl - base.pnl
  const mark = m.marked ? m.markout / m.marked : 0
  const moment = decisionWindow(m.path)
  const score = m.components
  const percent = (n: number) => Math.round(n * 100) + '%'
  const grade = (label: string, points: number, cap: number) =>
    `<div><div class="duo">${label}<b>${Math.round(points)} / ${cap}</b></div><meter min="0" max="${cap}" value="${points}"></meter></div>`
  const won = m.pnl >= m.spec.target * 100 && m.quoteVolume >= m.spec.goal
  const feedback =
    m.quoteVolume < m.spec.goal
      ? 'You missed the volume goal. Look at the shares ahead of you in the book. Tighten by one tick to win priority when flow is balanced.'
      : mark < 0
        ? 'Your average execution was underwater two seconds later. Look for fills just before jumps and try reducing size as the index pulls away.'
        : m.carry + m.basis < -m.edge * 0.4
          ? 'Inventory gave back much of your execution edge. Try leaning earlier, then hedging sudden one-sided runs.'
          : m.spreadCost > m.edge * 0.32
            ? 'Exiting positions ate into your edge. Try using skew to trade out passively before crossing the spread.'
            : 'Your fills retained value after two seconds. Try increasing size when flow is balanced and cutting it before each news release.'
  const line = (l: string, v: number) =>
    `<div class="duo"><span>${l}</span><b class="${tint(v)}">${money(v)}</b></div>`
  return `<div class="result">
  ${head((alternate ? 'What if · Practice / ' : '') + m.spec.title + ' &nbsp; / &nbsp; ' + id(m.config.seed))}
  <div class="headline"><h3>${won ? 'Targets met' : 'Session closed'}</h3><strong>${m.score} <small>/ 1000</small></strong></div>
  <div class="row">${metric('Net P&L', money(m.pnl), tint(m.pnl))}${metric('Quote shares', num(m.quoteVolume))}${metric('Max drawdown', '$' + price(m.drawdown))}${metric('2s markout', m.marked ? mark.toFixed(2) + '¢' : '—', tint(mark))}</div>
  <div class="duo goals"><span>${m.pnl >= m.spec.target * 100 ? '✓' : '○'} $${m.spec.target} P&L</span><span>${m.quoteVolume >= m.spec.goal ? '✓' : '○'} ${num(m.spec.goal)} shares</span></div>
  <div class="breakdown"><div><div class="duo"><b class="lime">Your P&L</b><span>${alternate ? 'Original' : 'Passive'} ${money(base.pnl)}</span></div>${spark(m.path, base.path)}<small>${money(diff)} versus ${alternate ? 'the original run' : 'unchanged quotes'}</small></div>
  <div>${line('Execution edge', m.edge)}${line('Stock moves', m.carry)}${line('Index moves', m.basis)}${line('Exit & hedge spread', -m.spreadCost)}${line('Fees', -m.costs)}</div></div>
  <details class="assessment"><summary>Score breakdown</summary>
    <section class="grades">
    ${grade('Profit', score.profit, 400)}${grade('Risk control', score.risk, 220)}
    ${grade('2s markout', score.markout, 180)}${grade('Competitive quotes', score.quotes, 200)}
    </section>
    <div class="subscores">
    ${metric('Peak net', num(m.peakRisk))}${metric('Competitive', percent(m.competitive / m.tick))}${metric('Blocks taken', m.accepted + ' / ' + (m.accepted + m.passed))}${metric('Volume factor', score.multiplier.toFixed(2) + '×')}
    </div>
    <p>The volume factor scales all four scores. It reaches 1× at ${num(m.spec.goal)} quote shares. Competitive time counts when both orders are live within 4¢ of the mid.</p>
  </details>
  <p class="example">${feedback}</p>
  ${moment.loss < -1 ? `<button class="worst" data-a="moment">${icon('History', 16)}<span>Worst 5s · ${time(moment.startTick / 10)} <b class="dn">${money(moment.loss)}</b></span><strong>Review decision ${icon('ChevronRight', 14)}</strong></button>` : ''}
  <div class="feet">${cta('review', 'Replay', 'Play', false)}${cta('share', 'Share run', 'Share2', false)}${cta('download', 'Export', 'Download', false)}${cta('retry', 'Retry', 'RotateCcw', false)}${cta('again', 'Desks')}</div><small id="sharestatus"></small>
 </div>`
}
