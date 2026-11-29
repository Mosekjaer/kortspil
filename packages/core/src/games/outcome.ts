import type { PlayerId } from '../engine/types.js'
import { DEFAULT_PENALTY, type PenaltySetting } from '../text/penalty.js'

/** What a guess cost or earned: take the penalty yourself, or hand it out. */
export interface Outcome {
  playerId: PlayerId
  kind: 'drink' | 'give'
  amount: number
}

/** The only option of the simple turn-based games. */
export interface PenaltyOptions {
  penalty: PenaltySetting
}

export const DEFAULT_PENALTY_OPTIONS: PenaltyOptions = { penalty: DEFAULT_PENALTY }

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 12
