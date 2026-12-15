import { icon } from './icons'
import { cta, money, price, signed } from './view'
import type { Tutorial, Stage } from './tutorial'

const chapter: Record<Stage, number> = {
  quote: 1,
  spread: 2,
  closer: 2,
  skew: 3,
  profit: 3,
  risk: 4,
  result: 4,
}
const title: Record<Stage, string> = {
  quote: 'Your first <em>quote</em>',
  spread: 'Tighten the <em>spread</em>',
  closer: 'Tighten the <em>spread</em>',
  skew: 'You bought <em>50 shares</em>',
  profit: 'Your first <em>profit</em>',
  risk: 'Hold or <em>hedge?</em>',
  result: 'The market <em>fell</em>',
}

function quoteTiles(t: Tutorial) {
  const choose = t.stage === 'quote'
  const tag = choose ? 'button' : 'div'
  const tile = (side: string, label: string, value: number) =>
    `<${tag} class="practice-price ${side}" ${choose ? 'data-a="try-' + side + '"' : ''}>
       <span>${label}${choose ? icon('ArrowRight', 18) : ''}</span><b>$${price(value)}</b>
     </${tag}>`
  const m = t.market
  const bid = m.position
    ? tile('bid', 'Bought · 50', m.trades[0].price)
    : tile('bid', 'Bid · You buy', m.bidPx)
  return `<div class="practice-pair">${bid}${tile('ask', 'Ask · You sell', m.askPx)}</div>`
}

function control(t: Tutorial) {
  const skew = t.stage === 'skew'
  const name = skew ? 'Skew' : 'Spread'
  const value = skew ? signed(t.market.skew) : t.market.spread
  return `<div class="practice-control">
    <button data-a="try-${skew ? 'down' : 'tighten'}" aria-label="Decrease ${name}" class="primary">− <kbd>${skew ? '←' : 'A'}</kbd></button>
    <span>${name} <b>${value}¢</b></span>
    <button data-a="try-${skew ? 'up' : 'widen'}" aria-label="Increase ${name}">+ <kbd>${skew ? '→' : 'D'}</kbd></button>
  </div>`
}

function explanation(t: Tutorial) {
  const m = t.market
  switch (t.stage) {
    case 'quote':
      return 'You set two prices for NOVA shares. Your <strong>bid</strong> is what you’ll pay. Your <strong>ask</strong> is what you’ll sell for.'
    case 'spread':
    case 'closer':
      return 'Sellers trade at your bid. Buyers trade at your ask. The gap between them is the <strong>spread</strong>.'
    case 'skew':
      return `A seller took your bid at <strong>$${price(m.trades[0].price)}</strong>. The ${m.position} shares you own are your <strong>inventory</strong>.`
    case 'profit':
      return `You bought at <strong>$${price(m.trades[0].price)}</strong> and sold at <strong>$${price(m.trades[1].price)}</strong>. You’re back to zero shares and keep the difference, less fees.`
    case 'risk':
      return `You bought another <strong>${m.position} shares</strong>. If NOVA falls, you lose money.`
    case 'result':
      return `NOVA fell <strong>${-t.comparison!.move}¢</strong> per share. Compare the change in profit and loss (P&amp;L).`
  }
}

function task(t: Tutorial) {
  const m = t.market
  switch (t.stage) {
    case 'quote':
      return `<p class="prompt">A client wants to sell you 50 shares. Which price applies?</p>
        ${quoteTiles(t)}`
    case 'spread':
    case 'closer':
      return `${quoteTiles(t)}
        <p class="prompt">${t.stage === 'spread' ? 'Use − to narrow the spread to 6¢. A higher bid helps you compete for the sale.' : 'Now 8¢. One more tap on − gets you to 6¢.'}</p>
        ${control(t)}`
    case 'skew':
      return `${quoteTiles(t)}
        <p class="prompt">Skew shifts both prices together. Use − to lower your ask by 1¢ and attract a buyer.</p>
        ${control(t)}`
    case 'profit': {
      const [buy, sell] = m.trades
      return `<div class="receipt">
          <div>${buy.qty} shares × ${sell.price - buy.price}¢ earned each<b>${money(m.edge)}</b></div>
          <div>Trading fees<b>${money(-m.costs)}</b></div>
          <div>Net profit<b class="up">${money(m.pnl)}</b></div>
        </div>
        ${cta('try-next', 'Next order')}`
    }
    case 'risk':
      return `<p>To <strong>hedge</strong>, sell an index that tracks a group of stocks. If the index falls too, that trade can offset your loss.</p>
        <p class="prompt">Choose a move. You’ll see both outcomes.</p>
        <div class="practice-pair">${cta('try-hold', 'Hold', 'Layers', false)}${cta('try-hedge', 'Hedge', 'Shield')}</div>`
    case 'result': {
      const r = t.comparison!
      const outcome = (key: 'hold' | 'hedge') => `<div class="outcome ${r.choice === key ? 'chosen' : ''}">
        <span>${key === 'hold' ? 'Hold' : 'Hedge'}${r.choice === key ? ' · You' : ''}</span>
        <b>${money(r[key])}</b></div>`
      return `<div class="practice-pair">${outcome('hold')}${outcome('hedge')}</div>
        <p>The index fell ${-r.indexMove}¢. The hedge earned $${price(r.offset)} before $${price(r.cost)} in costs. If prices rise, a hedge can reduce gains.</p>
        ${cta('first-shift', 'Start Opening bell', 'Play')}
        <div class="practice-note">60 seconds · A fresh shift with hints</div>`
    }
  }
}

export function tutorialView(t: Tutorial) {
  const step = chapter[t.stage]
  const complete = t.stage === 'result'
  return `<div class="practice-copy"><div class="practice-progress">
      <span>${icon(complete ? 'Check' : 'GraduationCap', 18)} ${complete ? 'Tutorial complete' : 'Tutorial &nbsp; 0' + step + ' / 04'}</span>
      ${complete ? '' : '<span>At your pace</span>'}
    </div>
    <div class="segments" aria-hidden="true">${[1, 2, 3, 4].map((i) => '<i class="' + (i <= step ? 'lit' : '') + '"></i>').join('')}</div>
    <h2 tabindex="-1" id="practice-title">${title[t.stage]}</h2>
    <p>${explanation(t)}</p></div>
    <div class="practice-task">${task(t)}
    <p class="practice-hint" id="practice-hint" role="status"></p>
    ${step > 1 ? '<button class="practice-back" data-a="try-back">' + icon('ArrowLeft', 16) + (complete ? 'Try the other choice' : 'Back') + '</button>' : ''}</div>`
}

export function tickerNote(t: Tutorial) {
  const m = t.market
  const last = m.trades.at(-1)
  if (t.comparison) return `NOVA &nbsp; $${price(m.mid)} <b class="dn">↓ ${-t.comparison.move}¢</b>`
  if (last)
    return `NOVA <b class="${last.qty > 0 ? 'up' : 'dn'}">${last.qty > 0 ? 'Bought' : 'Sold'} ${Math.abs(last.qty)} · $${price(last.price)}</b>`
  return `NOVA &nbsp; $${price(m.mid)}`
}
