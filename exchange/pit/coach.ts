import { icon } from '../icons'
import {
  type Hand,
  type Quote,
  type Turn,
  initialQuote,
  settle,
  total,
  average,
  distribution,
  posterior,
  position,
} from './game'
import { contractLessons, contractCoaching, contractMath } from './contracts'
import { questions, goal, hasControls, quiz, reading, stages, type Stage } from './lesson'
import { dollars, prints, pnl, rate } from './review'

const headings: Record<Stage, string> = {
  price: 'Price the hidden cards',
  signal: 'Use your private signal',
  ask: 'Set your selling price',
  flow: 'Read the buyers',
  cover: 'Cover your short',
  free: 'Make your own market',
  result: 'What did you earn?',
}
const stat = (label: string, value: string) => `<span>${label}<b>${value}</b></span>`
const hint = (s: string) => `<div class="ph-hint">${icon('Target', 17)}<span>${s}</span></div>`

export function progress(stage: Stage) {
  const n = stages.indexOf(stage)
  return `<div class="ph-progress">${icon('GraduationCap', 19)}<b>Guided hand</b>
    <div aria-hidden="true">${stages.map((_, i) => `<i class="${i <= n ? 'active' : ''}"></i>`).join('')}</div>
    <span>${n + 1} / ${stages.length}</span></div>`
}

export function lessonPanel(stage: Stage, h: Hand, turns: Turn[], actions = '') {
  const product = h.terms.product
  const lesson = product === 'Sum' ? undefined : contractLessons[product]
  const title = lesson && stage !== 'result' ? lesson.titles[stage] : headings[stage]

  const prev = turns.at(-1)
  const lastPrints = prev
    ? `<div class="ph-trades"><span>You</span><div class="pt-prints">${prints(prev)}</div></div>`
    : ''
  let content = ''
  if (quiz(stage)) {
    const text = lesson
      ? lesson[stage]
      : stage === 'price'
        ? 'The contract pays $1 per point across five cards. The 3 and 8 add up to <b>$11</b>. The other eight possible cards average <b>$5.50</b> each. With three hidden, what’s a fair price?'
        : `Two clients bought at <b>${dollars(prev!.quote.ask)}</b>. A third passed. You sold twice. Some buyers know the payout. With the new 6 already counted, how should those buys move your estimate?`
    content = `<p>${text}</p><div class="ph-choices">${questions[product][stage].answers.map((s, i) => `<button data-p="pick-${i}">${s}</button>`).join('')}</div>
    <div role="status" id="ph-answer"></div>`
  } else if (stage === 'signal') {
    content = lesson
      ? `<p>${lesson.signal}</p>${hint('Tap <b>Scan odds</b> to factor in the last-card signal.')}`
      : `<p><b>$11 + 3 × $5.50 = $27.50.</b> That’s Street, the public estimate. Your private signal says the last card is high (6–10). It’s right 80% of the time, so your estimate should rise.</p>
    ${hint('Tap <b>Scan odds</b> to see by how much. You get one scan per hand.')}`
  } else if (hasControls(stage)) {
    content = '<div id="ph-live" aria-live="polite" aria-atomic="true"></div>'
  } else {
    content = '<div id="ph-review"></div>' + actions
  }
  return `<section class="ph-card" aria-labelledby="ph-title">
    <div class="ph-heading"><h3 id="ph-title" tabindex="-1">${title}</h3>
    <div class="ph-nav">${hasControls(stage) ? `<button data-p="why">${lesson && stage === 'free' ? 'Try cards' : 'Why?'}</button>` : ''}
    ${stage === 'price' ? '<span class="pt-micro">Untimed · No score</span>' : `<button data-p="back-step">${icon('ArrowLeft', 15)}${stage === 'result' ? 'Try last quote again' : 'Back'}</button>`}</div></div>
    ${lastPrints}${content}</section>`
}

export function liveCoach(stage: Stage, h: Hand, turns: Turn[], q: Quote) {
  const info = reading(h, turns, q)
  if (h.terms.product !== 'Sum') {
    const { stats, detail, action } = contractCoaching(stage, h, turns, q, info)
    return `<div class="ph-stats">${stats.map(([key, val]) => stat(key, val)).join('')}</div><p>${detail}</p>${hint(action)}`
  }
  const { fair, beforeFlow, current: now, opening, single } = info
  const target = goal(stage, q)
  const sale = now.ifSold
  let stats: string, detail: string, action: string
  if (stage === 'ask') {
    stats =
      stat('Fair value', dollars(fair)) +
      stat('If you sell', dollars(sale!)) +
      stat('Sell chance', rate(now.askChance))
    detail = `Your <b class="bid">bid</b> buys. Your <b class="ask">ask</b> sells. Buyers may know more. When one takes your ask, the estimated payout is <b>${dollars(sale!)}</b>, ${sale! > q.ask ? 'above' : 'below'} your ${dollars(q.ask)} selling price.`
    action =
      target === 'quote'
        ? `You have ${dollars(q.ask - sale!)} of expected margin per sale before fees. Press <b>Quote</b> for three clients.`
        : `${q.ask < 30.5 ? 'Raise' : 'Lower'} <b>Ask</b> to $30.50 or $31.00. Watch how the chance of selling changes.`
  } else if (stage === 'cover') {
    stats =
      stat('Cards + signal', dollars(beforeFlow)) +
      stat('With orders', dollars(fair)) +
      stat('Buy chance', rate(now.bidChance))
    detail = `Informed clients buy below the payout. The orders raised your estimate by <b>${dollars(fair - beforeFlow)}</b>. You owe two lots. Staying short two costs <b>$0.40</b> per round.`
    if (target === 'bid')
      action =
        q.bid < 27
          ? '<b>Raise Bid</b> to $27.00 or $27.50. Paying more attracts sellers so you can buy back.'
          : '<b>Lower Bid</b> to $27.00 or $27.50. Avoid paying extra for a similar chance of buying.'
    else if (target === 'ask')
      action = '<b>Raise Ask</b> to $32.50 or $33.00. Discourage more buyers while you’re short.'
    else
      action = `Your chance of selling fell from ${rate(opening.askChance)} to ${rate(now.askChance)} per client. <b>Quote</b> to try to buy back.`
  } else {
    stats =
      stat('Fair value', dollars(fair)) +
      stat('Expected fees', dollars(now.fee)) +
      stat('Expected net', pnl(now.edge))
    detail =
      'You bought both lots back. You’re flat. The cards total $22. Each new client has a 40% chance of knowing the payout.'
    if (!now.bidChance && !now.askChance)
      action = 'Neither price can trade. Tighten the spread to reach clients, or <b>Quote</b> to sit out.'
    else if (q.size === 2)
      action = `2× doubles each fill. Starting flat, fees rise from ${dollars(single.fee)} to ${dollars(now.fee)}. Choose a size and <b>Quote</b>.`
    else if (sale !== null && q.ask < sale)
      action = `On a sale, expected payout is ${dollars(sale)}. Try raising your <b>Ask</b>, then quote when ready.`
    else if (now.ifBought !== null && q.bid > now.ifBought)
      action = `On a buy, expected payout is ${dollars(now.ifBought)}. Try lowering your <b>Bid</b> before quoting.`
    else if (!now.bidChance)
      action = 'Nobody would sell to you. Try raising your <b>Bid</b> to win some trades, then quote.'
    else
      action =
        'Try 2× size and compare expected net after fees. Choose either size and <b>Quote</b> when ready.'
  }
  return `<div class="ph-stats">${stats}</div><p>${detail}</p>${hint(action)}`
}

export function debrief(h: Hand, turns: Turn[]) {
  const [first, second, last] = turns
  const firstNet = first.profit + second.profit
  const roundTrip = firstNet + first.fee + second.fee
  const fees = turns.reduce((s, t) => s + t.fee, 0)
  const base = initialQuote(h.bursts[2].flow)
  const alternative = settle(h.bursts[2], base, h.value, last.before)
  const { opening } = reading(h, turns.slice(0, 2), last.quote)
  const recap =
    h.terms.product === 'Call'
      ? `The 9 took the total to 31. The $3 bonus made the Call worth <b>${dollars(h.value)}</b>. You bought two at ${dollars(first.quote.bid)} and sold both at ${dollars(second.quote.ask)}.`
      : h.terms.product === 'Digital'
        ? `The 6 took the total to exactly 28. That paid <b>$20</b>. A 5 would have paid $10. You sold one at ${dollars(first.quote.ask)} and bought back at ${dollars(second.quote.bid)}.`
        : `One early buyer knew it would pay <b>${dollars(h.value)}</b>. You sold two at ${dollars(first.quote.ask)} and bought them back at ${dollars(second.quote.bid)}, earning <b>${dollars(roundTrip)}</b> before fees.`
  return `<div class="ph-stats">${stat('First two rounds', pnl(firstNet))}${stat('Last quote', pnl(last.profit))}${stat('Net after fees', pnl(total(turns)))}</div>
    <p>${recap} Total fees were ${dollars(fees)}.</p>
    <div class="ph-compare"><span>Last quote</span><span>Expected</span><span>Actual</span>
    <b>Default · 1×</b>${pnl(opening.edge)}${pnl(alternative.profit)}
    <b>Yours · ${last.quote.size}×</b>${pnl(last.edge)}${pnl(last.profit)}</div>
    ${hint(Math.abs(last.edge - opening.edge) < 0.005 ? 'Try a different last quote to see how the same clients respond.' : `You ${last.edge > opening.edge ? 'added' : 'gave up'} <b>${dollars(last.edge - opening.edge)}</b> in expected profit. A single result can still surprise you.`)}`
}

// Hold the newly exposed cards fixed while attributing the order-flow update.
// Only responses from earlier rounds are observable.
export function explain(h: Hand, turns: Turn[], q: Quote) {
  if (h.terms.product !== 'Sum') return contractMath(h, turns, q)
  const n = turns.length
  const cards = h.cards.slice(0, 2 + n)
  const { current, fair, beforeFlow } = reading(h, turns, q)
  const row = (label: string, value: string) =>
    `<div class="pt-line"><span>${label}</span><b>${value}</b></div>`
  let body = ''
  if (!n) {
    body = `<h3>Start with the cards</h3>
      <p>The numbers 1 through 10 sum to 55. Remove 3 and 8. That leaves 44 across eight cards, or 5.50 each. Street starts at 11 + 3 × 5.50 = <b>$27.50</b>.</p>
      <h4>Use the signal once</h4><p>Four low and four high cards remain. The high signal makes a high last card four times as likely as a low one. Weight each possible deal accordingly. The new fair price is <b>${dollars(fair)}</b>.</p>
      <h4>Imagine the phone rings</h4>
      <p>A client who knows the payout buys only when it exceeds your ask. Other buyers just need to trade. A sale makes high payouts more likely, so compare your ask with the value <b>given a sale</b>.</p>
      ${row('Your ask', dollars(q.ask))}${row('Expected payout if you sell', dollars(current.ifSold!))}
      ${row('Margin per sale before fees', pnl(q.ask - current.ifSold!))}`
  } else if (n === 1) {
    const first = turns[0],
      flow = h.bursts[0].flow
    const trace = first.fills
      .map((f, i) => {
        const turn = { ...first, fills: first.fills.slice(0, i + 1) }
        const value = average(distribution(h.terms, cards, h.high, [{ flow, turn }]))
        return row(
          i + 1 + ' · ' + (f === -1 ? 'Client buys at ' + dollars(first.quote.ask) : 'Client passes'),
          dollars(value),
        )
      })
      .join('')
    body = `<h3>What did the orders tell you?</h3>
      <p>Keep the 3, 8 and newly revealed 6 in view. Start with those cards and your signal. Now include each response in order.</p>
      <div class="ph-math">${row('Before orders', dollars(beforeFlow))}${trace}</div>
      <p>At your first quote, each client had a ${rate(flow.informed)} chance of knowing the payout. An informed buyer needs a payout above ${dollars(first.quote.ask)}. An informed client passes when the payout is between your prices, including either end. That pass tempers the signal from the buys.</p>
      <h4>Move both prices up</h4><p>A higher bid helps you buy back what you sold. A higher ask makes it harder to sell even more. The fee is $0.10 × lots² each round. Two short lots cost $0.40, one costs $0.10, and zero costs nothing.</p>
      ${row('Chance you buy per client', rate(current.bidChance))}${row('Chance you sell per client', rate(current.askChance))}`
  } else {
    const visible = cards.reduce((v, r) => v + r, 0)
    const chances = posterior(h, turns)
      .map(({ value, p }) =>
        row('Last card ' + (value - visible) + ' · pays ' + dollars(value), (100 * p).toFixed(1) + '%'),
      )
      .join('')
    body = `<h3>One card left</h3>
      <p>Start with the visible ${visible} points. Your signal, both rounds of orders and the cards already dealt change the odds for the last card. Multiply each payout by its probability and add the results.</p>
      <div class="ph-math">${chances}${row('Fair value', dollars(fair))}</div>
      <h4>Choose your risk</h4>
      <p>You start with ${position(turns)} lots. You can double size once a hand. Starting flat, doubling your size doubles trading gains and losses, but multiplies the inventory fee by four. Compare the expected profit after fees before committing.</p>
      ${row('Expected trading profit', pnl(current.gross))}${row('Expected inventory fee', dollars(current.fee))}${row('Expected net', pnl(current.edge))}`
  }
  return `<div class="pt-guide">${body}</div>`
}
