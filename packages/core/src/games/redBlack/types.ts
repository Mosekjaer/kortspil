import type { Card, Color, Suit } from '../../cards/card.js'
import type { Player, PlayerId } from '../../engine/types.js'
import type { Outcome, PenaltyOptions } from '../outcome.js'

/** `suit`: the colour was right; guess the suit or stop. */
export type RedBlackPhase = 'color' | 'suit' | 'finished'

export interface RedBlackResult {
  playerId: PlayerId
  card: Card
  color: Color
  /** Null when the player stopped after the colour, or the colour was wrong. */
  suit: Suit | null
  outcome: Outcome | null
}

export interface RedBlackState {
  players: Player[]
  options: PenaltyOptions
  /** Stock; index 0 is the card in play. */
  deck: Card[]
  turn: number
  phase: RedBlackPhase
  /** The colour guessed this turn, while the suit is open. */
  color: Color | null
  log: RedBlackResult[]
}

export type RedBlackAction =
  { type: 'guessColor'; color: Color } | { type: 'guessSuit'; suit: Suit } | { type: 'stop' }

/** Hidden: the card in play and the stock order. */
export interface RedBlackView extends Omit<RedBlackState, 'deck'> {
  deckCount: number
  turnPlayerId: PlayerId
}

export const RED_BLACK_WRONG = 1
export const RED_BLACK_SUIT_GIVE = 2
