import { icon, type Glyph } from '../icons'
import { prefs, read, save, sound } from '../sound'
import type { Floor } from '../world'
import { drawFallback, PitTable } from './table'
import {
  type Hand,
  type Product,
  type Turn,
  type Quote,
  type Match,
  average,
  deal,
  decodeMatch,
  doubled,
  encodeMatch,
  evaluate,
  initialQuote,
  missed,
  play,
  position,
  posterior,
  products,
  radius,
  tick,
  total,
  trade,
  valid,
} from './game'
import { dollars, inspect, line, pair, pnl, prints, px, rate, signedCash, summary, whatIf } from './review'
import {
  type Stage,
  stages,
  practiceHand,
  goal,
  instruction,
  fixedSide,
  quiz,
  hasControls,
  answerFeedback,
  lessonRounds,
} from './lesson'
import { progress, lessonPanel, liveCoach, debrief, explain } from './coach'
import { exploreCard, payoutChart } from './contracts'
import './pit.css'
import './lesson.css'

const $ = (id: string) => document.getElementById(id)!
const button = (a: string, label: string, g?: Glyph, cls = '') =>
  `<button class="${cls}" data-p="${a}">${g ? icon(g, 17) : ''}${label}</button>`
const tool = (a: string, label: string, g: Glyph) =>
  `<button class="ib" data-p="${a}" aria-label="${label}" title="${label}">${icon(g, 18)}</button>`
export const pitMark = `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 24 2 21 8 4l5 2"/><g transform="rotate(10 18 14)"><rect x="11" y="4" width="13" height="19" rx="2"/><path fill="currentColor" d="m17.5 10 2.3 3.3-2.3 3.3-2.3-3.3z"/></g></svg>`
const note = (s: string) => `<span class="pt-micro">${s}</span>`
const signed = (n: number) => (n > 0 ? '+' : '') + n
const uid = (seed: number) => seed.toString(36).toUpperCase().padStart(5, '0')
const day = () =>
  Number(
    new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .format()
      .replaceAll('-', ''),
  )
const shuffle = () => crypto.getRandomValues(new Uint32Array(1))[0] % 36 ** 6
const ruleText = `<div class="pt-guide">
<h3>Make the better market</h3>
<p>Win by earning more than the other desk over three hands. Each desk gets a separate copy of the same client requests. Your quotes decide which clients trade. The higher total wins.</p>
<h4>01 &nbsp; Price the hand</h4>
<p>Five different cards come from 1 through 10. Two start face up. Each time you quote, three clients respond and one more card turns over. All fills settle at the same payout after the third quote.</p>
<p><b>Sum</b> pays the total of the five cards. <b>Call</b> pays $10 plus each point above the strike. <b>Digital</b> pays $20 at or above its strike and $10 below. The strike is set from the opening two cards.</p>
<h4>02 &nbsp; Read the flow</h4>
<p><b>Street</b> is the average payout across possible deals using only public cards, rounded to $0.50. Your private wire reports whether the final card is high or low. It reports the correct group 80% of the time. Vector prices from the board and its own fills, without the wire.</p>
<p>The <b>informed</b> percentage is the chance each client knows settlement. They buy below it, sell above it and pass otherwise. The other clients trade for liquidity. The buyer percentage applies to these clients only. Their limit is equally likely to be 1 to 8 half-dollar ticks away from Street. A buyer pays up to that much above Street. A seller accepts down to that much below.</p>
<h4>03 &nbsp; Trade the risk</h4>
<p>Your bid buys, your ask sells. Tighter quotes win more flow but can attract informed trades. You can double size on one quote per hand. Every burst of three responses costs $0.10 × net lots squared, including the final burst. Holding 4 lots costs $1.60. Settlement clears inventory.</p>
<p>Drag the two dots to set prices or tap the arrow buttons. Use <b>Scan</b> once per hand to model the current quote. It updates as you edit prices. Value given a fill can differ from overall fair value because the order tells you something.</p>
<h4>04 &nbsp; Review the decisions</h4>
<p><b>Expected edge</b> sums the estimated profit of each quote before the clients arrive, including its risk fee. <b>Missed edge</b> totals what you gave up against the best price pair at your size. The model uses revealed cards, your wire and earlier responses, including passes. It never sees hidden cards or client identities.</p>
<p>Playing Blitz? The current quote locks after 15 seconds, even if you do nothing. Rules and review pause the clock. Shortcuts are A/D for bid, arrows for ask, X for size, S for scan and Enter to quote.</p></div>`

interface Archive {
  code: string
  profit: number
  against: number
  gap: number
  stamp: number
  rival: string
  ghost?: string
}
const blank = (): Turn[][] => [[], [], []]
const refLabel = (h: Hand) => {
  const k = h.terms.strike
  return h.terms.product === 'Sum'
    ? 'Pays the sum of all five cards.'
    : h.terms.product === 'Call'
      ? 'Pays $10 plus $1 for each point the sum exceeds ' + k + '.'
      : 'Pays $20 if the sum is ' + k + ' or more. Otherwise $10.'
}
let table: PitTable | undefined

export class Pit {
  private stage?: Stage
  private introduced = read('pit-lesson-v1', false)
  private completed = read<Partial<Record<Product, boolean>>>('pit-practice', {})
  private product: Product =
    products.find((p) => !this.completed[p] && (p !== 'Sum' || !this.introduced)) ?? 'Sum'
  private seed = day()
  private blitz = false
  private hands: Hand[] = []
  private turns = blank()
  private other = blank()
  private ghost?: Match
  private hand = 0
  private quote: Quote = { bid: 0, ask: 1, size: 1 }
  private scanned = -1
  private mode: 'lobby' | 'trade' | 'settled' = 'lobby'
  private archive = read<Archive[]>('pit-v1', [])
  private reviewAt = 0
  private trial?: Quote
  private expiry = 0
  private locked = 0
  private timer = 0
  private paused = 0
  private lastBeep = 0
  private dragged = ''
  private dialog?: HTMLDialogElement
  private alive = true
  private copied = ''
  private error = ''
  private get h() {
    return this.hands[this.hand]
  }
  private get trades() {
    return this.turns[this.hand]
  }
  private get flow() {
    return this.h.bursts[this.trades.length].flow
  }
  private get rival() {
    return this.ghost ? 'Challenger' : 'Vector'
  }
  private get final() {
    return this.hand === 2 && this.mode === 'settled'
  }
  private get record(): Match {
    return { seed: this.seed, blitz: this.blitz, quotes: this.turns.flat().map((x) => x.quote) }
  }

  constructor(
    private app: HTMLElement,
    private floor: Floor | undefined,
    private leave: () => void,
    code: string,
  ) {
    const direct =
      products.find((p) => code === 'learn-' + p.toLowerCase()) ?? (code === 'learn' ? 'Sum' : undefined)
    if (code && !direct)
      try {
        const match = decodeMatch(code)
        if (match.quotes.length !== 0 && match.quotes.length !== 9) throw Error()
        this.blitz = match.blitz
        this.seed = match.seed
        if (match.quotes.length) this.ghost = match
      } catch {
        this.error = 'Invalid challenge link. You can still play today’s table.'
      }
    if (floor) floor.cardTable = table ??= new PitTable()
    this.app.addEventListener('click', this.clicked)
    this.app.addEventListener('pointerdown', this.pointer)
    this.app.addEventListener('pointermove', this.pointer)
    this.app.addEventListener('lostpointercapture', this.release)
    this.timer = window.setInterval(() => this.clock(), 80)
    if (direct) this.teach(direct)
    else this.lobby()
  }
  destroy() {
    this.alive = false
    clearInterval(this.timer)
    this.app.removeEventListener('click', this.clicked)
    this.app.removeEventListener('pointerdown', this.pointer)
    this.app.removeEventListener('pointermove', this.pointer)
    this.app.removeEventListener('lostpointercapture', this.release)
    this.dialog?.close()
    if (this.floor) this.floor.cardTable = undefined
  }
  private shell(content: string, bar: string, faces: number[], fresh: boolean, silent = false) {
    this.app.innerHTML = `<div class="pit ${this.mode} ${this.stage ? 'learning ph-' + this.stage : ''}">
   <div class="pt-top"><button class="pt-brand" data-p="home" aria-label="The Pit lobby">${pitMark}The Pit</button>
   ${bar}<div class="pt-tools">${this.stage ? button('skip-hand', this.mode === 'settled' ? 'Lobby' : 'Skip lesson', undefined, 'ph-skip') : ''}${this.mode !== 'lobby' ? tool('tape', 'View all fills', 'History') : ''}${button('rules', 'Rules', 'BookOpen', 'pt-rules')}
   <button class="ib" id="mute" data-a="sound" aria-label="Toggle sound">${icon(prefs.sound ? 'Volume2' : 'VolumeX', 18)}</button>
   ${tool('quit', 'Exit The Pit', 'X')}</div></div>
   ${content}<dialog class="pt-dialog" aria-labelledby="pt-dialogtitle"></dialog></div>`
    const anchor = $('pt-cards')
    anchor.setAttribute('aria-label', 'Cards ' + faces.map((f) => f || 'hidden').join(', '))
    if (this.floor?.cardTable) this.floor.cardTable.place(anchor, faces, fresh)
    else drawFallback(anchor, faces)
    this.dialog = this.app.querySelector('dialog')!
    this.dialog.oncancel = (e) => {
      e.preventDefault()
      this.close()
    }
    this.app.querySelector('.pit')!.scrollTop = 0
    if (!silent) sound.deal(fresh ? 5 : 1)
  }
  private lobby() {
    this.stage = undefined
    this.locked = 0
    this.dragged = ''
    this.mode = 'lobby'
    this.expiry = 0
    this.turns = blank()
    this.hand = 0
    const daily = this.seed === day(),
      opponent = this.ghost
    const personal = this.archive.find((x) => x.code.startsWith(this.seed.toString(36) + '-'))
    const teachFirst = !this.introduced && daily && !opponent
    const picker = `<div class="pc-select" role="group" aria-label="Choose a guided hand">${products.map((p) => `<button data-p="select-${p}" aria-pressed="${this.product === p}">${this.completed[p] ? icon('Check', 14) : ''}${p}</button>`).join('')}</div>`
    const lesson =
      picker +
      button(
        'lesson',
        'Guided hand · ' + this.product,
        'GraduationCap',
        teachFirst ? 'action primary' : 'ph-secondary',
      )
    const playButton = button(
      'deal',
      opponent ? 'Play challenge' : daily ? 'Play daily match' : 'Deal cards',
      'Play',
      teachFirst ? 'ph-secondary' : 'action primary',
    )
    const kind = opponent ? 'Player challenge' : daily ? 'Daily match' : 'Open table'
    this.shell(
      `<div class="pt-lobby">
    <div class="pt-intro">${note('Pro desk &nbsp; / &nbsp; ' + kind)}
      <h1>The <em>Pit</em></h1>
      <p>Price a five-card hand. Some clients know the payout. Outtrade ${opponent ? 'the challenger' : 'Vector'} on the same orders.</p>
    </div><div id="pt-cards" role="img"></div>
    <div class="pt-launch">
      ${teachFirst ? lesson : ''}
      <div class="pt-race">${opponent ? `<small>Matched rules · ${this.blitz ? '15s Blitz' : 'Untimed'}</small>` : button('pace', 'Untimed', 'Clock3', !this.blitz ? 'chosen' : '') + button('pace-fast', '15s Blitz', 'Activity', this.blitz ? 'chosen' : '')}</div>
      ${playButton}${teachFirst ? '' : lesson}
      <div class="pt-links">${daily || opponent ? button('new', 'Shuffle', 'RotateCcw') : button('daily', 'Daily', 'Clock3')}${button('share', 'Invite', 'Share2')}${button('history', 'History', 'History')}</div>
      <small id="pt-copy">${this.error || (personal ? 'Last result ' + signedCash(personal.profit) + ' · ' : '') + '9 quotes · ' + uid(this.seed)}</small>
    </div></div>`,
      note('Market maker'),
      [...practiceHand(this.product).cards.slice(0, 2), 0, 0, 0],
      true,
    )
  }
  private teach(product: Product = this.product) {
    this.product = product
    this.stage = 'price'
    this.hands = [practiceHand(product)]
    this.other = play(this.hands)
    this.hand = 0
    this.turns = blank()
    this.mode = 'trade'
    this.scanned = -1
    this.next()
  }
  private rememberLesson() {
    this.introduced = true
    save('pit-lesson-v1', true)
    if (this.stage === 'result') {
      this.completed[this.product] = true
      save('pit-practice', this.completed)
    }
  }
  private rewind() {
    if (!this.stage || this.stage === 'price') return
    this.stage = stages[stages.indexOf(this.stage) - 1]
    const restored = this.trades.splice(lessonRounds[this.stage])[0]
    if (restored) this.quote = { ...restored.quote }
    this.scanned = this.stage === 'price' || this.stage === 'signal' ? -1 : 0
    this.mode = 'trade'
    this.locked = 0
    this.dragged = ''
    this.draw(true)
  }
  private ready() {
    return !this.stage || goal(this.stage, this.quote, this.product) === 'quote'
  }
  private start() {
    this.stage = undefined
    this.hands = deal(this.seed)
    this.turns = blank()
    this.other = play(this.hands, this.ghost?.quotes)
    this.hand = 0
    this.mode = 'trade'
    this.scanned = -1
    sound.play('bell')
    this.next()
  }
  private clock() {
    if (!this.alive || this.dialog?.open || this.mode !== 'trade') return
    if (this.locked && performance.now() >= this.locked) {
      const submit = this.app.querySelector<HTMLButtonElement>('[data-p="lock"]')
      if (submit) submit.disabled = !this.ready()
      this.locked = 0
    }
    if (!this.expiry) return
    const t = Math.max(0, (this.expiry - performance.now()) / 1000)
    const el = $('pt-clock')
    if (el) {
      el.textContent = Math.ceil(t) + 's'
      el.classList.toggle('danger', t <= 4)
      if (Math.ceil(t) !== this.lastBeep && t > 0 && t <= 4) {
        this.lastBeep = Math.ceil(t)
        sound.key(690, 0.09)
      }
    }
    if (!t) this.lock()
  }
  private next() {
    this.quote = initialQuote(this.flow)
    this.locked = performance.now() + (prefs.motion ? 520 : 180)
    this.expiry = this.blitz && !this.stage ? this.locked + 15000 : 0
    this.draw()
  }
  private lock() {
    if (this.mode !== 'trade' || performance.now() < this.locked || this.dialog?.open || !this.ready())
      return
    const t = trade(this.h, this.trades, this.quote)
    this.trades.push(t)
    this.dragged = ''
    for (const [i, f] of t.fills.entries())
      window.setTimeout(() => {
        if (this.alive && this.trades.includes(t)) {
          if (f) sound.play('fill', f * 0.4, 1 + i * 0.12)
          else sound.key(265, 0.06, 0.026)
        }
      }, i * 115)
    if (this.stage) {
      this.stage = this.trades.length === 1 ? 'flow' : this.trades.length === 2 ? 'free' : 'result'
      if (this.stage === 'result') this.rememberLesson()
    }
    if (this.trades.length < 3) {
      this.next()
      return
    }
    this.expiry = 0
    this.mode = 'settled'
    if (this.final) {
      const code = encodeMatch(this.record)
      this.archive = [
        {
          code,
          profit: total(this.turns.flat()),
          against: total(this.other.flat()),
          gap: missed(this.turns.flat()),
          stamp: Date.now(),
          rival: this.rival,
          ghost: this.ghost ? encodeMatch(this.ghost) : undefined,
        },
        ...this.archive,
      ].slice(0, 30)
      save('pit-v1', this.archive)
    }
    this.draw()
    window.setTimeout(() => {
      if (this.alive && this.mode === 'settled') sound.play(total(this.trades) > 0 ? 'bell' : 'surge')
    }, 480)
  }
  private tape() {
    return `<div class="pt-tape">${note('Your fills')}
     ${[0, 1, 2]
       .map((i) => {
         const t = this.trades[i]
         return `<div class="pt-taperow ${t ? 'filled' : ''}"><div class="pt-line"><span>0${i + 1}</span><b>${t ? pair(t.quote) + ' ×' + t.quote.size : this.trades.length === i ? 'Quoting' : 'Waiting'}</b></div>
       <div class="pt-prints">${t ? prints(t) : '<span>·</span>'.repeat(3)}</div></div>`
       })
       .join('')}</div>`
  }
  private draw(silent = false) {
    const h = this.h,
      settled = this.mode === 'settled',
      n = this.trades.length
    const visible = h.cards.slice(0, 2 + n),
      faces = h.cards.map((v, i) => (i < n + 2 ? v : 0))
    const count = this.hand + Number(settled)
    const you = this.turns.slice(0, count).flat(),
      they = this.other.slice(0, count).flat()
    const wire = h.high ? 'High · 6–10' : 'Low · 1–5'
    const last = this.trades.at(-1)
    const fee = this.trades.reduce((n, t) => n + t.fee, 0)
    const bar = this.stage
      ? progress(this.stage)
      : `<div class="pt-score"><div>${note('You')}${pnl(total(you))}</div><span>vs</span><div>${note(this.rival)}${pnl(total(they))}</div></div>`
    const center = `<div class="pt-center"><div class="pt-contract">
     ${this.stage ? note('Practice · ' + (settled ? 'Settled' : 'Quote 0' + (n + 1) + ' / 03')) : note('Hand 0' + (this.hand + 1) + ' / 03 &nbsp; · &nbsp; ' + (settled ? 'Settled' : 'Quote 0' + (n + 1) + ' / 03'))}
     <h2>${h.terms.product}${h.terms.product !== 'Sum' ? ' <em>· ' + h.terms.strike + '</em>' : ''}</h2>
     <p>${refLabel(h)}</p>
   </div>
   <div id="pt-cards" role="img"></div>
   <div class="pt-sub">${
     settled
       ? 'Sum <b>' +
         visible.reduce((a, b) => a + b, 0) +
         '</b><i></i> Pays <b class="gold">' +
         dollars(h.value) +
         '</b>'
       : this.stage === 'price'
         ? 'Cards 1–10 <i></i> No repeats'
         : 'Visible <b>' +
           visible.reduce((a, b) => a + b, 0) +
           '</b><i></i>Street <b>' +
           dollars(this.flow.mid) +
           '</b><i></i>Lots <b>' +
           signed(position(this.trades)) +
           '</b>'
   }</div>
   </div>`
    const side = settled
      ? `<div class="pt-side">${note('Hand ledger')}${line('Trade cash', pnl(this.trades.reduce((a, x) => a + x.cash + x.fee, 0)))}${line('Settlement', pnl(position(this.trades) * h.value))}${line('Risk fees', pnl(-fee))}${line('Net', pnl(total(this.trades)))}<small>Wire read ${h.high ? 'high' : 'low'} · ${h.high === h.cards[4] > 5 ? 'correct' : 'missed'}</small></div>`
      : `<div class="pt-side"><div class="pt-wire">${note('Last card · 80% signal')}<b>${icon('Radio', 17)} ${wire}</b></div>
    <div class="pt-context">${line('Informed', rate(this.flow.informed))}${line('Liquidity buys', rate(this.flow.buyers))}${line('Fees paid', dollars(fee))}</div>
    ${button('scan', this.scanned === n ? 'Scan active' : this.scanned >= 0 ? 'Scan used' : 'Scan odds <small>1 / hand</small>', 'Crosshair', 'pt-scan')}</div>`
    const status = !settled
      ? `<div class="pt-status" id="pt-status">${last ? `<div class="pt-prints">${prints(last)}</div> Fee ${dollars(last.fee)}` : 'Cards 1–10, no repeats. Quote both sides for three clients.'}</div>`
      : ''
    let lower: string
    if (this.stage) {
      const next = products[products.indexOf(this.product) + 1]
      const playLabel = this.ghost
        ? 'Play challenge'
        : this.seed === day()
          ? 'Play daily match'
          : 'Play match'
      const buttons = settled
        ? `<div class="pt-actions ${next ? 'pc-more' : ''}">${button('lesson', 'Replay hand', 'RotateCcw')}${button('round-2', 'Review pricing', 'ChartNoAxesColumn')}${button('deal', playLabel, 'Play', next ? '' : 'action primary')}${next ? button('next-hand', 'Next · ' + next, 'ArrowRight', 'action primary') : ''}</div>`
        : ''
      lower =
        lessonPanel(this.stage, h, this.trades, buttons) + (hasControls(this.stage) ? this.controls() : '')
    } else lower = settled ? this.receipt(you, they) : status + this.controls()
    const chart =
      this.stage && this.product !== 'Sum' && (this.stage === 'signal' || hasControls(this.stage))
    const sidebar = chart
      ? payoutChart(h, this.trades, this.scanned >= 0)
      : this.stage && n === 0
        ? ''
        : this.tape()
    this.shell(
      `<div class="pt-floor">${this.stage === 'price' ? '' : side}${center}${sidebar}</div>
     ${lower}
     <small id="pt-copy"></small>`,
      bar,
      faces,
      n === 0 && !silent,
      silent,
    )
    if (this.stage) {
      if (settled) $('ph-review').innerHTML = debrief(h, this.trades)
      $('ph-title').focus({ preventScroll: true })
      if (!hasControls(this.stage)) return
    }
    if (!settled) {
      this.update()
      this.clock()
    }
  }
  private receipt(you: Turn[], they: Turn[]) {
    const final = this.final
    const mine = final ? you : this.trades,
      opp = final ? they : this.other[this.hand]
    const diff = total(mine) - total(opp)
    const outcome = Math.abs(diff) < 0.001 ? 'Draw' : diff > 0 ? 'You win' : this.rival + ' wins'
    const worst =
      (final ? 0 : this.hand * 3) +
      mine.reduce((a, t, i) => (t.bestEdge - t.edge > mine[a].bestEdge - mine[a].edge ? i : a), 0)
    return `<div class="pt-receipt">
     <div class="pt-outcome"><h3>${final ? outcome : 'Hand ' + (this.hand + 1) + ' settled'}</h3><b class="${diff < -0.001 ? 'dn' : 'up'}">${signedCash(diff)} vs ${this.rival}</b></div>
     ${summary(mine, opp, this.rival)}
     <div class="pt-actions">${button('round-' + worst, 'Review pricing', 'ChartNoAxesColumn')}${final ? button('share', 'Challenge a friend', 'Share2') + button('retry', 'Rematch', 'RotateCcw') : ''}
       ${button(final ? 'again' : 'continue', final ? 'New match' : 'Next · ' + products[this.hand + 1], 'ArrowRight', 'action primary')}</div>
    </div>`
  }
  private controls() {
    const stepper = (side: string, sub: string, letter: string) => `<div class="pt-step ${side}">
     ${tool(letter + '-', 'Lower ' + side, 'ChevronLeft')}
     <div>${note(side + ' · ' + sub)}<b id="pt-${side}"></b></div>
     ${tool(letter + '+', 'Raise ' + side, 'ChevronRight')}</div>`
    return `<div class="pt-pad"><div class="pt-adjust">
     ${stepper('bid', 'Buy', 'b')}${stepper('ask', 'Sell', 'a')}
     <button data-p="size" id="pt-size">${note('Size')}<b></b></button>
     <button data-p="lock" disabled class="action primary">Quote ${this.blitz && !this.stage ? '<span id="pt-clock"></span>' : icon('ChevronsRight', 20)}</button>
    </div>
    <div class="pt-ruler" id="pt-ruler" aria-hidden="true">${Array.from({ length: 21 }, (_, i) => `<i><span>${px(this.flow.mid + tick * (i - radius))}</span></i>`).join('')}</div>
    <div class="pt-base"><span id="pt-spread"></span><span>2× size once per hand</span><span>$0.10 × net lots² per quote</span></div></div>`
  }
  private update() {
    const q = this.quote,
      f = this.flow
    for (const key of ['bid', 'ask'] as const) $('pt-' + key).textContent = dollars(q[key])
    const ruler = $('pt-ruler')
    const i = (q.bid - f.mid) / tick + radius,
      j = (q.ask - f.mid) / tick + radius
    Array.from(ruler.children).forEach(
      (el, k) => (el.className = k === i ? 'bid' : k === j ? 'ask' : k > i && k < j ? 'inside' : ''),
    )
    const size = $('pt-size') as HTMLButtonElement
    size.querySelector('b')!.textContent = q.size + '×'
    size.classList.toggle('doubled', q.size === 2)
    const fixed = !!this.stage && this.stage !== 'free'
    size.disabled = fixed || doubled(this.trades)
    size.setAttribute(
      'aria-label',
      fixed ? 'Single lots for this step' : size.disabled ? 'Double size spent' : 'Toggle double size',
    )
    size.setAttribute('aria-pressed', String(q.size === 2))
    for (const [id, off] of [
      ['b-', i === 0],
      ['a+', j === 20],
      ['b+', i + 1 === j],
      ['a-', i + 1 === j],
    ] as const)
      this.app.querySelector<HTMLButtonElement>('[data-p="' + id + '"]')!.disabled =
        off || id[0] === fixedSide(this.product, this.stage)?.[0]
    $('pt-spread').textContent = dollars(q.ask - q.bid) + ' spread'
    this.app.querySelector<HTMLButtonElement>('[data-p="scan"]')!.disabled = this.scanned >= 0
    if (this.stage) {
      const move = instruction(this.stage, q, this.product)
      const card = this.app.querySelector<HTMLElement>('.pt-pad')!
      card.dataset.fixed = fixedSide(this.product, this.stage) ?? ''
      card.dataset.target = move?.side ?? 'quote'
      card.dataset.direction = move?.down ? 'down' : 'up'
      this.app.querySelector<HTMLButtonElement>('[data-p="lock"]')!.disabled =
        !this.ready() || performance.now() < this.locked
      $('ph-live').innerHTML = liveCoach(this.stage, this.h, this.trades, q)
      return
    }
    if (this.scanned === this.trades.length) {
      const m = posterior(this.h, this.trades),
        p = evaluate(m, f, q, position(this.trades))
      const est = (x: number | null) => (x === null ? '—' : dollars(x))
      $('pt-status').innerHTML =
        `<div class="pt-scanned"><span>Fair <b>${dollars(average(m))}</b></span><span>Buy ${rate(p.bidChance)} · value <b>${est(p.ifBought)}</b></span><span>Sell ${rate(p.askChance)} · value <b>${est(p.ifSold)}</b></span></div>`
    }
  }
  private adjust(cmd: string) {
    const trial = cmd.startsWith('trial-')
    if (!trial && (this.mode !== 'trade' || (this.stage && !hasControls(this.stage)))) return
    const q = trial ? this.trial! : this.quote
    const side = cmd.at(-2) === 'b' ? 'bid' : 'ask'
    if (!trial && side === fixedSide(this.product, this.stage)) return
    const next = { ...q, [side]: q[side] + (cmd.endsWith('+') ? tick : -tick) }
    const f = trial ? this.hands[Math.floor(this.reviewAt / 3)].bursts[this.reviewAt % 3].flow : this.flow
    if (valid(f, next, false)) {
      if (trial) this.simulate(next)
      else {
        this.quote = next
        this.update()
      }
    }
  }
  private pointer = (e: PointerEvent) => {
    if (this.mode !== 'trade' || this.dialog?.open || e.button > 0) return
    const bar = $('pt-ruler')
    if (e.type === 'pointerdown') {
      if (!bar?.contains(e.target as Node)) return
      bar.setPointerCapture(e.pointerId)
    } else if (!this.dragged || !bar.hasPointerCapture(e.pointerId)) return
    const box = bar.getBoundingClientRect()
    const idx = Math.max(
      -radius,
      Math.min(radius, Math.floor(((e.clientX - box.left) * 21) / box.width) - radius),
    )
    const value = this.flow.mid + idx * tick
    if (!this.dragged) {
      const fixed = fixedSide(this.product, this.stage)
      this.dragged = fixed
        ? fixed === 'bid'
          ? 'ask'
          : 'bid'
        : value <= (this.quote.bid + this.quote.ask) / 2
          ? 'bid'
          : 'ask'
    }
    const newQuote = { ...this.quote, [this.dragged]: value }
    if (valid(this.flow, newQuote, false)) {
      this.quote = newQuote
      this.update()
    }
  }
  private release = () => {
    this.dragged = ''
  }
  private modal(title: string, html: string) {
    const d = this.dialog!
    if (!d.open) this.paused = performance.now()
    d.innerHTML = `<div class="pt-modalhead"><h2 id="pt-dialogtitle">${title}</h2>${tool('close', 'Close', 'X')}</div>${html}`
    if (!d.open) d.showModal()
    d.scrollTop = 0
  }
  private close() {
    if (!this.dialog?.open) return
    if (this.expiry) this.expiry += performance.now() - this.paused
    this.dialog.close()
  }
  private report(i: number) {
    const entry = this.turns.flat()[i]
    if (!entry) return
    this.reviewAt = i
    this.trial = entry.quote
    const rival = this.stage ? 'Vector' : this.rival
    this.modal(
      'Pricing lab',
      inspect(this.hands, this.turns, this.other, i, rival) +
        (this.stage ? '' : button('export', 'Export settled hands', 'Download', 'pt-download')),
    )
  }
  private simulate(q: Quote) {
    const i = this.reviewAt
    this.trial = q
    $('pt-what').innerHTML = whatIf(this.hands[Math.floor(i / 3)], this.turns.flat()[i], i % 3, q)
    this.app.querySelectorAll('.pt-map rect').forEach((el) => el.classList.remove('testing'))
    const mid = this.hands[Math.floor(i / 3)].bursts[i % 3].flow.mid
    this.app
      .querySelector(
        '[data-cell="' + ((q.bid - mid) / tick + radius) + ',' + (radius - (q.ask - mid) / tick) + '"]',
      )
      ?.classList.add('testing')
  }
  private history() {
    this.modal(
      'Match history',
      this.archive.length
        ? '<p>Past matches on this device. Select one to review its prices.</p>' +
            this.archive
              .map((v, i) =>
                button(
                  'log-' + i,
                  `<span>${new Date(v.stamp).toLocaleDateString()} · ${uid(decodeMatch(v.code).seed)}</span><b>${pnl(v.profit)} vs ${signedCash(v.against)}</b>`,
                  'History',
                  'pt-log',
                ),
              )
              .join('')
        : '<p>Finish a match to save it here. Your last 30 matches stay on this device.</p>',
    )
  }
  private restore(i: number) {
    const prev = this.archive[i]
    const m = decodeMatch(prev.code)
    this.close()
    this.seed = m.seed
    this.blitz = m.blitz
    this.ghost = prev.ghost ? decodeMatch(prev.ghost) : undefined
    this.hands = deal(m.seed)
    this.turns = play(this.hands, m.quotes)
    this.other = play(this.hands, this.ghost?.quotes)
    this.mode = 'settled'
    this.hand = 2
    this.draw()
  }
  private async invite() {
    const code = this.final ? this.record : { seed: this.seed, blitz: this.blitz, quotes: [] }
    this.copied = location.origin + location.pathname + '#pit=' + encodeMatch(code)
    try {
      await navigator.clipboard.writeText(this.copied)
      if (this.alive && $('pt-copy'))
        $('pt-copy').textContent = this.final
          ? 'Challenge copied · Your quotes become their opponent.'
          : 'Link copied · Same cards and clients.'
    } catch {
      if (this.alive) {
        this.modal('Copy challenge', '<input id="pt-url" aria-label="Challenge link" readonly>')
        const input = $('pt-url') as HTMLInputElement
        input.value = this.copied
        input.select()
      }
    }
  }
  private exit(home: boolean) {
    if (this.stage) {
      if (home) this.lobby()
      else this.leave()
      return
    }
    if (this.mode === 'lobby' || this.final) {
      if (!home) this.leave()
      else this.lobby()
      return
    }
    this.modal(
      'Leave this match?',
      `<p>The current match will be lost. Finished matches stay in History.</p><div class="pt-actions">${button('close', 'Resume', 'Play', 'action primary')}${button(home ? 'abandon' : 'leave', 'Leave', 'ArrowLeft')}</div>`,
    )
  }
  private clicked = (ev: MouseEvent) => {
    const target = ev.target as Element
    if (target === this.dialog) {
      const r = this.dialog.getBoundingClientRect()
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
        this.close()
      return
    }
    const square = target.closest<SVGRectElement>('[data-cell]')
    if (square && this.trial) {
      const [x, y] = square.dataset.cell!.split(',').map(Number)
      const mid = this.hands[Math.floor(this.reviewAt / 3)].bursts[this.reviewAt % 3].flow.mid
      this.simulate({
        bid: mid + (x - radius) * tick,
        ask: mid + (radius - y) * tick,
        size: this.trial.size,
      })
      return
    }
    const cmd = target.closest<HTMLButtonElement>('button[data-p]')?.dataset.p
    if (!cmd) return
    sound.init()
    sound.key(530, 0.055, 0.038)
    this.action(cmd)
  }
  private action(cmd: string) {
    if (cmd.startsWith('select-') && this.mode === 'lobby') {
      const product = products.find((p) => p === cmd.slice(7))
      if (product && product !== this.product) {
        this.product = product
        this.lobby()
        this.app.querySelector<HTMLButtonElement>('[data-p="' + cmd + '"]')?.focus({ preventScroll: true })
      }
      return
    }
    if (cmd.startsWith('rank-') && this.stage === 'free' && this.dialog?.open) {
      this.dialog
        .querySelectorAll('button[data-p^=rank-]')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === cmd)))
      $('pc-outcome').innerHTML = exploreCard(this.h, this.trades, this.quote, Number(cmd.slice(5)))
      return
    }
    if (cmd.startsWith('pick-') && this.stage && quiz(this.stage)) {
      const feedback = answerFeedback(this.stage, +cmd.slice(5), this.product)
      if (feedback) {
        $('ph-answer').textContent = feedback
        this.app.querySelector('[data-p="' + cmd + '"]')?.classList.add('ph-miss')
        sound.key(244, 0.1)
      } else {
        this.stage = this.stage === 'price' ? 'signal' : 'cover'
        sound.key(880, 0.13)
        this.draw(true)
      }
      return
    }
    if (cmd.startsWith('round-')) return this.report(+cmd.slice(6))
    if (cmd.startsWith('log-')) return this.restore(+cmd.slice(4))
    if (cmd.endsWith('+') || cmd.endsWith('-')) return this.adjust(cmd)
    switch (cmd) {
      case 'why':
        if (this.stage && hasControls(this.stage))
          this.modal(
            'Behind the price',
            explain(this.h, this.trades, this.quote) +
              button('close', 'Back to the hand', 'ArrowLeft', 'action primary'),
          )
        break
      case 'next-hand': {
        const next = products[products.indexOf(this.product) + 1]
        if (this.stage === 'result' && next) this.teach(next)
        break
      }
      case 'lesson':
        this.teach()
        break
      case 'skip-hand':
        this.rememberLesson()
        this.lobby()
        break
      case 'back-step':
        this.rewind()
        break
      case 'deal':
        this.start()
        break
      case 'home':
        this.exit(true)
        break
      case 'quit':
        this.exit(false)
        break
      case 'leave':
        this.close()
        this.leave()
        break
      case 'abandon':
        this.close()
        this.lobby()
        break
      case 'tape':
        this.modal('Order flow', this.tape())
        break
      case 'rules':
        this.modal('Pit rules', ruleText + button('close', 'Got it', 'Check', 'action primary'))
        break
      case 'close':
        this.close()
        break
      case 'history':
        this.history()
        break
      case 'pace':
      case 'pace-fast':
        this.blitz = cmd === 'pace-fast'
        this.lobby()
        break
      case 'daily':
        this.error = ''
        this.seed = day()
        this.ghost = undefined
        this.lobby()
        break
      case 'new':
      case 'again':
        this.error = ''
        this.ghost = undefined
        this.seed = shuffle()
        this.lobby()
        break
      case 'retry':
        this.start()
        break
      case 'continue':
        this.hand++
        this.mode = 'trade'
        this.scanned = -1
        this.next()
        break
      case 'lock':
        this.lock()
        break
      case 'scan':
        if (this.stage) {
          if (this.stage === 'signal') {
            this.stage = 'ask'
            this.scanned = 0
            sound.key(840, 0.12)
            this.draw(true)
          }
          break
        }
        if (this.mode === 'trade' && this.scanned < 0) {
          this.scanned = this.trades.length
          this.app.querySelector('[data-p="scan"]')!.innerHTML = icon('Crosshair', 17) + ' Scan active'
          this.update()
          sound.key(840, 0.12)
        }
        break
      case 'size':
        if (this.mode === 'trade' && (!this.stage || this.stage === 'free') && !doubled(this.trades)) {
          this.quote.size = 3 - this.quote.size
          this.update()
        }
        break
      case 'original':
      case 'optimal': {
        const t = this.turns.flat()[this.reviewAt]
        this.simulate(cmd === 'optimal' ? t.best : t.quote)
        break
      }
      case 'export': {
        const report = {
          version: 1,
          seed: this.seed,
          blitz: this.blitz,
          rival: this.rival,
          units: 'Dollars. Dealer buys are +1. Each response is scaled by quote.size.',
          hands: this.hands.slice(0, this.hand + 1).map((hand, i) => ({
            ...hand,
            player: this.turns[i],
            opponent: this.other[i],
          })),
        }
        const link = document.createElement('a')
        link.download = 'pit-' + uid(this.seed) + '.json'
        link.href = URL.createObjectURL(
          new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
        )
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
        break
      }
      case 'share':
        void this.invite()
        break
    }
  }
  key(e: KeyboardEvent) {
    if (this.dialog?.open) return
    if (e.key === 'Escape') {
      this.exit(false)
      return
    }
    if (this.mode !== 'trade') return
    const binding: Record<string, string> = {
      a: 'b-',
      d: 'b+',
      arrowleft: 'a-',
      arrowright: 'a+',
      x: 'size',
      s: 'scan',
      enter: 'lock',
    }
    const action = binding[e.key.toLowerCase()]
    if (!action) return
    if (
      action === 'lock' &&
      e.target instanceof HTMLButtonElement &&
      e.target.matches(':focus-visible') &&
      !e.target.closest('.pt-adjust')
    )
      return
    e.preventDefault()
    if (e.repeat && !action.endsWith('-') && !action.endsWith('+')) return
    sound.init()
    sound.key(510, 0.055, 0.032)
    this.action(action)
  }
}
