import type { Card, Rank } from '../../cards/card.js'
import type { Player, PlayerId } from '../../engine/types.js'
import type { Outcome, PenaltyOptions } from '../outcome.js'

export type FtdPhase = 'guess' | 'finished'

/** Whether the hidden card is higher or lower than the first guess. */
export type FtdHint = 'higher' | 'lower'

export interface FtdResult {
  playerId: PlayerId
  card: Card
  guesses: Rank[]
  outcome: Outcome
}

export interface FtdState {
  players: Player[]
  options: PenaltyOptions
  /** Stock; index 0 is the card being guessed. */
  deck: Card[]
  turn: number
  phase: FtdPhase
  /** The first guess of the current turn, once made. */
  firstGuess: Rank | null
  hint: FtdHint | null
  log: FtdResult[]
}

export type FtdAction = { type: 'guess'; rank: Rank }

/** Hidden: the card being guessed and the stock order. */
export interface FtdView extends Omit<FtdState, 'deck'> {
  deckCount: number
  turnPlayerId: PlayerId
  /** How many of each rank are already played (0-4). */
  played: Record<Rank, number>
}

/** Hand-out amounts for a hit on the first and on the second guess. */
export const FTD_GIVE_FIRST = 5
export const FTD_GIVE_SECOND = 2
