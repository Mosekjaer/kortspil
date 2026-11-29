import { createDeck } from '../../cards/card.js'
import { shuffle } from '../../cards/shuffle.js'
import { SetupError, type GameDefinition } from '../../engine/types.js'
import { MAX_PLAYERS, MIN_PLAYERS, type PenaltyOptions } from '../outcome.js'
import type {
  HigherLowerAction,
  HigherLowerGuess,
  HigherLowerState,
  HigherLowerView,
} from './types.js'

/** A card of the same rank counts as a miss. */
export function isHigherLowerCorrect(guess: HigherLowerGuess, table: number, next: number) {
  return guess === 'higher' ? next > table : next < table
}

export const higherLower: GameDefinition<
  HigherLowerState,
  HigherLowerAction,
  HigherLowerView,
  PenaltyOptions
> = {
  id: 'higherLower',
  name: 'Højere/lavere',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  modes: ['single', 'multi'],

  setup(players, options, rng) {
    if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
      throw new SetupError(`Higher/lower needs ${MIN_PLAYERS}-${MAX_PLAYERS} players`)
    }
    const [first, ...deck] = shuffle(createDeck(1), rng)
    return { players, options, deck, pile: [first!], turn: 0, phase: 'guess', log: [] }
  },

  validate(state, action, actorId) {
    if (state.phase === 'finished') return 'GAME_FINISHED'
    if (actorId !== state.players[state.turn]!.id) return 'NOT_YOUR_TURN'
    if (action.type !== 'guess') return 'INVALID_ACTION'
    return action.guess === 'higher' || action.guess === 'lower' ? null : 'INVALID_ACTION'
  },

  apply(state, action, actorId) {
    const [card, ...deck] = state.deck
    const against = state.pile.at(-1)!
    const correct = isHigherLowerCorrect(action.guess, against.rank, card!.rank)
    // A miss costs one per card in the pile, the new card included.
    const pile = correct ? [...state.pile, card!] : [card!]
    const outcome = correct
      ? null
      : { playerId: actorId, kind: 'drink' as const, amount: state.pile.length + 1 }
    return {
      ...state,
      deck,
      pile,
      turn: (state.turn + 1) % state.players.length,
      phase: deck.length === 0 ? 'finished' : 'guess',
      log: [
        ...state.log,
        { playerId: actorId, guess: action.guess, against, card: card!, correct, outcome },
      ],
    }
  },

  view(state) {
    const { deck, ...rest } = state
    return { ...rest, deckCount: deck.length, turnPlayerId: state.players[state.turn]!.id }
  },

  isFinished(state) {
    return state.phase === 'finished'
  },
}
