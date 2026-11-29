import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PENALTY_OPTIONS,
  HORSE_TRACK,
  createSeededRng,
  horseRace as game,
  settleBets,
  type HorseRaceAction,
  type HorseRaceState,
  type Suit,
} from '../src/index.js'
import { card, players } from './helpers.js'

const rng = createSeededRng(6)

function act(s: HorseRaceState, action: HorseRaceAction, actor: string) {
  const err = game.validate(s, action, actor)
  if (err) throw new Error(`${action.type} by ${actor}: ${err}`)
  return game.apply(s, action, actor, rng)
}

function racing(deck: Suit[], side: Suit[] = Array(HORSE_TRACK).fill('clubs')) {
  let s = game.setup(players(2), DEFAULT_PENALTY_OPTIONS, rng)
  s = act(s, { type: 'bet', suit: 'hearts', amount: 3 }, 'p0')
  s = act(s, { type: 'bet', suit: 'spades', amount: 2 }, 'p1')
  return {
    ...s,
    deck: deck.map((suit) => card(5, suit)),
    sideCards: side.map((suit) => card(6, suit)),
  }
}

describe('horse race', () => {
  it('sets aside the aces and seven side cards', () => {
    const s = game.setup(players(2), DEFAULT_PENALTY_OPTIONS, rng)
    expect(s.sideCards).toHaveLength(HORSE_TRACK)
    expect(s.deck).toHaveLength(52 - 4 - HORSE_TRACK)
    expect([...s.deck, ...s.sideCards].some((c) => c.rank === 14)).toBe(false)
    const v = game.view(s, 'table')
    expect(v.sideCards.every((c) => c === null)).toBe(true)
    expect(v).not.toHaveProperty('deck')
  })

  it('takes one bet per player in turn, then races', () => {
    let s = game.setup(players(2), DEFAULT_PENALTY_OPTIONS, rng)
    expect(game.validate(s, { type: 'draw' }, 'p0')).toBe('WRONG_PHASE')
    expect(game.validate(s, { type: 'bet', suit: 'hearts', amount: 6 }, 'p0')).toBe(
      'INVALID_ACTION',
    )
    expect(game.validate(s, { type: 'bet', suit: 'hearts', amount: 1 }, 'p1')).toBe('NOT_YOUR_TURN')
    s = act(s, { type: 'bet', suit: 'hearts', amount: 1 }, 'p0')
    s = act(s, { type: 'bet', suit: 'hearts', amount: 5 }, 'p1')
    expect(s.phase).toBe('race')
  })

  it('turns a side card once every horse has passed it and steps that horse back', () => {
    let s = racing(['hearts', 'spades', 'diamonds', 'clubs'], Array(HORSE_TRACK).fill('hearts'))
    for (let i = 0; i < 3; i++) s = act(s, { type: 'draw' }, 'p0')
    expect(s.sideRevealed).toBe(0)
    s = act(s, { type: 'draw' }, 'p0')
    expect(s.sideRevealed).toBe(1)
    expect(s.horses).toEqual({ hearts: 0, spades: 1, diamonds: 1, clubs: 1 })
  })

  it('finishes when a horse passes the track and settles the bets', () => {
    let s = racing(Array(HORSE_TRACK + 1).fill('hearts'))
    for (let i = 0; i < HORSE_TRACK + 1; i++) s = act(s, { type: 'draw' }, 'p0')
    expect(s.winner).toBe('hearts')
    expect(game.isFinished(s)).toBe(true)
    expect(settleBets(s)).toEqual([
      { playerId: 'p0', kind: 'give', amount: 6 },
      { playerId: 'p1', kind: 'drink', amount: 2 },
    ])
  })

  it('reshuffles turned cards when the stock runs out', () => {
    let s = racing(['hearts', 'spades'])
    s = act(s, { type: 'draw' }, 'p0')
    s = act(s, { type: 'draw' }, 'p0')
    s = act(s, { type: 'draw' }, 'p0')
    expect(s.log.some((e) => e.type === 'reshuffle')).toBe(true)
    expect(s.deck.length + s.discard.length).toBe(2)
  })
})
