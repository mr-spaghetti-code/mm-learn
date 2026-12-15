import {
  type Hand,
  type Client,
  type Quote,
  type Turn,
  initialQuote,
  average,
  distribution,
  posterior,
  payoff,
  evaluate,
  position,
  tick,
  valid,
} from './game'

// This deal has two buyers, then two sellers within the guided price ranges.
// Leave the last round open. Every fill and price uses the normal engine.
export function practiceHand(): Hand {
  const cards = [3, 8, 6, 5, 10]
  const terms = { product: 'Sum', strike: 28 } as const
  const buyer: Client = { buyer: true, informed: false, distance: 4 }
  const seller: Client = { buyer: false, informed: false, distance: 1 }
  const informed: Client = { buyer: false, informed: true, distance: 1 }
  const clients = [
    [buyer, seller, informed],
    [seller, informed, { ...seller, distance: 1.5 }],
    [informed, buyer, { ...seller, distance: 1.5 }],
  ]
  const bursts = clients.map((group, n) => {
    const mid = tick * Math.round(average(distribution(terms, cards.slice(0, 2 + n))) / tick)
    return {
      flow: { mid, informed: n < 2 ? 0.25 : 0.4, buyers: n < 2 ? 0.5 : 0.7 },
      clients: group,
    }
  })
  return { terms, cards, high: true, value: payoff(terms, cards), bursts }
}

export const stages = ['price', 'signal', 'ask', 'flow', 'cover', 'free', 'result'] as const
export type Stage = (typeof stages)[number]
export const hasControls = (stage: Stage) => stage === 'ask' || stage === 'cover' || stage === 'free'
export const lessonRounds = { price: 0, signal: 0, ask: 0, flow: 1, cover: 1, free: 2, result: 3 }
export const answers = {
  price: ['$16.50', '$27.50', '$38.50'],
  flow: ['Lower', 'Unchanged', 'Higher'],
}
export const quiz = (stage: Stage) => stage === 'price' || stage === 'flow'
export function answerFeedback(stage: 'price' | 'flow', choice: number) {
  if (stage === 'price')
    return [
      'That prices only the three hidden cards. Add the $11 already on the table.',
      '',
      'The $11 counts once. Add three copies of $5.50 to it.',
    ][choice]
  return [
    'Sell is your side. Those clients bought from you. A buyer who knows the payout wants to pay less than it’s worth.',
    'Some clients trade for liquidity. Others know the payout, so two buyers at your high ask are evidence. Which way?',
    '',
  ][choice]
}

export function goal(stage: Stage, q: Quote): 'bid' | 'ask' | 'quote' | 'wait' {
  if (stage === 'free') return 'quote'
  if (!hasControls(stage) || q.size !== 1) return 'wait'
  if (stage === 'ask') {
    if (q.bid !== 25.5) return 'wait'
    return q.ask >= 30.5 && q.ask <= 31 ? 'quote' : 'ask'
  }
  if (q.ask <= 27) return 'ask'
  if (q.bid < 27 || q.bid > 27.5) return 'bid'
  return q.ask >= 32.5 && q.ask <= 33 ? 'quote' : 'ask'
}

// Reprice on the same visible cards with and without earlier responses.
// The coach cannot condition on a hidden rank or an actual client identity.
export function reading(h: Hand, turns: Turn[], q: Quote) {
  const n = turns.length
  const f = h.bursts[n].flow
  if (!valid(f, q, false)) throw Error('Invalid practice price')
  const model = posterior(h, turns)
  const untraded = distribution(h.terms, h.cards.slice(0, 2 + n), h.high)
  const held = position(turns)
  const at = (quote: Quote) => evaluate(model, f, quote, held)
  return {
    beforeFlow: average(untraded),
    fair: average(model),
    current: at(q),
    opening: at(initialQuote(f)),
    single: at({ ...q, size: 1 }),
  }
}
