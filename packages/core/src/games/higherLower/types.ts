import type { Card } from '../../cards/card.js'
import type { Player, PlayerId } from '../../engine/types.js'
import type { Outcome, PenaltyOptions } from '../outcome.js'

export type HigherLowerGuess = 'higher' | 'lower'

export type HigherLowerPhase = 'guess' | 'finished'

export interface HigherLowerResult {
  playerId: PlayerId
  guess: HigherLowerGuess
  /** The table card the guess was made against. */
  against: Card
  card: Card
  correct: boolean
  outcome: Outcome | null
}

export interface HigherLowerState {
  players: Player[]
  options: PenaltyOptions
  /** Stock; the next card is index 0. */
  deck: Card[]
  /** Cards since the last miss; the last one is face up on the table. */
  pile: Card[]
  turn: number
  phase: HigherLowerPhase
  log: HigherLowerResult[]
}

export type HigherLowerAction = { type: 'guess'; guess: HigherLowerGuess }

/** Everything public except the order of the stock. */
export interface HigherLowerView extends Omit<HigherLowerState, 'deck'> {
  deckCount: number
  turnPlayerId: PlayerId
}
