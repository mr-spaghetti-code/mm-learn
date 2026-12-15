import { Market, simulate } from './engine'

// A short, reproducible excerpt of Opening bell. Only advance the exchange
// after a decision. Time spent reading never changes an execution.
export const practiceTape = { desk: 0, seed: 45055 }
const stages = ['quote', 'spread', 'closer', 'skew', 'profit', 'risk', 'result'] as const
export type Stage = (typeof stages)[number]
export type Choice = 'hold' | 'hedge'
export interface Comparison {
  choice: Choice
  hold: number
  hedge: number
  move: number
  indexMove: number
  offset: number
  cost: number
}

export class Tutorial {
  market = new Market(practiceTape)
  stage: Stage = 'quote'
  hint = ''
  comparison?: Comparison

  private advance(tick: number) {
    while (this.market.tick < tick) this.market.step()
  }

  private compare(choice: Choice) {
    const m = this.market
    // Both players have cancelled outstanding quotes. Measure only the
    // change from this decision, including the index execution and fee.
    const before = m.pnl
    const held = simulate({ v: 1, config: m.config, orders: m.commands }, 173)
    const mid = m.mid
    const index = m.future
    m.act('hedge')
    const cost = before - m.pnl
    this.advance(held.tick)
    this.comparison = {
      choice,
      hold: held.pnl - before,
      hedge: m.pnl - before,
      move: m.mid - mid,
      indexMove: m.future - index,
      offset: (m.future - index) * m.hedgePos,
      cost,
    }
    if (choice === 'hold') this.market = held
  }

  // Replaying up to an earlier decision also restores the original queues.
  private back() {
    const index = stages.indexOf(this.stage)
    if (!index) return
    const prior = new Tutorial()
    const path = ['bid', 'tighten', 'tighten', 'down', 'next']
    for (let i = 0; i < index - 1; i++) prior.choose(path[i])
    this.stage = prior.stage
    this.market = prior.market
    this.comparison = undefined
    this.hint = ''
  }

  choose(action: string) {
    if (action === 'back') return this.back()
    const m = this.market
    switch (this.stage) {
      case 'quote':
        if (action === 'ask') {
          this.hint = 'At the ask, you sell. This client is selling to you, so look for your buy price.'
          return
        }
        if (action !== 'bid') return
        this.stage = 'spread'
        break
      case 'spread':
      case 'closer':
        if (action === 'widen') {
          this.hint = 'The plus widens the gap. Use the minus to bring your prices closer together.'
          return
        }
        if (action !== 'tighten') return
        m.act('tighten')
        if (this.stage === 'spread') {
          this.advance(1)
          this.stage = 'closer'
        } else {
          this.advance(10)
          this.stage = 'skew'
        }
        break
      case 'skew':
        if (action === 'up') {
          this.hint = 'That would make your shares more expensive. Lower your ask to attract a buyer.'
          return
        }
        if (action !== 'down') return
        m.act('down')
        this.advance(15)
        this.stage = 'profit'
        break
      case 'profit':
        if (action !== 'next') return
        m.act('center')
        this.advance(25)
        m.act('pull')
        this.advance(26)
        this.stage = 'risk'
        break
      case 'risk':
        if (action !== 'hedge' && action !== 'hold') return
        this.compare(action)
        this.stage = 'result'
        break
      case 'result':
        return
    }
    this.hint = ''
  }
}
