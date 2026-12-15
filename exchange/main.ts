import {
  actions,
  desks,
  Market,
  decisionWindow,
  simulate,
  sizes,
  type Config,
  type RecordRun,
  type Action,
} from './engine'
import { read } from './sound'
import { encode, decode } from './replay'
import {
  analysis,
  book,
  choose,
  cta,
  dashboard,
  fills,
  flow,
  head,
  id,
  lesson,
  lessons,
  metric,
  money,
  num,
  price,
  signed,
  spark,
  time,
  tint,
} from './view'
import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow-condensed/latin-700-italic.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import { Floor } from './world'
import { prefs, sound, save } from './sound'
import { brand, icon, type Glyph } from './icons'
import { symbols } from './textures'
import { random } from './random'
import { Tutorial } from './tutorial'
import { tickerNote, tutorialView } from './tutorial-view'
import './tutorial.css'
import { Pit, pitMark } from './pit/desk'

const el = (id: string) => document.getElementById(id)!
const app = el('app'),
  overlay = el('overlay')
let floor: Floor | undefined
try {
  floor = new Floor(el('world'))
  floor.motion = prefs.motion
  floor.quality = prefs.quality
} catch {
  document.body.classList.add('lite')
}
function btn(id: string, g: Glyph, label: string) {
  return `<button class="ib" data-a="${id}" title="${label}" aria-label="${label}">${icon(g)}</button>`
}
function tools() {
  return `<div class="tools" id="tools">${btn('sound', prefs.sound ? 'Volume2' : 'VolumeX', prefs.sound ? 'Mute audio' : 'Enable audio')}${btn('settings', 'Settings', 'Settings')}${document.fullscreenEnabled ? btn('fullscreen', document.fullscreenElement ? 'Minimize' : 'Maximize', 'Toggle fullscreen') : ''}</div>`
}
function clock() {
  if (el('clock'))
    el('clock').textContent =
      new Date().toLocaleTimeString('en-GB', { hour12: false, timeZone: 'America/New_York' }) + ' ET'
}
setInterval(clock, 1000)
function crawl() {
  const rng = random(819)
  const items = symbols
    .map((s, i) => {
      const up = ![1, 4, 5, 7, 9].includes(i)
      const path = [8]
      for (let j = 0; j < 24; j++)
        path.push(Math.min(17, Math.max(1, path[j] + (rng() - 0.5) * 10 + (up ? -0.7 : 0.7))))
      return `<div class="stock"><b>${s}</b>${(46 + rng() * 280).toFixed(2)}<span class="${up ? 'up' : 'dn'}">${up ? '▲' : '▼'} ${(rng() * 3 + 0.08).toFixed(2)}%</span><svg class="${up ? 'up' : 'dn'}" width="52" height="20"><polyline stroke="currentColor" fill="none" stroke-width="1.25" points="${path.map((y, x) => 2 * x + ',' + y).join(' ')}"/></svg></div>`
    })
    .join('')
  return '<div class="ticker" aria-hidden="true"><div>' + items + items + '</div></div>'
}
function home() {
  document.body.dataset.screen = 'home'
  app.innerHTML = `<header>${brand}${tools()}</header>
  <main class="home">
    <div class="title"><h1>Market<br><em>Maker</em></h1></div>
    <div class="tag">Market making simulator</div>
    <nav>
      <button data-a="begin" class="menu primary">${icon('Play', 22)}Start trading<span>${icon('ChevronsRight', 26)}</span></button>
      <button data-a="demo" class="menu" aria-haspopup="dialog">${icon('CirclePlay', 22)}Watch demo<span class="duration" aria-label="2 minutes">2:00</span></button>
      <button data-a="pit" class="menu pit-entry">${pitMark}The Pit<span class="duration">PRO</span></button>
      <button data-a="guide" class="menu">${icon('BookOpen', 22)}How to play<span>${icon('ChevronRight', 20)}</span></button>
      <button data-a="history" class="menu">${icon('Trophy', 22)}Desk records<span>${icon('ChevronRight', 20)}</span></button>
    </nav>
  </main>
  <div class="city">${icon('MapPin', 15)} New York <i></i><time id="clock"></time></div>${crawl()}`
  clock()
}
let pit: Pit | undefined
type Screen = 'pit' | 'home' | 'tutorial' | 'live' | 'review' | 'results'
let screen: Screen = 'home'
let practice: Tutorial
let introduced = read('tutorial-v1', false)
let popup = '',
  page = 0,
  returnTo = ''
let market: Market, record: RecordRun, finished: Market
let acc = 0,
  previous = 0,
  ready = 0,
  coach = 0,
  priorCount = 0
let alternate: Market | undefined
let playing = false,
  speed = 1,
  orderIndex = 0
let waitingForOrder = false
let saved = read<{ log: string; date: number; score: number; pnl: number }[]>('records', [])
let config: Config = { desk: 0, seed: newSeed() }
function newSeed() {
  return Math.floor(Math.random() * 36 ** 5)
}
function enterPit(code = '') {
  change('pit')
  returnTo = ''
  pit = new Pit(app, floor, exit, code)
}
function change(next: Screen) {
  pit?.destroy()
  pit = undefined
  waitingForOrder = false
  app.classList.remove('depthmode')
  document.body.dataset.screen = screen = next
  if (floor) {
    floor.training = next === 'tutorial'
    floor.play = floor.training || next === 'live' || next === 'review'
    floor.chart = null
  }
  sound.live = next === 'live'
  sound.update()
  close()
}
function put(key: string, value: string) {
  const node = el(key)
  if (node && node.innerHTML !== value) node.innerHTML = value
}
function show(name: string, title: string, content: string, cls = '') {
  if (popup === 'demo') stopDemo()
  sound.speech?.stop()
  popup = name
  overlay.innerHTML = `<div class="shade"><section class="modal ${cls}" role="dialog" aria-modal="true" aria-label="${title}"><div class="modalhead"><h2>${title}</h2>${btn('close', 'X', 'Close')}</div>${content}</section></div>`
  app.inert = true
  document.body.classList.add('modal-open')
  sound.demo = name === 'demo'
  sound.live = false
  sound.update()
}
function close() {
  const wasDemo = popup === 'demo'
  if (wasDemo) stopDemo()
  popup = ''
  overlay.innerHTML = ''
  app.inert = false
  if (wasDemo) app.querySelector<HTMLButtonElement>('[data-a="demo"]')?.focus()
  document.body.classList.remove('modal-open')
  previous = performance.now()
  sound.live = screen === 'live'
  sound.update()
}
function stopDemo() {
  sound.demo = false
  const video = overlay.querySelector('video')
  if (!video) return
  video.pause()
  video.removeAttribute('src')
  video.load()
}
function watchDemo() {
  returnTo = ''
  show(
    'demo',
    'Watch demo',
    `<video controls playsinline poster="/demo/cover.jpg" aria-label="Market Maker walkthrough" src="/demo/market-maker.mp4">
      <track kind="captions" srclang="en" label="English" src="/demo/market-maker.en.vtt" ${prefs.sound ? '' : 'default'}>
    </video>
    <p hidden role="alert">Video unavailable. <a href="/demo/market-maker.mp4" target="_blank" rel="noopener">Open the demo in a new tab</a></p>`,
    'demo',
  )
  const video = overlay.querySelector('video')!
  const heading = overlay.querySelector('.modalhead h2')!
  video.muted = !prefs.sound
  video.onended = () => {
    heading.innerHTML = cta('begin', 'Start trading', 'Play')
  }
  video.onplay = () => {
    heading.textContent = 'Watch demo'
  }
  video.onerror = () => {
    overlay.querySelector('p[role="alert"]')?.removeAttribute('hidden')
  }
  video.focus()
  // Native controls remain available if the browser requires another tap.
  void video.play().catch(() => {})
}
function exit() {
  alternate = undefined
  change('home')
  home()
  if (location.hash) history.replaceState(null, '', location.pathname)
}
function back() {
  if (popup === 'results') {
    exit()
    return
  }
  if (popup === 'pause') {
    close()
    return
  }
  if (returnTo === 'pause') {
    pause()
    return
  }
  if (returnTo === 'results') {
    results()
    return
  }
  close()
}
function select() {
  if (screen !== 'home') exit()
  returnTo = ''
  show(
    'select',
    'Select a desk',
    choose(
      config,
      desks.map((_, i) =>
        Math.max(0, ...saved.filter((x) => x.log.startsWith('v1_' + i + '_')).map((s) => s.score)),
      ),
    ),
    'wide',
  )
}
function manual() {
  const practiceLink =
    screen === 'home' && page === 0
      ? `<button data-a="tutorial" class="practice-link">${icon('GraduationCap', 23)}${introduced ? 'Replay tutorial' : 'Try the interactive tutorial'}${icon('ArrowRight', 18)}</button>`
      : ''
  show('guide', 'How to play', practiceLink + lesson(page))
}
function begin() {
  if (introduced) select()
  else openTutorial()
}
function openTutorial() {
  change('tutorial')
  returnTo = ''
  practice = new Tutorial()
  app.innerHTML = `<div class="practice">
    <header>${brand}<div class="tools">
      <button data-a="skip" id="skip">Skip tutorial ${icon('SkipForward', 15)}</button>
      <button id="mute" class="ib" data-a="sound" aria-label="Toggle sound">${icon(prefs.sound ? 'Volume2' : 'VolumeX')}</button>
      ${btn('exit', 'X', 'Back to menu')}
    </div></header>
    <main id="exercise" aria-labelledby="practice-title"></main>
    <div id="practice-ticker" aria-hidden="true"></div>
  </div>`
  paintTutorial()
}
function markIntroduced() {
  introduced = true
  save('tutorial-v1', true)
}
function paintTutorial() {
  if (floor) floor.chart = practice.market.plot
  el('exercise').innerHTML = tutorialView(practice)
  put('practice-ticker', tickerNote(practice))
  put('skip', practice.comparison ? 'Choose a desk' : 'Skip tutorial ' + icon('SkipForward', 15))
  el('practice-title').focus({ preventScroll: true })
  el('exercise').scrollTop = 0
}
function teach(action: string) {
  const {
    stage,
    market: { trades },
  } = practice
  const prior = trades.length
  practice.choose(action)
  if (stage === practice.stage) {
    put('practice-hint', practice.hint)
    return
  }
  const next = practice.market
  if (practice.comparison) {
    markIntroduced()
    sound.play('bell')
  } else if (next.trades.length > prior && action !== 'back') {
    const qty = next.trades.at(-1)!.qty
    floor?.pulse(qty)
    sound.play('fill', qty > 0 ? -0.52 : 0.52, qty > 0 ? 0.95 : 1.24)
  }
  paintTutorial()
}
function settings() {
  const range = (id: string, title: string, v: number) =>
    `<label class="range">${title}<input type="range" id="${id}" min="0" max="100" value="${Math.round(v * 100)}"><output>${Math.round(v * 100)}%</output></label>`
  show(
    'settings',
    'Settings',
    `<div class="settings">
  ${head('Audio mix · ElevenLabs')}
  ${range('music', 'Music', prefs.music)}${range('effects', 'Floor & effects', prefs.effects)}
  <label class="range">Desk voice<input id="voice" type="checkbox" ${read('voice', true) ? 'checked' : ''}></label>
  <label class="range">Enable audio<input id="enabled" type="checkbox" ${prefs.sound ? 'checked' : ''}></label>
  ${head('Display')}
  <label class="range">Camera motion<input id="motion" type="checkbox" ${prefs.motion ? 'checked' : ''}></label>
  <label class="range">Render quality<select id="quality">${[
    [1, 'Full'],
    [0.76, 'Balanced'],
    [0.53, 'Performance'],
  ]
    .map(([n, l]) => `<option value="${n}" ${n === prefs.quality ? 'selected' : ''}>${l}</option>`)
    .join('')}</select></label>
  ${cta('close', 'Done', 'Check')}</div>`,
  )
}
function updateTools() {
  if (el('tools')) el('tools').outerHTML = tools()
  if (el('mute')) el('mute').innerHTML = icon(prefs.sound ? 'Volume2' : 'VolumeX')
}
function updatePrefs() {
  if (floor) {
    floor.motion = prefs.motion
    floor.quality = prefs.quality
    floor.w = 0
  }
  document.body.classList.toggle('still', !prefs.motion)
  save('prefs', prefs)
  sound.init()
  sound.update()
  updateTools()
}
function records() {
  returnTo = ''
  const list = saved
    .map((run, i) => {
      const { config: c } = decode(run.log)
      return `<button data-a="history${i}" class="rowrec"><div><b>${desks[c.desk].title}</b><small>${new Date(run.date).toLocaleDateString()} · ${id(c.seed)}</small></div><b class="${tint(run.pnl)}">${money(run.pnl)}</b><b>${run.score} pts</b>${icon('ChevronRight', 16)}</button>`
    })
    .join('')
  show(
    'history',
    'Desk records',
    saved.length
      ? `<p>Latest 30 shifts on this browser. Select one to review or replay.</p><div class="history">${list}</div>`
      : `<div class="emptyrec">${icon('Trophy', 42)}<h3>Your first shift awaits</h3><p>Finish a shift to save its score and replay here. Records stay in this browser.</p>${cta('select', 'Choose a desk')}</div>`,
  )
}
function pause() {
  returnTo = ''
  show(
    'pause',
    'Session paused',
    `<div class="paused">
 ${head(market.spec.title + ' &nbsp; / &nbsp; ' + id(market.config.seed))}
 <div class="row">${metric('Time left', time(Math.ceil((market.duration - market.tick) / 10)))}${metric('P&L', money(market.pnl))}${metric('Goal', '$' + market.spec.target)}</div>
 <p>Fill ${num(market.spec.goal)} quote shares. Finish with at least $${market.spec.target} after closing costs.</p>
 <div class="buttons">${cta('close', 'Resume', 'Play')}${cta('guide', 'How to play', 'BookOpen', false)}${cta('settings', 'Settings', 'Settings', false)}${cta('retry', 'Restart', 'RotateCcw', false)}${cta('exit', 'Leave desk', 'ArrowLeft', false)}</div></div>`,
  )
}
function start(cfg: Config, takeover = false) {
  const firstShift = screen === 'tutorial' || (popup === 'pause' && !!el('layout'))
  alternate = takeover ? finished : undefined
  config = cfg
  if (!takeover) market = new Market(cfg)
  change('live')
  waitingForOrder = firstShift
  ready = firstShift ? 0 : 3
  acc = 0
  priorCount = market.trades.length
  coach = cfg.desk === 0 && !takeover ? 1 : 0
  app.innerHTML = dashboard(
    market,
    `<div class="tools"><button id="mute" class="ib" data-a="sound" aria-label="Toggle sound">${icon(prefs.sound ? 'Volume2' : 'VolumeX')}</button>${btn('pause', 'Pause', 'Pause session')}</div>`,
  )
  if (firstShift) {
    const desk = app.querySelector('.desk')!
    desk.classList.add('simple')
    desk.insertAdjacentHTML(
      'beforeend',
      `<button id="layout" data-a="layout" aria-expanded="false">${icon('Layers', 16)}Full desk</button>`,
    )
  }
  sound.key(340, 0.23)
  draw()
}
function post() {
  record = { v: 1, config: market.config, orders: market.commands }
  finished = market
  if (!alternate)
    saved.unshift({ log: encode(record), date: Date.now(), score: market.score, pnl: market.pnl })
  saved = saved.slice(0, 30)
  save('records', saved)
  sound.play('bell')
  results()
}
function results() {
  change('results')
  returnTo = ''
  app.innerHTML = ''
  show('results', 'Desk report', analysis(finished, record, alternate), 'wide')
}
function review() {
  change('review')
  playing = true
  speed = 1
  orderIndex = 0
  acc = 0
  market = new Market(record.config)
  priorCount = 0
  app.innerHTML = dashboard(
    market,
    `<div class="tools">${btn('report', 'X', 'Back to report')}</div>`,
    true,
  )
  document.querySelector('.console')!.innerHTML = `
 <div class="replayarea">
  <div class="duo"><span id="move"></span><span>Final ${money(finished.pnl)}</span></div>
  <div class="scrub"><div id="trace"></div><input type="range" id="seek" min="0" max="${finished.duration}" value="0" aria-label="Replay position"></div>
 </div>
 <div class="reviewtools">${btn('rewind', 'SkipBack', 'Back to start')}<button class="ib" id="run" data-a="run" aria-label="Play or pause"></button><button class="ib" id="speed" data-a="speed">1×</button><button class="action primary" data-a="branch" id="branch">Take over ${icon('Play', 15)}</button></div>`
  draw()
}
function seek(tick: number) {
  market = simulate(record, tick)
  orderIndex = market.commands.length
  priorCount = market.trades.length
  draw()
}
const instruction: Record<Action, string> = {
  tighten: 'Tightened spread',
  widen: 'Widened spread',
  down: 'Shifted quotes lower',
  up: 'Shifted quotes higher',
  smaller: 'Cut size',
  bigger: 'Raised size',
  flat: 'Flattened',
  hedge: 'Hedged index',
  center: 'Centered quotes',
  take: 'Took block',
  pass: 'Declined block',
  pull: 'Toggled quotes',
}
function replayStep() {
  while (record.orders[orderIndex]?.[0] === market.tick) market.act(record.orders[orderIndex++][1])
  market.step()
  if (market.done) playing = false
}
function notify(label: string) {
  put('message', label)
  el('message')?.classList.toggle('visible', !!label)
}
function signal() {
  const m = market
  if (ready > 0)
    return `<div class="ready">${head(alternate ? 'Take over · ' + time(m.tick / 10) : m.spec.symbol + ' &nbsp; / &nbsp; ' + m.spec.title)}<strong>${Math.ceil(ready)}</strong><p>Earn $${m.spec.target} · Quote ${num(m.spec.goal)} shares</p></div>`
  if (m.block) {
    const b = m.block
    return `<div class="block"><div class="duo">${head('Block offer')}<b id="expires"></b></div>
   <h4>You ${b.qty > 0 ? 'buy' : 'sell'} ${Math.abs(b.qty)} at $${price(b.price)}</h4><small id="blockedge"></small>
   ${screen === 'review' ? '' : '<div class="feet">' + cta('pass', 'Pass [N]', 'X', false) + cta('take', 'Take [Y]', 'Check') + '</div>'}</div>`
  }
  let title = m.phase.title,
    note = m.phase.note
  if (coach) {
    if (waitingForOrder) {
      title = 'First shift · Clock paused'
      note = `Trade ${m.spec.goal} shares and earn $${m.spec.target}. Adjust Spread with − to start.`
    } else if (m.pulled) {
      title = 'Resume your quotes'
      note = 'Press Space or Resume to rejoin the order book.'
    } else if (coach === 1 && m.spread <= 6) {
      title = '01 · Quotes are live'
      note = 'Wait for a client order. A buy adds stock and a sale reduces it.'
    } else if (coach === 1) {
      title = '01 · Win your first fill'
      note = 'Tap − under Spread or press A to tighten to 6¢. Your bid buys and your ask sells.'
    } else if (coach === 2) {
      title = '02 · Steer your stock'
      note =
        m.position > 0
          ? 'You own shares. Decrease skew to attract buyers.'
          : m.position < 0
            ? 'You’re short. Increase skew to attract sellers.'
            : 'Adjust skew to change which side is more likely to fill.'
    } else if (coach === 3) {
      title = '03 · Offset your risk'
      note = m.risk
        ? 'Tap Hedge or press H to offset net exposure with the index.'
        : 'Your book is balanced. Hedge the next position with H.'
    } else {
      title = '04 · Run the desk'
      note = 'Watch net risk as orders come in. Your hedge stays in place until you change it.'
    }
  } else if (Math.abs(m.position) >= m.spec.limit * 0.92) {
    title = 'Stock limit near'
    note =
      m.position > 0
        ? 'Lower skew to encourage sales or flatten your position.'
        : 'Raise skew to encourage buys or flatten your position.'
  }
  return `<div class="news ${m.phase.vol > 1.4 ? 'hot' : ''}"><b>${icon(coach ? 'GraduationCap' : 'Radio', 17)}${title}</b><p>${note}</p></div>`
}
function draw() {
  const m = market,
    rev = screen === 'review'
  if (floor) floor.chart = m.plot
  const stat = (id: string, v: string, cls = '') => {
    put(id, v)
    el(id).className = cls
  }
  stat('mid', '$' + price(m.mid), tint(m.mid - m.origin))
  stat('pnl', money(m.pnl) + (el('layout') ? '<small> / $' + m.spec.target + '</small>' : ''), tint(m.pnl))
  put('vol', num(m.quoteVolume) + '<small> / ' + num(m.spec.goal) + '</small>')
  stat('net', String(signed(m.risk)), Math.abs(m.risk) > m.spec.limit * 0.68 ? 'dn' : '')
  stat(
    'time',
    time(rev ? Math.floor(m.tick / 10) : Math.ceil((m.duration - m.tick) / 10)),
    m.duration - m.tick <= 100 ? 'dn' : '',
  )
  el('risk').style.setProperty('--r', Math.min(100, (Math.abs(m.risk) / m.spec.limit) * 100) + '%')
  if (ready || !m.block || !el('expires')) put('signal', signal())
  if (m.block) {
    put('expires', ((m.block.until - m.tick) / 10).toFixed(1) + 's')
    const projected = m.block.qty + m.position,
      over = Math.abs(projected) > m.spec.limit
    put(
      'blockedge',
      'Edge vs mid ' +
        money((m.mid - m.block.price) * m.block.qty) +
        ' · ' +
        (over ? 'Over limit ' : 'Stock ') +
        signed(projected),
    )
    el('blockedge')?.classList.toggle('dn', over)
    const take = document.querySelector<HTMLButtonElement>('[data-a="take"]')
    if (take) take.disabled = over
  }
  put('book', book(m))
  put('flow', flow(m))
  put('fills', fills(m))
  put('count', String(m.trades.length))
  const gap = m.future - m.mid
  put(
    'versus',
    alternate && !rev ? 'vs original ' + money(m.pnl - alternate.path[Math.floor(m.tick / 5)]) : '',
  )
  put(
    'positions',
    `<div class="duo">Stock<b>${signed(m.position)} / ${m.spec.limit}</b></div><div class="duo">Index hedge<b>${signed(m.hedgePos)}</b></div><div class="duo">Index gap<b class="${tint(gap)}">${signed(gap)}¢</b></div>`,
  )
  put(
    'smallrisk',
    `Stock ${signed(m.position)} &nbsp; Hedge ${signed(m.hedgePos)}<span class="gap"> &nbsp; Gap ${signed(gap)}¢</span>`,
  )
  const quote = (label: string, n: number) => `<label>${label}</label><b>${n ? '$' + price(n) : 'Off'}</b>`
  put('bid', quote('Bid · Buy', m.bidPx))
  put('ask', quote('Ask · Sell', m.askPx))
  if (!floor) put('hit', spark(m.bars.map((b) => b.c - m.origin)))
  if (rev) {
    const last = m.commands.at(-1)
    put('move', last ? time(last[0] / 10) + ' · ' + instruction[last[1]] : 'Opening quotes')
    put('trace', spark(finished.path, [], m.tick / m.duration))
    ;(el('seek') as HTMLInputElement).value = String(m.tick)
    ;(el('branch') as HTMLButtonElement).disabled = m.done
    put('run', icon(playing ? 'Pause' : 'Play'))
    put('speed', speed + '×')
    put('message', `Spread ${m.spread}¢ · Skew ${signed(m.skew)}¢ · Size ${sizes[m.size]}`)
    el('message').classList.add('visible')
  } else {
    put('spread', m.spread + '¢')
    put('skew', signed(m.skew) + '¢')
    put('size', String(sizes[m.size]))
    put('pull', `<kbd>Space</kbd><span>${m.pulled ? 'Resume' : 'Pull quotes'}</span>`)
    el('pull').classList.toggle('resume', m.pulled)
    el('flat').title = 'Estimated cost $' + price(m.sweepCost())
    ;(el('flat') as HTMLButtonElement).disabled = !m.position && !m.hedgePos
    ;(el('hedge') as HTMLButtonElement).disabled = !m.risk
    for (const key of ['spread', 'skew', 'hedge'])
      el(key === 'hedge' ? key : 'ctrl-' + key).classList.toggle(
        'coach',
        !ready && coach === ['spread', 'skew', 'hedge'].indexOf(key) + 1,
      )
    el('ctrl-skew').classList.toggle('raise', m.position < 0)
    notify(m.until > m.tick ? m.message : m.pulled ? 'Quotes pulled' : '')
  }
  if (m.trades.length > priorCount) {
    const f = m.trades.at(-1)!
    floor?.pulse(f.qty)
    if (!rev || speed === 1) sound.play('fill', f.qty > 0 ? -0.52 : 0.52, f.qty > 0 ? 0.95 : 1.24)
    if (floor)
      put(
        'hit',
        `<b class="${tint(f.qty)}">${f.qty > 0 ? 'Bought' : 'Sold'} ${Math.abs(f.qty)} · $${price(f.price)}</b>`,
      )
    el('hit')
      .getAnimations()
      .forEach((a) => a.cancel())
    if (!floor) {
      priorCount = m.trades.length
      return
    }
    if (prefs.motion)
      el('hit').animate(
        [
          { opacity: 1, transform: 'translate(-50%,0)' },
          { opacity: 0, transform: 'translate(-50%,-34px)' },
        ],
        { duration: 950 },
      )
    else el('hit').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650 })
  }
  priorCount = m.trades.length
}
function loop(now: number) {
  requestAnimationFrame(loop)
  const delta = Math.min(0.5, Math.max(0, (now - previous) / 1000))
  previous = now
  if (
    document.hidden ||
    popup ||
    waitingForOrder ||
    !(screen === 'live' || (screen === 'review' && playing))
  )
    return
  if (ready > 0) {
    const prior = Math.ceil(ready)
    ready = Math.max(0, ready - delta)
    if (prior !== Math.ceil(ready)) {
      if (ready === 0) {
        sound.play('bell')
        if (coach === 1) sound.say('open')
      } else sound.key(340, 0.23)
      draw()
    }
    return
  }
  acc += delta * (screen === 'review' ? speed : 1)
  if (acc < 0.1) return
  while (acc >= 0.1 && !market.done) {
    acc -= 0.1
    if (screen === 'review') replayStep()
    else {
      const prev = market.phase,
        b = market.block
      market.step()
      if (!b && market.block) {
        sound.play('surge')
        sound.say('block')
      }
      if (prev !== market.phase) {
        const phase = market.phase
        if (phase.shock || phase.title.includes('Data')) sound.play('surge')
        if (phase.shock) sound.say('rush')
        else if (phase.title.includes('Data')) sound.say('news')
        else if (phase.title.includes('Closing')) sound.say('close')
        else if (phase.bias) sound.say(phase.bias > 0 ? 'buyer' : 'seller')
      }
      if (coach === 1 && market.spread <= 6 && market.quoteVolume > 0) coach = 2
      if ((coach === 4 && market.until + 28 < market.tick) || market.tick >= 250) coach = 0
    }
  }
  if (screen === 'live' && market.done) {
    post()
    return
  }
  draw()
}
function command(a: Action) {
  if (screen !== 'live' || popup || ready > 0) return
  if (waitingForOrder) {
    if (['hedge', 'flat', 'center', 'pass', 'take'].includes(a)) return
    waitingForOrder = false
    previous = performance.now()
    sound.play('bell')
    sound.say('open')
  }
  if (['smaller', 'bigger', 'flat'].includes(a) && app.querySelector('.desk.simple')) runAction('layout')
  market.act(a)
  if (coach === 2 && ((a === 'down' && market.position >= 0) || (a === 'up' && market.position <= 0)))
    coach = 3
  if (coach === 3 && a === 'hedge' && market.hedgePos) coach = 4
  sound.key(a === 'pull' ? 200 : 460)
  draw()
}
function deskConfig() {
  const seed = (el('seed') as HTMLInputElement).value.trim()
  if (!/^[a-z0-9]{1,6}$/i.test(seed)) {
    put('hint', 'Use 1–6 letters or numbers.')
    return
  }
  const cfg: Config = { desk: config.desk, seed: parseInt(seed, 36) }
  if (cfg.desk === 4)
    for (const key of ['flow', 'latency', 'vol'] as const) cfg[key] = +(el(key) as HTMLSelectElement).value
  return cfg
}
function runAction(a: string) {
  if (screen === 'tutorial' && a.startsWith('try-')) {
    teach(a.slice(4))
    return
  }
  if (actions.includes(a as Action)) {
    command(a as Action)
    return
  }
  if (a.startsWith('desk')) {
    config.seed = deskConfig()?.seed ?? config.seed
    config.desk = +a.slice(-1)
    select()
    return
  }
  if (a.startsWith('history') && a.length > 7) {
    record = decode(saved[+a.slice(7)].log)
    finished = simulate(record)
    market = finished
    results()
    return
  }
  switch (a) {
    case 'pit':
      enterPit()
      break
    case 'begin':
      begin()
      break
    case 'tutorial':
      openTutorial()
      break
    case 'skip':
      markIntroduced()
      select()
      break
    case 'first-shift':
      start({ desk: 0, seed: newSeed() })
      break
    case 'demo':
      watchDemo()
      break
    case 'select':
      select()
      break
    case 'start': {
      const cfg = deskConfig()
      if (cfg) start(cfg)
      break
    }
    case 'copydesk': {
      const cfg = deskConfig()
      if (!cfg) return
      const url =
        location.origin +
        location.pathname +
        '#desk=' +
        encode({ v: 1, config: cfg, orders: [] }).slice(0, -1)
      if (navigator.clipboard)
        navigator.clipboard
          .writeText(url)
          .then(() => put('hint', 'Challenge link copied'))
          .catch(() => prompt('Copy this desk link', url))
      else prompt('Copy this desk link', url)
      break
    }
    case 'moment': {
      const m = decisionWindow(finished.path)
      review()
      playing = false
      seek(Math.max(0, m.startTick - 15))
      break
    }
    case 'random':
      config.seed = newSeed()
      ;(el('seed') as HTMLInputElement).value = id(config.seed)
      break
    case 'exit':
      exit()
      break
    case 'guide':
      returnTo = popup
      page = 0
      manual()
      break
    case 'next':
      page = Math.min(lessons.length - 1, page + 1)
      manual()
      break
    case 'prev':
      page = Math.max(0, page - 1)
      manual()
      break
    case 'learned':
      if (screen === 'home') select()
      else back()
      break
    case 'history':
      records()
      break
    case 'close':
      back()
      break
    case 'retry':
      start({ ...market.config })
      break
    case 'again':
      config = { desk: Math.min(finished.config.desk + 1, 3), seed: newSeed() }
      select()
      break
    case 'pause':
      pause()
      break
    case 'settings':
      returnTo = popup
      settings()
      break
    case 'sound':
      prefs.sound = !prefs.sound
      updatePrefs()
      break
    case 'fullscreen':
      void (
        document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
      ).catch(() => {})
      break
    case 'share': {
      const url = location.origin + location.pathname + '#run=' + encode(record)
      if (navigator.clipboard)
        navigator.clipboard
          .writeText(url)
          .then(() =>
            put(
              'sharestatus',
              'Replay link copied. Anyone with this link can replay your actions or try this tape.',
            ),
          )
          .catch(() => prompt('Copy this replay link', url))
      else prompt('Copy this replay link', url)
      break
    }
    case 'download': {
      const a = document.createElement('a')
      const data = {
        record,
        units: 'Prices and P&L in cents. One tick is 100 ms. Positive quantities are purchases.',
        score: finished.score,
        components: finished.components,
        pnl: finished.pnl,
        quoteShares: finished.quoteVolume,
        peakNet: finished.peakRisk,
        maxDrawdown: finished.drawdown,
        competitiveTicks: finished.competitive,
        blocksTaken: finished.accepted,
        blocksPassed: finished.passed,
        markoutPerShare: finished.marked ? finished.markout / finished.marked : null,
        equityEvery500ms: finished.path,
        netExposureEvery500ms: finished.inventory,
        fills: finished.trades,
      }
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      a.download = 'mm-learn-' + id(finished.config.seed) + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      break
    }
    case 'review':
      review()
      break
    case 'branch':
      if (!market.done) start(market.config, true)
      break
    case 'depth':
      el('app').classList.toggle('depthmode')
      break
    case 'layout': {
      app.classList.remove('depthmode')
      const simple = app.querySelector('.desk')!.classList.toggle('simple')
      el('layout').setAttribute('aria-expanded', String(!simple))
      put('layout', icon('Layers', 16) + (simple ? 'Full desk' : 'Simple desk'))
      break
    }
    case 'rewind':
      seek(0)
      break
    case 'run':
      if (market.done) seek(0)
      playing = !playing
      draw()
      break
    case 'speed':
      speed = speed === 1 ? 2 : speed === 2 ? 4 : 1
      draw()
      break
    case 'report':
      results()
      break
  }
}
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-a]')
  if (!b) {
    if ((e.target as HTMLElement).classList.contains('shade') && popup !== 'results') back()
    return
  }
  if (b.dataset.a !== 'demo' && popup !== 'demo') {
    sound.init()
    sound.key(650)
  }
  runAction(b.dataset.a!)
})
document.addEventListener('pointerover', (e) => {
  const target = (e.target as HTMLElement).closest('button')
  if (target && !target.contains(e.relatedTarget as Node | null)) sound.key(710, 0.045, 0.026)
})
document.addEventListener('input', (e) => {
  const node = e.target as HTMLInputElement
  switch (node.id) {
    case 'seek':
      playing = false
      seek(+node.value)
      return
    case 'voice':
      save('voice', node.checked)
      if (!node.checked) sound.speech?.stop()
      break
    case 'enabled':
      prefs.sound = node.checked
      break
    case 'quality':
      prefs.quality = +node.value
      break
    case 'music':
    case 'effects':
      prefs[node.id] = +node.value / 100
      node.nextElementSibling!.textContent = node.value + '%'
      break
    case 'motion':
      prefs.motion = node.checked
      break
    default:
      return
  }
  updatePrefs()
})
document.addEventListener('fullscreenchange', updateTools)
const keys: Record<string, Action> = {
  a: 'tighten',
  d: 'widen',
  arrowleft: 'down',
  arrowright: 'up',
  z: 'smaller',
  x: 'bigger',
  f: 'flat',
  h: 'hedge',
  c: 'center',
  ' ': 'pull',
  y: 'take',
  n: 'pass',
}
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (pit) return pit.key(e)
  const k = e.key.toLowerCase()
  if (k === 'escape') {
    if (popup) back()
    else if (screen === 'tutorial') exit()
    else if (screen === 'live') pause()
    else if (screen === 'review') results()
    return
  }
  if (popup) {
    if (k === 'enter' && popup === 'select' && !(e.target instanceof HTMLButtonElement)) runAction('start')
    if (k === 'p' && popup === 'pause') close()
    if (popup === 'guide' && (k === 'arrowleft' || k === 'arrowright'))
      runAction(k === 'arrowleft' ? 'prev' : 'next')
    return
  }
  if (screen === 'tutorial') {
    if (!e.repeat && keys[k]) teach(keys[k])
    return
  }
  if (screen === 'home' && k === 'enter' && !(e.target instanceof HTMLButtonElement)) {
    sound.init()
    begin()
  }
  if (screen === 'review' && k === ' ') {
    e.preventDefault()
    runAction('run')
  }
  if (screen !== 'live') return
  if (k === 'p') {
    pause()
    return
  }
  if (!keys[k]) return
  e.preventDefault()
  if (e.repeat && [' ', 'f', 'h', 'y', 'n'].includes(k)) return
  command(keys[k])
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'live' && !popup) pause()
})
function openLink() {
  alternate = undefined
  if (location.hash === '#pit' || location.hash.startsWith('#pit=')) {
    enterPit(location.hash.slice(5))
  } else if (location.hash === '#tutorial') {
    openTutorial()
  } else if (location.hash.startsWith('#desk=')) {
    try {
      config = decode(location.hash.slice(6) + '-').config
      change('home')
      home()
      select()
      if (config.desk === 4)
        for (const key of ['flow', 'latency', 'vol'] as const)
          (el(key) as HTMLSelectElement).value = String(config[key])
    } catch {
      exit()
      show(
        'error',
        'Invalid tape',
        '<p>This desk link is incomplete. You can still select a desk from the menu.</p>',
      )
    }
  } else if (location.hash.startsWith('#run=')) {
    try {
      record = decode(location.hash.slice(5))
      finished = simulate(record)
      market = finished
      results()
    } catch {
      exit()
      show(
        'error',
        'Invalid replay',
        '<p>This replay is incomplete. Check the link or start a new session.</p>',
      )
    }
  } else exit()
}
window.addEventListener('hashchange', openLink)
document.body.classList.toggle('still', !prefs.motion)
openLink()
requestAnimationFrame(loop)
