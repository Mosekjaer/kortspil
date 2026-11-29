import { SUITS, createDeck, type Suit } from '../../cards/card.js'
import type { Rng } from '../../cards/rng.js'
import { shuffle } from '../../cards/shuffle.js'
import { SetupError, type GameDefinition } from '../../engine/types.js'
import { MAX_PLAYERS, MIN_PLAYERS, type Outcome, type PenaltyOptions } from '../outcome.js'
import { HORSE_TRACK, MAX_BET, MIN_BET, WIN_MULTIPLIER } from './types.js'
import type { HorseRaceAction, HorseRaceLogEntry, HorseRaceState, HorseRaceView } from './types.js'

const ACE = 14

/** Each side card turns once every horse has passed it. */
function turnSideCards(state: HorseRaceState): HorseRaceState {
  let { horses, sideRevealed } = state
  const log: HorseRaceLogEntry[] = []
  while (sideRevealed < HORSE_TRACK && SUITS.every((s) => horses[s] >= sideRevealed + 1)) {
    const card = state.sideCards[sideRevealed]!
    horses = { ...horses, [card.suit]: Math.max(0, horses[card.suit] - 1) }
    log.push({ type: 'back', card, index: sideRevealed })
    sideRevealed++
  }
  return { ...state, horses, sideRevealed, log: [...state.log, ...log] }
}

function draw(state: HorseRaceState, rng: Rng): HorseRaceState {
  let { deck, discard } = state
  const log = [...state.log]
  if (deck.length === 0) {
    deck = shuffle(discard, rng)
    discard = []
    log.push({ type: 'reshuffle' })
  }
  const [card, ...rest] = deck
  const horses = { ...state.horses, [card!.suit]: state.horses[card!.suit] + 1 }
  log.push({ type: 'move', card: card! })
  const next: HorseRaceState = { ...state, deck: rest, discard: [...discard, card!], horses, log }
  if (horses[card!.suit] > HORSE_TRACK) {
    return {
      ...next,
      phase: 'finished',
      winner: card!.suit,
      log: [...log, { type: 'winner', suit: card!.suit }],
    }
  }
  return turnSideCards(next)
}

/** Winners hand out their stake doubled; everyone else drinks their stake. */
export function settleBets(state: Pick<HorseRaceState, 'players' | 'bets' | 'winner'>): Outcome[] {
  if (!state.winner) return []
  return state.players.flatMap((p): Outcome[] => {
    const bet = state.bets[p.id]
    if (!bet) return []
    return bet.suit === state.winner
      ? [{ playerId: p.id, kind: 'give' as const, amount: bet.amount * WIN_MULTIPLIER }]
      : [{ playerId: p.id, kind: 'drink' as const, amount: bet.amount }]
  })
}

export const horseRace: GameDefinition<
  HorseRaceState,
  HorseRaceAction,
  HorseRaceView,
  PenaltyOptions
> = {
  id: 'horseRace',
  name: 'Hestevæddeløb',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  modes: ['single', 'multi'],

  setup(players, options, rng) {
    if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
      throw new SetupError(`Horse race needs ${MIN_PLAYERS}-${MAX_PLAYERS} players`)
    }
    const rest = shuffle(
      createDeck(1).filter((c) => c.rank !== ACE),
      rng,
    )
    return {
      players,
      options,
      phase: 'bet',
      horses: Object.fromEntries(SUITS.map((s) => [s, 0])) as Record<Suit, number>,
      sideCards: rest.slice(0, HORSE_TRACK),
      sideRevealed: 0,
      deck: rest.slice(HORSE_TRACK),
      discard: [],
      bets: {},
      turn: 0,
      winner: null,
      log: [],
    }
  },

  validate(state, action, actorId) {
    if (state.phase === 'finished') return 'GAME_FINISHED'
    switch (action.type) {
      case 'bet': {
        if (state.phase !== 'bet') return 'WRONG_PHASE'
        if (actorId !== state.players[state.turn]!.id) return 'NOT_YOUR_TURN'
        const ok =
          SUITS.includes(action.suit) &&
          Number.isInteger(action.amount) &&
          action.amount >= MIN_BET &&
          action.amount <= MAX_BET
        return ok ? null : 'INVALID_ACTION'
      }
      case 'draw':
        // The table card: anyone at the table may turn it (the host in a room).
        if (state.phase !== 'race') return 'WRONG_PHASE'
        return state.players.some((p) => p.id === actorId) ? null : 'NOT_YOUR_TURN'
      default:
        return 'INVALID_ACTION'
    }
  },

  apply(state, action, actorId, rng) {
    if (action.type === 'draw') return draw(state, rng)
    const bet = { suit: action.suit, amount: action.amount }
    const turn = state.turn + 1
    return {
      ...state,
      bets: { ...state.bets, [actorId]: bet },
      turn: turn % state.players.length,
      phase: turn === state.players.length ? 'race' : 'bet',
      log: [...state.log, { type: 'bet', playerId: actorId, bet }],
    }
  },

  view(state) {
    const { deck, discard, sideCards, ...rest } = state
    return {
      ...rest,
      sideCards: sideCards.map((c, i) => (i < state.sideRevealed ? c : null)),
      deckCount: deck.length,
      turnPlayerId: state.phase === 'bet' ? state.players[state.turn]!.id : null,
      lastCard: discard.at(-1) ?? null,
      results: settleBets(state),
    }
  },

  isFinished(state) {
    return state.phase === 'finished'
  },
}
