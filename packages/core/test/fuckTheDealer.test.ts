import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PENALTY_OPTIONS,
  FTD_GIVE_FIRST,
  FTD_GIVE_SECOND,
  createSeededRng,
  fuckTheDealer as game,
  type FtdState,
} from '../src/index.js'
import { card, players } from './helpers.js'

const rng = createSeededRng(4)

function withCards(...ranks: number[]): FtdState {
  const s = game.setup(players(2), DEFAULT_PENALTY_OPTIONS, rng)
  return { ...s, deck: ranks.map((r) => card(r as never)) }
}

describe('fuck the dealer', () => {
  it('rewards a first-guess hit and passes the turn', () => {
    const s = game.apply(withCards(9, 2), { type: 'guess', rank: 9 }, 'p0', rng)
    expect(s.log[0]!.outcome).toEqual({ playerId: 'p0', kind: 'give', amount: FTD_GIVE_FIRST })
    expect(s.turn).toBe(1)
  })

  it('hints after a miss, then rewards a second-guess hit', () => {
    let s = game.apply(withCards(9, 2), { type: 'guess', rank: 5 }, 'p0', rng)
    expect(s.hint).toBe('higher')
    expect(s.turn).toBe(0)
    expect(game.view(s, 'table')).not.toHaveProperty('deck')
    s = game.apply(s, { type: 'guess', rank: 9 }, 'p0', rng)
    expect(s.log[0]).toMatchObject({
      guesses: [5, 9],
      outcome: { kind: 'give', amount: FTD_GIVE_SECOND },
    })
  })

  it('charges the distance after two misses', () => {
    let s = game.apply(withCards(4, 2), { type: 'guess', rank: 10 }, 'p0', rng)
    expect(s.hint).toBe('lower')
    s = game.apply(s, { type: 'guess', rank: 6 }, 'p0', rng)
    expect(s.log[0]!.outcome).toEqual({ playerId: 'p0', kind: 'drink', amount: 2 })
  })

  it('counts played ranks and ends with the stock', () => {
    let s = game.apply(withCards(14), { type: 'guess', rank: 14 }, 'p0', rng)
    expect(game.view(s, 'table').played[14]).toBe(1)
    expect(game.isFinished(s)).toBe(true)
    s = { ...s, phase: 'guess' }
    expect(game.validate(s, { type: 'guess', rank: 1 as never }, 'p1')).toBe('INVALID_ACTION')
  })
})
