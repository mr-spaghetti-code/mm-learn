import { type Hand, type Quote, type Turn, average, distribution, posterior, position } from './game'
import { instruction, lastCards, reading, type Stage } from './lesson'
import { dollars, line, pnl, rate, prints } from './review'

export const contractLessons = {
  Call: {
    titles: {
      price: 'Price the upside',
      signal: 'Average the payouts',
      ask: 'Protect your ask',
      flow: 'Which pair earns a bonus?',
      cover: 'Reprice after the 1',
      free: 'The 10 changes the odds',
    },
    price:
      'The Call pays $10 plus $1 per point above 28. Imagine just two equally likely totals, <b>24 and 32</b>. What’s the fair price?',
    signal:
      'A 24 pays $10 and a 32 pays $14, averaging <b>$12</b>. On this board, all 56 possible triples average <b>$11.52</b> in payouts. The High signal gives more weight to the upside.',
    flow: 'You bought two lots. The 1 brings the visible total to <b>12</b>. The last two cards must take you above 28 to earn any bonus. Which pair does it?',
  },
  Digital: {
    titles: {
      price: 'Price a probability',
      signal: 'Weight the two outcomes',
      ask: 'Protect your bid',
      flow: 'Find the new threshold',
      cover: 'Guard the $20 payout',
      free: 'One card, two payouts',
    },
    price:
      'This Digital pays $20 at 28 or higher and $10 below. Exactly <b>28 of 56</b> possible triples reach 28. What’s the fair price before the signal?',
    signal:
      'Start at $10 and add $10 times the chance of reaching 28. At 50%, that’s <b>$15</b>. The Low signal makes a small last card more likely. Recalculate before you bid.',
    flow: 'One client bought at $17. The new 9 takes the visible total to <b>20</b>. What’s the smallest sum the two hidden cards need for the $20 payout?',
  },
}

const percent = (n: number) => (n * 100).toFixed(1) + '%'
const sum = (cards: number[]) => cards.reduce((a, b) => a + b, 0)
const value = (v: number | null) => (v === null ? 'No fills' : dollars(v))

export function contractCoaching(
  stage: Stage,
  h: Hand,
  turns: Turn[],
  q: Quote,
  info: ReturnType<typeof reading>,
) {
  const { model, fair, current, opening } = info
  const call = h.terms.product === 'Call'
  const chance = model.reduce((a, c) => a + (c.value > 10 ? c.p : 0), 0)
  const move = instruction(stage, q, h.terms.product)
  const direction = move
    ? `<b>${move.down ? 'Lower' : 'Raise'} ${move.side === 'bid' ? 'Bid' : 'Ask'}</b> to ${dollars(move.min)}${move.min === move.max ? '' : ' or ' + dollars(move.max)}. `
    : ''
  let action: string, detail: string
  let metric = ['Expected net', pnl(current.edge)]
  if (stage === 'ask') {
    if (call) {
      metric = ['Sell chance', rate(current.askChance)]
      detail = `A big bonus hurts you when you sell. At the default $13.50, you sell on ${rate(opening.askChance)} of requests. Watch how a higher ask changes that chance.`
      action = move
        ? direction + 'Keep the bid below the $10 floor.'
        : 'You kept more margin per sale. Press <b>Quote</b> for three clients.'
    } else {
      metric = ['If you buy', value(current.ifBought)]
      detail = `At the $13 starting bid, a seller brings the expected payout down to <b>${value(opening.ifBought)}</b>. Someone who knows it pays $10 wants to sell to you.`
      action = move
        ? direction + 'Watch the value conditional on buying.'
        : 'You now pay less than the expected payout if you buy. Press <b>Quote</b>.'
    }
  } else if (stage === 'cover') {
    if (call) {
      detail = `Only <b>2 of 21</b> remaining pairs earn a bonus. Your fair price fell from ${dollars(turns[0].fair)} to ${dollars(fair)}. You own two lots, so discourage more sellers.`
      action = move
        ? direction +
          (move.side === 'bid'
            ? 'Limit new buys while you sell down.'
            : 'Bring your ask down from the first round.')
        : `Your ask was ${dollars(turns[0].quote.ask)}. A lower ask attracts buyers. Press <b>Quote</b> to try to sell.`
    } else {
      detail = `<b>15 of 21</b> pairs add at least 8. With the signal and orders, the chance of $20 rose from ${percent((turns[0].fair - 10) / 10)} to ${percent(chance)}. You’re short one lot.`
      action = move
        ? direction +
          (move.side === 'bid'
            ? 'Attract a seller to buy back your lot.'
            : 'At $20, an informed buyer has no edge.')
        : 'Your ask now covers the highest payout. Press <b>Quote</b> to try to buy back.'
    }
  } else {
    detail = call
      ? `You sold both lots. The 10 brings the total to 22. Only a 7 or 9 earns a bonus. Fair value rose from ${dollars(turns[1].fair)} to ${dollars(fair)}.`
      : `You bought back. After the 2, a 6 or higher wins. The chance of $20 fell from ${percent((turns[1].fair - 10) / 10)} to ${percent(chance)}. Informed flow is now 40%.`
    if (!current.bidChance && !current.askChance)
      action = call
        ? 'Neither side can trade. Try tightening your bid, or <b>Quote</b> to sit out.'
        : 'Neither side can trade. Here, sitting out beats every active quote. Press <b>Quote</b> to pass.'
    else if (!call)
      action =
        q.bid > 10
          ? 'Try a <b>$10 bid</b>. Informed sellers can hit any higher bid on a $10 payout.'
          : 'Try a <b>$20 ask</b> too. Compare the expected net with staying active.'
    else if (q.ask < 13)
      action = 'Try a <b>$13 ask</b>. A 9 pays $13, so informed clients can profit at a lower ask.'
    else if (current.ifBought !== null && current.ifBought <= q.bid)
      action = 'Your bid leaves no margin on a buy. Try lowering it and compare expected net.'
    else if (!current.bidChance) action = 'Your bid can’t trade. Try raising it and watch expected net.'
    else action = 'You’ve covered the top payout. Compare 1× and 2× size, then <b>Quote</b>.'
  }
  const stats = [
    [call ? 'Bonus chance' : 'Chance of $20', percent(chance)],
    ['Fair value', dollars(fair)],
    metric,
  ]
  return { stats, detail, action }
}

// Show the actual posterior, with repeated payoffs grouped together.
export function payoutChart(h: Hand, turns: Turn[], scanned: boolean) {
  const model = posterior(h, turns, scanned)
  const peak = Math.max(...model.map((b) => b.p))
  const points = model
    .map(
      (b) =>
        `<div class="pc-prob" title="${dollars(b.value)} · ${percent(b.p)}"><i style="height:${Math.max(2, (100 * b.p) / peak)}%"></i><small>${b.value}</small></div>`,
    )
    .join('')
  const digital = h.terms.product === 'Digital'
  const previous = turns.at(-1)
  return `<div class="pc-chart"><span class="pt-micro">${scanned ? 'Payout odds' : 'Public odds'}</span>
    <div class="pc-plot ${digital ? 'pc-two' : ''}" role="img" aria-label="${model.map((b) => dollars(b.value) + ' ' + percent(b.p)).join(', ')}">${points}</div>
    ${line(digital ? 'Chance of $20' : 'Chance of $10', percent(model.find((b) => b.value === (digital ? 20 : 10))?.p ?? 0))}
    ${line('Fair value', dollars(average(model)))}
    ${previous ? `<div class="pc-previous"><span>Your fills</span><div class="pt-prints">${prints(previous)}</div></div>` : ''}</div>`
}

export function exploreCard(h: Hand, turns: Turn[], q: Quote, rank: number) {
  const item = lastCards(h, turns).find((c) => c.rank === rank)
  if (!item) return ''
  const visible = sum(h.cards.slice(0, 4))
  return `<p><b>${visible} + ${rank} = ${visible + rank}</b> pays <b>${dollars(item.value)}</b>. This card has a ${percent(item.p)} chance given your evidence.</p>
    ${line('If you buy at ' + dollars(q.bid), pnl((item.value - q.bid) * q.size))}
    ${line('If you sell at ' + dollars(q.ask), pnl((q.ask - item.value) * q.size))}
    <small>One hypothetical fill at ${q.size}× size before fees.</small>`
}

export function contractMath(h: Hand, turns: Turn[], q: Quote) {
  const n = turns.length
  const call = h.terms.product === 'Call'
  const cards = h.cards.slice(0, n + 2)
  const { fair, beforeFlow, current } = reading(h, turns, q)
  const publicFair = average(distribution(h.terms, cards))
  const formula = call
    ? `The first $10 is guaranteed. Subtract 28 from each possible total and replace negative bonuses with zero. Weight the bonuses by their probabilities and add <b>${dollars(fair - 10)}</b> to $10.`
    : `The contract always pays $10. Reaching 28 adds another $10. Your estimate is <b>$10 + $10 × ${percent((fair - 10) / 10)} ≈ ${dollars(fair)}</b>. A total of 28 pays just as much as 35.`
  let lesson = ''
  let explorer = ''
  if (n === 0) {
    lesson = call
      ? 'Each of the 56 triples is equally likely before the signal. Their bonuses add to $85. That gives $10 + $85 ÷ 56, or $11.52. Pricing only the average total of 27.5 would miss the whole bonus.'
      : 'Of 56 equally likely triples, 28 pay $20. A Low signal makes any deal ending in 1–5 four times as likely as a particular deal ending in 6–10. Count those weights when you estimate the chance of $20.'
  } else if (n === 1) {
    lesson = call
      ? 'After the 1, only 7 + 10 and 9 + 10 lift the sum above 28. Their bonuses are $1 and $3. The public premium is $4 ÷ 21. The High signal makes those pairs more likely. Your earlier bid was below the guaranteed $10, so sellers hitting it were trading for liquidity.'
      : 'The 9 leaves 21 possible pairs. Six miss the threshold. The Low signal reduces the chance of $20, but a buyer who took your $17 ask is evidence for the higher payout. Move your bid up to cover your short and protect your ask.'
  } else {
    const options = lastCards(h, turns)
    lesson = call
      ? 'A 6 lands exactly at 28, so there’s no bonus. A 7 pays $11 and a 9 pays $13. Your earlier buyers make the $13 outcome more likely.'
      : 'Three of the six cards earn the bonus. Your signal and previous orders give them different weights. Even with one card left, the payout can still jump by $10. With this much informed flow, a wider market can protect both sides.'
    const first = options[0].rank
    explorer = `<h4>Try a last card</h4><div class="pc-ranks">${options.map(({ rank, p }) => `<button data-p="rank-${rank}" aria-pressed="${rank === first}">${rank}<small>${percent(p)}</small></button>`).join('')}</div>
    <div class="ph-math" id="pc-outcome" aria-live="polite">${exploreCard(h, turns, q, first)}</div><p class="pc-note">This changes only the example. The actual card stays hidden.</p>`
  }
  return `<div class="pt-guide">
    <h3>${call ? 'Price the bonus' : 'Price the jump'}</h3>
    ${explorer}
    <p>${formula}</p>
    <div class="ph-math">${n ? line('Previous fair value', dollars(turns[n - 1].fair)) : ''}
      ${line('Current cards alone', dollars(publicFair))}${line('With the signal', dollars(beforeFlow))}
      ${n ? line('With earlier orders', dollars(fair)) : line('Street · rounded', dollars(h.bursts[0].flow.mid))}</div>
    <p>${lesson}</p>
    <h4>Your current quote</h4>
    ${line('Lots held', String(position(turns)))}
    ${line('Value if you buy', value(current.ifBought))}
    ${line('Value if you sell', value(current.ifSold))}
    ${line('Expected net after fees', pnl(current.edge))}</div>`
}
