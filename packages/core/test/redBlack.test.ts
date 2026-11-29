import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PENALTY_OPTIONS,
  createSeededRng,
  redBlack as game,
  type RedBlackState,
  type Suit,
} from '../src/index.js'
import { card, players } from './helpers.js'

const rng = createSeededRng(5)

function withCards(...suits: Suit[]): RedBlackState {
  const s = game.setup(players(2), DEFAULT_PENALTY_OPTIONS, rng)
  return { ...s, deck: suits.map((suit) => card(7, suit)) }
}

describe('red or black', () => {
  it('charges a wrong colour and passes the turn', () => {
    const s = game.apply(
      withCards('hearts', 'spades'),
      { type: 'guessColor', color: 'black' },
      'p0',
      rng,
    )
    expect(s.log[0]!.outcome).toEqual({ playerId: 'p0', kind: 'drink', amount: 1 })
    expect(s.turn).toBe(1)
  })

  it('keeps the card hidden while the suit is open', () => {
    const s = game.apply(
      withCards('hearts', 'spades'),
      { type: 'guessColor', color: 'red' },
      'p0',
      rng,
    )
    expect(s.phase).toBe('suit')
    expect(game.view(s, 'table')).not.toHaveProperty('deck')
    expect(game.validate(s, { type: 'guessSuit', suit: 'spades' }, 'p0')).toBe('INVALID_ACTION')
    expect(game.validate(s, { type: 'guessColor', color: 'red' }, 'p0')).toBe('WRONG_PHASE')
  })

  it('rewards the right suit, charges the wrong one, and lets you stop', () => {
    const start = game.apply(
      withCards('hearts', 'spades'),
      { type: 'guessColor', color: 'red' },
      'p0',
      rng,
    )
    const hit = game.apply(start, { type: 'guessSuit', suit: 'hearts' }, 'p0', rng)
    expect(hit.log[0]!.outcome).toEqual({ playerId: 'p0', kind: 'give', amount: 2 })
    const miss = game.apply(start, { type: 'guessSuit', suit: 'diamonds' }, 'p0', rng)
    expect(miss.log[0]!.outcome).toEqual({ playerId: 'p0', kind: 'drink', amount: 1 })
    const stop = game.apply(start, { type: 'stop' }, 'p0', rng)
    expect(stop.log[0]!.outcome).toBeNull()
    expect(stop.turn).toBe(1)
  })

  it('ends with the stock', () => {
    const s = game.apply(withCards('clubs'), { type: 'guessColor', color: 'red' }, 'p0', rng)
    expect(game.isFinished(s)).toBe(true)
  })
})
