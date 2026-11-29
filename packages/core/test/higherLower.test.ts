import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PENALTY_OPTIONS,
  createSeededRng,
  higherLower as game,
  type HigherLowerState,
} from '../src/index.js'
import { card, players } from './helpers.js'

const rng = createSeededRng(3)

function withCards(table: number, ...next: number[]): HigherLowerState {
  const s = game.setup(players(2), DEFAULT_PENALTY_OPTIONS, rng)
  return {
    ...s,
    pile: [card(table as never)],
    deck: next.map((r) => card(r as never)),
  }
}

describe('higher/lower', () => {
  it('starts with one card on the table and 51 in the stock', () => {
    const s = game.setup(players(3), DEFAULT_PENALTY_OPTIONS, rng)
    expect(s.pile).toHaveLength(1)
    expect(s.deck).toHaveLength(51)
    expect(game.view(s, 'table')).not.toHaveProperty('deck')
  })

  it('grows the pile on a hit and charges its length on a miss', () => {
    let s = withCards(5, 9, 12, 3, 4)
    s = game.apply(s, { type: 'guess', guess: 'higher' }, 'p0', rng)
    s = game.apply(s, { type: 'guess', guess: 'higher' }, 'p1', rng)
    expect(s.pile).toHaveLength(3)
    expect(s.log.every((e) => e.correct)).toBe(true)

    s = game.apply(s, { type: 'guess', guess: 'higher' }, 'p0', rng)
    expect(s.log.at(-1)!.outcome).toEqual({ playerId: 'p0', kind: 'drink', amount: 4 })
    expect(s.pile.map((c) => c.rank)).toEqual([3])
  })

  it('counts an equal card as a miss', () => {
    const s = game.apply(withCards(7, 7, 2), { type: 'guess', guess: 'lower' }, 'p0', rng)
    expect(s.log[0]!.correct).toBe(false)
  })

  it('passes the turn and ends with the stock', () => {
    let s = withCards(7, 8)
    expect(game.validate(s, { type: 'guess', guess: 'higher' }, 'p1')).toBe('NOT_YOUR_TURN')
    s = game.apply(s, { type: 'guess', guess: 'higher' }, 'p0', rng)
    expect(game.isFinished(s)).toBe(true)
    expect(game.validate(s, { type: 'guess', guess: 'higher' }, 'p1')).toBe('GAME_FINISHED')
  })
})
