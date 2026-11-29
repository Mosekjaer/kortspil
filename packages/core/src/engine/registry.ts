import { bussen } from '../games/bussen/rules.js'
import { fuckTheDealer } from '../games/fuckTheDealer/rules.js'
import { higherLower } from '../games/higherLower/rules.js'
import { horseRace } from '../games/horseRace/rules.js'
import { redBlack } from '../games/redBlack/rules.js'
import { ringOfFire } from '../games/ringOfFire/rules.js'
import type { AnyGameDefinition, GameId } from './types.js'

export const GAMES: Partial<Record<GameId, AnyGameDefinition>> = {
  ringOfFire,
  bussen,
  higherLower,
  fuckTheDealer,
  horseRace,
  redBlack,
}

export function getGame(id: GameId): AnyGameDefinition | undefined {
  return GAMES[id]
}
