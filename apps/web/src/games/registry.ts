import type { ComponentType } from 'react'
import { DEFAULT_OPTIONS, type GameId } from '@kortspil/core'
import type { Session } from '../app'
import { da } from '../i18n/da'
import { useSettings } from '../settings'
import { effectiveRules } from './ringOfFire/customRules'
import { RingOfFireGame } from './ringOfFire/RingOfFireGame'
import { BussenGame } from './bussen/BussenGame'
import { FuckTheDealerGame } from './fuckTheDealer/FuckTheDealerGame'
import { HigherLowerGame } from './higherLower/HigherLowerGame'
import { HorseRaceGame } from './horseRace/HorseRaceGame'
import { RedBlackGame } from './redBlack/RedBlackGame'

export interface LobbyToggle {
  key: string
  label: string
  default: boolean
}

export interface GameUi {
  id: GameId
  /** UI exists; games without one are listed as "coming soon". */
  ready: boolean
  lobbyToggles: LobbyToggle[]
  /** Built at start so custom rules and penalty are locked for the game. */
  createOptions(toggles: Record<string, boolean>): unknown
  Game: ComponentType<{ session: Session }> | null
}

/** Games whose only option is the penalty from the settings. */
const penaltyOnly = (id: GameId, Game: GameUi['Game']): GameUi => ({
  id,
  ready: true,
  lobbyToggles: [],
  createOptions: () => ({ penalty: useSettings.getState().penalty }),
  Game,
})

export const GAME_UIS: Record<GameId, GameUi> = {
  ringOfFire: {
    id: 'ringOfFire',
    ready: true,
    lobbyToggles: [
      {
        key: 'endOnFourthKing',
        label: da.lobby.endOnFourthKing,
        default: DEFAULT_OPTIONS.endOnFourthKing,
      },
    ],
    createOptions: (toggles) => ({
      rules: effectiveRules(),
      penalty: useSettings.getState().penalty,
      endOnFourthKing: toggles.endOnFourthKing ?? DEFAULT_OPTIONS.endOnFourthKing,
    }),
    Game: RingOfFireGame,
  },
  bussen: penaltyOnly('bussen', BussenGame),
  higherLower: penaltyOnly('higherLower', HigherLowerGame),
  fuckTheDealer: penaltyOnly('fuckTheDealer', FuckTheDealerGame),
  horseRace: penaltyOnly('horseRace', HorseRaceGame),
  redBlack: penaltyOnly('redBlack', RedBlackGame),
}
