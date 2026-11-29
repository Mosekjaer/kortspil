import { SUITS, colorOf, createDeck, type Suit } from '../../cards/card.js'
import { shuffle } from '../../cards/shuffle.js'
import { SetupError, type GameDefinition, type PlayerId } from '../../engine/types.js'
import { MAX_PLAYERS, MIN_PLAYERS, type Outcome, type PenaltyOptions } from '../outcome.js'
import { RED_BLACK_SUIT_GIVE, RED_BLACK_WRONG } from './types.js'
import type { RedBlackAction, RedBlackResult, RedBlackState, RedBlackView } from './types.js'

/** Turns the card in play and passes the turn. */
function settle(
  state: RedBlackState,
  actorId: PlayerId,
  suit: Suit | null,
  outcome: Outcome | null,
  color = state.color!,
): RedBlackState {
  const card = state.deck[0]!
  const deck = state.deck.slice(1)
  const entry: RedBlackResult = { playerId: actorId, card, color, suit, outcome }
  return {
    ...state,
    deck,
    turn: (state.turn + 1) % state.players.length,
    phase: deck.length === 0 ? 'finished' : 'color',
    color: null,
    log: [...state.log, entry],
  }
}

export const redBlack: GameDefinition<RedBlackState, RedBlackAction, RedBlackView, PenaltyOptions> =
  {
    id: 'redBlack',
    name: 'Rød eller sort',
    minPlayers: MIN_PLAYERS,
    maxPlayers: MAX_PLAYERS,
    modes: ['single', 'multi'],

    setup(players, options, rng) {
      if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
        throw new SetupError(`Red or black needs ${MIN_PLAYERS}-${MAX_PLAYERS} players`)
      }
      return {
        players,
        options,
        deck: shuffle(createDeck(1), rng),
        turn: 0,
        phase: 'color',
        color: null,
        log: [],
      }
    },

    validate(state, action, actorId) {
      if (state.phase === 'finished') return 'GAME_FINISHED'
      if (actorId !== state.players[state.turn]!.id) return 'NOT_YOUR_TURN'
      switch (action.type) {
        case 'guessColor':
          if (state.phase !== 'color') return 'WRONG_PHASE'
          return action.color === 'red' || action.color === 'black' ? null : 'INVALID_ACTION'
        case 'guessSuit':
          if (state.phase !== 'suit') return 'WRONG_PHASE'
          // Only the two suits of the colour that was right.
          return SUITS.includes(action.suit) && colorOf(action.suit) === state.color
            ? null
            : 'INVALID_ACTION'
        case 'stop':
          return state.phase === 'suit' ? null : 'WRONG_PHASE'
        default:
          return 'INVALID_ACTION'
      }
    },

    apply(state, action, actorId) {
      const card = state.deck[0]!
      switch (action.type) {
        case 'guessColor':
          if (colorOf(card.suit) === action.color) {
            return { ...state, phase: 'suit', color: action.color }
          }
          return settle(
            state,
            actorId,
            null,
            { playerId: actorId, kind: 'drink', amount: RED_BLACK_WRONG },
            action.color,
          )
        case 'guessSuit':
          return settle(
            state,
            actorId,
            action.suit,
            action.suit === card.suit
              ? { playerId: actorId, kind: 'give', amount: RED_BLACK_SUIT_GIVE }
              : { playerId: actorId, kind: 'drink', amount: RED_BLACK_WRONG },
          )
        case 'stop':
          return settle(state, actorId, null, null)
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
