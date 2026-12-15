import {
  type Hand,
  type Product,
  accuracy,
  ranks,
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

// The same opening sum and strike let players compare all three contracts.
// Client limits produce a round trip on every permitted path. Round three is open.
export function practiceHand(product: Product = 'Sum'): Hand {
  const buy = (distance: number): Client => ({ buyer: true, informed: false, distance })
  const sell = (distance: number): Client => ({ buyer: false, informed: false, distance })
  const informed: Client = { buyer: false, informed: true, distance: 1 }
  type Script = [number, number, Client[]][]
  const decks: Record<Product, { cards: number[]; requests: Script }> = {
    Sum: {
      cards: [3, 8, 6, 5, 10],
      requests: [
        [0.25, 0.5, [buy(4), sell(1), informed]],
        [0.25, 0.5, [sell(1), informed, sell(1.5)]],
        [0.4, 0.7, [informed, buy(4), sell(1.5)]],
      ],
    },
    Call: {
      cards: [3, 8, 1, 10, 9],
      requests: [
        [0.25, 0.5, [sell(3), informed, sell(4)]],
        [0.1, 0.5, [buy(3), buy(0.5), informed]],
        [0.4, 0.3, [informed, buy(3), sell(2)]],
      ],
    },
    Digital: {
      cards: [4, 7, 9, 2, 6],
      requests: [
        [0.25, 0.3, [sell(2.5), informed, buy(1)]],
        [0.1, 0.5, [buy(1), sell(3), informed]],
        [0.4, 0.5, [informed, buy(3), sell(3)]],
      ],
    },
  }
  const { cards, requests } = decks[product]
  const terms = { product, strike: 28 }
  const bursts = requests.map(([informed, buyers, clients], n) => {
    const mid = tick * Math.round(average(distribution(terms, cards.slice(0, 2 + n))) / tick)
    return { flow: { mid, informed, buyers }, clients }
  })
  return { terms, cards, high: product !== 'Digital', value: payoff(terms, cards), bursts }
}

export const stages = ['price', 'signal', 'ask', 'flow', 'cover', 'free', 'result'] as const
export type Stage = (typeof stages)[number]
export const hasControls = (stage: Stage) => stage === 'ask' || stage === 'cover' || stage === 'free'
export const lessonRounds = { price: 0, signal: 0, ask: 0, flow: 1, cover: 1, free: 2, result: 3 }
export const quiz = (stage: Stage) => stage === 'price' || stage === 'flow'
type Quiz = { answers: [string, string, string]; feedback: [string, string, string] }
export const questions: Record<Product, Record<'price' | 'flow', Quiz>> = {
  Sum: {
    price: {
      answers: ['$16.50', '$27.50', '$38.50'],
      feedback: [
        'That prices only the three hidden cards. Add the $11 already on the table.',
        '',
        'The $11 counts once. Add three copies of $5.50 to it.',
      ],
    },
    flow: {
      answers: ['Lower', 'Unchanged', 'Higher'],
      feedback: [
        'Sell is your side. Those clients bought from you. A buyer who knows the payout wants to pay less than it’s worth.',
        'Some clients trade for liquidity. Others know the payout, so two buyers at your high ask are evidence. Which way?',
        '',
      ],
    },
  },
  Call: {
    price: {
      answers: ['$10', '$12', '$14'],
      feedback: [
        'Averaging the totals first loses the upside. Price each outcome before averaging.',
        '',
        'Only the 32 earns a $4 bonus. The 24 pays the $10 floor. Give each equal weight.',
      ],
    },
    flow: {
      answers: ['7 + 9', '6 + 10', '9 + 10'],
      feedback: [
        'That makes 28. The bonus starts at 29.',
        'Exactly 28 still pays $10. Look for a pair worth more than 16.',
        '',
      ],
    },
  },
  Digital: {
    price: {
      answers: ['$5', '$15', '$20'],
      feedback: [
        'That is the average bonus. Add the $10 you get on every deal.',
        '',
        'Only half the deals pay $20. The other half pay $10.',
      ],
    },
    flow: {
      answers: ['8', '9', '10'],
      feedback: [
        '',
        'A tie at 28 already earns $20. What adds to 20 to make 28?',
        'You can win with less. The payout switches as soon as you reach 28.',
      ],
    },
  },
}
export function answerFeedback(stage: 'price' | 'flow', choice: number, product: Product = 'Sum') {
  return questions[product][stage].feedback[choice]
}

type Band = [number, number]
type Targets = { bid: Band; ask: Band }
const bands: Record<Product, Record<'ask' | 'cover', Targets>> = {
  Sum: { ask: { bid: [25.5, 25.5], ask: [30.5, 31] }, cover: { bid: [27, 27.5], ask: [32.5, 33] } },
  Call: { ask: { bid: [9.5, 9.5], ask: [14, 14.5] }, cover: { bid: [7.5, 7.5], ask: [12, 12.5] } },
  Digital: { ask: { bid: [11.5, 12], ask: [17, 17] }, cover: { bid: [15.5, 16], ask: [20, 20] } },
}
export function fixedSide(product: Product, stage?: Stage) {
  if (stage !== 'ask') return
  return product === 'Digital' ? 'ask' : 'bid'
}
export function instruction(stage: Stage, q: Quote, product: Product = 'Sum') {
  if (stage !== 'ask' && stage !== 'cover') return
  const { bid, ask } = bands[product][stage]
  // If the other handle blocks the target, move it out of the way first.
  const side: 'ask' | 'bid' | null =
    q.ask <= bid[0]
      ? 'ask'
      : q.bid < bid[0] || q.bid > bid[1]
        ? 'bid'
        : q.ask < ask[0] || q.ask > ask[1]
          ? 'ask'
          : null
  if (!side) return
  const [min, max] = side === 'bid' ? bid : ask
  return { side, min, max, down: q[side] > max }
}
export function goal(stage: Stage, q: Quote, product: Product = 'Sum'): 'bid' | 'ask' | 'quote' | 'wait' {
  if (stage === 'free') return 'quote'
  if (!hasControls(stage) || q.size !== 1) return 'wait'
  return instruction(stage, q, product)?.side ?? 'quote'
}

// Fills only depend on payout. Within a payout bucket the wire alone breaks
// ties between last cards. Keep the actual fifth card out of this calculation.
export function lastCards(h: Hand, turns: Turn[]) {
  if (turns.length !== 2) throw Error('Expected four visible cards')
  const visible = h.cards.slice(0, 4)
  const mass = posterior(h, turns)
  const possible = ranks
    .filter((rank) => !visible.includes(rank))
    .map((rank) => ({
      rank,
      value: payoff(h.terms, [...visible, rank]),
      weight: rank > 5 === h.high ? accuracy : 1 - accuracy,
    }))
  return possible.map(({ rank, value, weight }) => {
    const within = possible.filter((c) => c.value === value).reduce((s, c) => s + c.weight, 0)
    const p = ((mass.find((c) => c.value === value)?.p ?? 0) * weight) / within
    return { rank, value, p }
  })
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
    model,
    beforeFlow: average(untraded),
    fair: average(model),
    current: at(q),
    opening: at(initialQuote(f)),
    single: at({ ...q, size: 1 }),
  }
}
