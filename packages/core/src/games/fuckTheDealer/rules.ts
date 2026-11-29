import { RANKS, createDeck, type Rank } from '../../cards/card.js'
import { shuffle } from '../../cards/shuffle.js'
import { SetupError, type GameDefinition } from '../../engine/types.js'
import { MAX_PLAYERS, MIN_PLAYERS, type Outcome, type PenaltyOptions } from '../outcome.js'
import { FTD_GIVE_FIRST, FTD_GIVE_SECOND } from './types.js'
import type { FtdAction, FtdState, FtdView } from './types.js'

const isRank = (r: unknown): r is Rank => RANKS.includes(r as Rank)

/** The app deals: guess the rank, get higher/lower, one more guess. */
export const fuckTheDealer: GameDefinition<FtdState, FtdAction, FtdView, PenaltyOptions> = {
  id: 'fuckTheDealer',
  name: 'Fuck the Dealer',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  modes: ['single', 'multi'],

  setup(players, options, rng) {
    if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
      throw new SetupError(`Fuck the Dealer needs ${MIN_PLAYERS}-${MAX_PLAYERS} players`)
    }
    return {
      players,
      options,
      deck: shuffle(createDeck(1), rng),
      turn: 0,
      phase: 'guess',
      firstGuess: null,
      hint: null,
      log: [],
    }
  },

  validate(state, action, actorId) {
    if (state.phase === 'finished') return 'GAME_FINISHED'
    if (actorId !== state.players[state.turn]!.id) return 'NOT_YOUR_TURN'
    if (action.type !== 'guess') return 'INVALID_ACTION'
    return isRank(action.rank) ? null : 'INVALID_ACTION'
  },

  apply(state, action, actorId) {
    const card = state.deck[0]!
    const hit = action.rank === card.rank

    if (state.firstGuess === null && !hit) {
      return {
        ...state,
        firstGuess: action.rank,
        hint: card.rank > action.rank ? 'higher' : 'lower',
      }
    }

    const first = state.firstGuess === null
    const guesses = first ? [action.rank] : [state.firstGuess!, action.rank]
    const outcome: Outcome = hit
      ? { playerId: actorId, kind: 'give', amount: first ? FTD_GIVE_FIRST : FTD_GIVE_SECOND }
      : { playerId: actorId, kind: 'drink', amount: Math.abs(action.rank - card.rank) }
    const deck = state.deck.slice(1)
    return {
      ...state,
      deck,
      turn: (state.turn + 1) % state.players.length,
      phase: deck.length === 0 ? 'finished' : 'guess',
      firstGuess: null,
      hint: null,
      log: [...state.log, { playerId: actorId, card, guesses, outcome }],
    }
  },

  view(state) {
    const { deck, ...rest } = state
    const played = Object.fromEntries(RANKS.map((r) => [r, 0])) as Record<Rank, number>
    for (const entry of state.log) played[entry.card.rank]++
    return {
      ...rest,
      deckCount: deck.length,
      turnPlayerId: state.players[state.turn]!.id,
      played,
    }
  },

  isFinished(state) {
    return state.phase === 'finished'
  },
}
