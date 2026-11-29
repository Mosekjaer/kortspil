import type { Card, Suit } from '../../cards/card.js'
import type { Player, PlayerId } from '../../engine/types.js'
import type { Outcome, PenaltyOptions } from '../outcome.js'

export type HorseRacePhase = 'bet' | 'race' | 'finished'

export interface Bet {
  suit: Suit
  amount: number
}

export type HorseRaceLogEntry =
  | { type: 'bet'; playerId: PlayerId; bet: Bet }
  | { type: 'move'; card: Card }
  /** A side card turned; its suit's horse steps back. */
  | { type: 'back'; card: Card; index: number }
  | { type: 'reshuffle' }
  | { type: 'winner'; suit: Suit }

export interface HorseRaceState {
  players: Player[]
  options: PenaltyOptions
  phase: HorseRacePhase
  /** Steps taken by each ace; a horse past the last side card wins. */
  horses: Record<Suit, number>
  /** Face down beside the track, one per step. */
  sideCards: Card[]
  sideRevealed: number
  /** Stock; the next card is index 0. */
  deck: Card[]
  /** Turned race cards, shuffled back when the stock runs out. */
  discard: Card[]
  bets: Record<PlayerId, Bet>
  /** Whose bet is next. */
  turn: number
  winner: Suit | null
  log: HorseRaceLogEntry[]
}

export type HorseRaceAction = { type: 'bet'; suit: Suit; amount: number } | { type: 'draw' }

/** Hidden: the stock and the side cards not yet turned. */
export interface HorseRaceView extends Omit<HorseRaceState, 'deck' | 'discard' | 'sideCards'> {
  sideCards: Array<Card | null>
  deckCount: number
  /** Who bets next; null once the race is on. */
  turnPlayerId: PlayerId | null
  lastCard: Card | null
  /** Settlement once a horse has won. */
  results: Outcome[]
}

export const HORSE_TRACK = 7
export const MIN_BET = 1
export const MAX_BET = 5
/** Winners hand out their stake times this. */
export const WIN_MULTIPLIER = 2
