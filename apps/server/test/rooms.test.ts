import { describe, expect, it } from 'vitest'
import {
  DEFAULT_BUSSEN_OPTIONS,
  DEFAULT_OPTIONS,
  DEFAULT_PENALTY_OPTIONS,
  createSeededRng,
  type RingOfFireView,
} from '@kortspil/core'
import { HOST_HANDOVER_MS, MAX_ROOMS_PER_IP, ROOM_TTL_MS, createRoomStore } from '../src/rooms.js'

const rng = createSeededRng(1)

function setup() {
  let t = 0
  const store = createRoomStore({ now: () => t, publicUrl: 'https://kort.test' })
  const created = store.create({
    gameId: 'ringOfFire',
    hostName: 'Mads',
    options: DEFAULT_OPTIONS,
    ip: '1.1.1.1',
    socketId: 's-host',
  })
  return { store, room: created.room, host: created.player, advance: (ms: number) => (t += ms) }
}

describe('room store', () => {
  it('creates a room with a 4-character code without look-alikes', () => {
    const { room, host } = setup()
    expect(room.code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{4}$/)
    expect(host.token!.length).toBeGreaterThanOrEqual(22)
    expect(room.hostId).toBe(host.id)
  })

  it('rejects invalid options and unsupported games', () => {
    const { store } = setup()
    const base = { hostName: 'X', ip: '2.2.2.2', socketId: 's' }
    expect(() => store.create({ ...base, gameId: 'ringOfFire', options: {} })).toThrow(
      'BAD_REQUEST',
    )
    expect(() => store.create({ ...base, gameId: 'bussen', options: {} })).toThrow('BAD_REQUEST')
  })

  it('limits rooms per IP', () => {
    const { store } = setup()
    for (let i = 1; i < MAX_ROOMS_PER_IP; i++) {
      store.create({
        gameId: 'ringOfFire',
        hostName: 'H',
        options: DEFAULT_OPTIONS,
        ip: '1.1.1.1',
        socketId: `s${i}`,
      })
    }
    expect(() =>
      store.create({
        gameId: 'ringOfFire',
        hostName: 'H',
        options: DEFAULT_OPTIONS,
        ip: '1.1.1.1',
        socketId: 'x',
      }),
    ).toThrow('TOO_MANY_ROOMS')
  })

  it('joins, rejects duplicate names and joins mid-game', () => {
    const { store, room, host } = setup()
    store.join({ roomCode: room.code.toLowerCase().toUpperCase(), name: 'Sara', socketId: 's2' })
    expect(() => store.join({ roomCode: room.code, name: 'sara', socketId: 's3' })).toThrow(
      'NAME_TAKEN',
    )
    store.start(room, host.id, rng)
    expect(() => store.join({ roomCode: room.code, name: 'Ole', socketId: 's4' })).toThrow(
      'GAME_IN_PROGRESS',
    )
    expect(() => store.join({ roomCode: 'ZZZZ', name: 'Ole', socketId: 's4' })).toThrow(
      'ROOM_NOT_FOUND',
    )
  })

  it('caps the room at 12 players', () => {
    const { store, room } = setup()
    for (let i = 1; i < 12; i++)
      store.join({ roomCode: room.code, name: `P${i}`, socketId: `s${i}` })
    expect(() => store.join({ roomCode: room.code, name: 'P12', socketId: 'x' })).toThrow(
      'ROOM_FULL',
    )
  })

  it('only the host manages the room', () => {
    const { store, room, host } = setup()
    const sara = store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' }).player
    expect(() => store.start(room, sara.id, rng)).toThrow('NOT_HOST')
    expect(() => store.reorder(room, sara.id, [sara.id, host.id])).toThrow('NOT_HOST')
    store.reorder(room, host.id, [sara.id, host.id])
    expect(room.players.map((p) => p.name)).toEqual(['Sara', 'Mads'])
  })

  it('lets the host act for guests but not for online players', () => {
    const { store, room, host } = setup()
    const guest = store.addGuest(room, host.id, 'Gæst')
    const sara = store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' }).player
    store.reorder(room, host.id, [guest.id, sara.id, host.id])
    store.start(room, host.id, rng)

    expect(() => store.action(room, sara.id, { type: 'draw' }, guest.id, rng)).toThrow('NOT_HOST')
    expect(() => store.action(room, host.id, { type: 'draw' }, undefined, rng)).toThrow(
      'NOT_YOUR_TURN',
    )
    store.action(room, host.id, { type: 'draw' }, guest.id, rng)
    const view = store.viewFor(room, sara.id)!.view as RingOfFireView
    expect(view.lastDrawerId).toBe(guest.id)

    // Sara is online, so the host may not play her turn...
    expect(() => store.action(room, host.id, { type: 'draw' }, sara.id, rng)).toThrow(
      'NOT_YOUR_TURN',
    )
    // ...until she drops off.
    store.disconnect('s2')
    store.action(room, host.id, { type: 'draw' }, sara.id, rng)
  })

  it('lets any player seat guests on their own phone and play their turns', () => {
    const { store, room, host } = setup()
    const sara = store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' }).player
    const ole = store.addGuest(room, sara.id, 'Ole')
    expect(ole.ownerId).toBe(sara.id)
    expect(() => store.addGuest(room, ole.id, 'Kim')).toThrow('BAD_REQUEST')
    store.reorder(room, host.id, [ole.id, sara.id, host.id])
    store.start(room, host.id, rng)

    // Sara's phone is online, so only Sara plays Ole's turn.
    expect(() => store.action(room, host.id, { type: 'draw' }, ole.id, rng)).toThrow(
      'NOT_YOUR_TURN',
    )
    store.action(room, sara.id, { type: 'draw' }, ole.id, rng)
    const view = store.viewFor(room, host.id)!.view as RingOfFireView
    expect(view.lastDrawerId).toBe(ole.id)
  })

  it('lets the host take over guests whose phone went offline', () => {
    const { store, room, host } = setup()
    const sara = store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' }).player
    const ole = store.addGuest(room, sara.id, 'Ole')
    store.reorder(room, host.id, [ole.id, sara.id, host.id])
    store.start(room, host.id, rng)
    store.disconnect('s2')
    const ole2 = store.publicState(room, 'http://x').players.find((p) => p.id === ole.id)!
    expect(ole2).toMatchObject({ online: false, ownerId: sara.id, isGuest: true })
    store.action(room, host.id, { type: 'draw' }, ole.id, rng)
  })

  it('lets an owner remove their own guests, and removes guests with their owner', () => {
    const { store, room, host } = setup()
    const sara = store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' }).player
    const ole = store.addGuest(room, sara.id, 'Ole')
    const kim = store.addGuest(room, host.id, 'Kim')
    expect(() => store.kick(room, sara.id, kim.id)).toThrow('NOT_HOST')
    store.kick(room, sara.id, ole.id)
    expect(room.players.map((p) => p.name)).toEqual(['Mads', 'Sara', 'Kim'])

    store.addGuest(room, sara.id, 'Ole')
    store.leave(room, sara.id)
    expect(room.players.map((p) => p.name)).toEqual(['Mads', 'Kim'])
  })

  it('rejects malformed actions', () => {
    const { store, room, host } = setup()
    store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' })
    store.start(room, host.id, rng)
    expect(() => store.action(room, host.id, { type: 'cheat' }, undefined, rng)).toThrow(
      'INVALID_ACTION',
    )
  })

  it('bumps the view version on every change and never sends the deck', () => {
    const { store, room, host } = setup()
    store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' })
    store.start(room, host.id, rng)
    const v1 = store.viewFor(room, host.id)!
    store.action(room, host.id, { type: 'draw' }, undefined, rng)
    const v2 = store.viewFor(room, host.id)!
    expect(v2.version).toBe(v1.version + 1)
    expect(v2.view).not.toHaveProperty('deck')
  })

  it('rejoins with the token and rejects unknown tokens', () => {
    const { store, room, host } = setup()
    store.disconnect('s-host')
    expect(store.publicState(room, 'http://x').players[0]!.online).toBe(false)
    const again = store.rejoin({ roomCode: room.code, token: host.token!, socketId: 's-new' })
    expect(again.player.id).toBe(host.id)
    expect(store.whoIs('s-new')?.player.id).toBe(host.id)
    expect(() =>
      store.rejoin({ roomCode: room.code, token: 'x'.repeat(22), socketId: 's' }),
    ).toThrow('INVALID_TOKEN')
  })

  it('hands the host role to the next connected player on leave', () => {
    const { store, room, host } = setup()
    store.addGuest(room, host.id, 'Gæst')
    const sara = store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' }).player
    store.leave(room, host.id)
    expect(room.hostId).toBe(sara.id)
  })

  it('hands over a host who stays offline', () => {
    const { store, room, host, advance } = setup()
    const sara = store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' }).player
    store.disconnect('s-host')
    advance(HOST_HANDOVER_MS - 1)
    store.sweep()
    expect(room.hostId).toBe(host.id)
    advance(1)
    expect(store.sweep().changed).toContain(room)
    expect(room.hostId).toBe(sara.id)
  })

  it('deletes rooms after 30 minutes without connected players', () => {
    const { store, room, advance } = setup()
    store.disconnect('s-host')
    advance(ROOM_TTL_MS - 1)
    store.sweep()
    expect(store.rooms.has(room.code)).toBe(true)
    advance(1)
    expect(store.sweep().closed).toEqual([room.code])
    expect(store.rooms.has(room.code)).toBe(false)
  })

  it('builds join links from PUBLIC_URL', () => {
    const { store, room } = setup()
    expect(store.publicState(room, 'http://ignored').joinUrl).toBe(
      `https://kort.test/r/${room.code}`,
    )
  })

  it('restricts Bussen table actions to the host', () => {
    const { store, room, host } = setup()
    const sara = store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' }).player
    store.configure(room, host.id, 'bussen', DEFAULT_BUSSEN_OPTIONS)
    store.start(room, host.id, rng)
    const guesses = ['red', 'higher', 'inside', 'hearts'] as const
    for (let round = 0; round < 4; round++) {
      store.action(room, host.id, { type: 'guess', guess: guesses[round] }, undefined, rng)
      store.action(room, sara.id, { type: 'guess', guess: guesses[round] }, undefined, rng)
    }
    expect(() => store.action(room, sara.id, { type: 'revealNext' }, undefined, rng)).toThrow(
      'NOT_HOST',
    )
    store.action(room, host.id, { type: 'revealNext' }, undefined, rng)
  })
  it.each([
    ['higherLower', { type: 'guess', guess: 'higher' }],
    ['fuckTheDealer', { type: 'guess', rank: 7 }],
    ['redBlack', { type: 'guessColor', color: 'red' }],
    ['horseRace', { type: 'bet', suit: 'hearts', amount: 3 }],
  ] as const)('plays %s in a room', (gameId, action) => {
    const { store, room, host } = setup()
    store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' })
    store.configure(room, host.id, gameId, DEFAULT_PENALTY_OPTIONS)
    store.start(room, host.id, rng)
    const before = store.viewFor(room, host.id)!.version
    store.action(room, host.id, action, undefined, rng)
    expect(store.viewFor(room, host.id)!.version).toBe(before + 1)
    expect(store.viewFor(room, host.id)!.view).not.toHaveProperty('deck')
  })

  it('rejects out-of-range guesses and bets', () => {
    const { store, room, host } = setup()
    store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' })
    store.configure(room, host.id, 'fuckTheDealer', DEFAULT_PENALTY_OPTIONS)
    store.start(room, host.id, rng)
    expect(() => store.action(room, host.id, { type: 'guess', rank: 1 }, undefined, rng)).toThrow(
      'INVALID_ACTION',
    )
    const race = setup()
    race.store.join({ roomCode: race.room.code, name: 'Sara', socketId: 's2' })
    race.store.configure(race.room, race.host.id, 'horseRace', DEFAULT_PENALTY_OPTIONS)
    race.store.start(race.room, race.host.id, rng)
    const bet = { type: 'bet', suit: 'hearts', amount: 6 }
    expect(() => race.store.action(race.room, race.host.id, bet, undefined, rng)).toThrow(
      'INVALID_ACTION',
    )
  })

  it('lets only the host turn horse race cards', () => {
    const { store, room, host } = setup()
    const sara = store.join({ roomCode: room.code, name: 'Sara', socketId: 's2' }).player
    store.configure(room, host.id, 'horseRace', DEFAULT_PENALTY_OPTIONS)
    store.start(room, host.id, rng)
    store.action(room, host.id, { type: 'bet', suit: 'hearts', amount: 1 }, undefined, rng)
    store.action(room, sara.id, { type: 'bet', suit: 'clubs', amount: 2 }, undefined, rng)
    expect(() => store.action(room, sara.id, { type: 'draw' }, undefined, rng)).toThrow('NOT_HOST')
    store.action(room, host.id, { type: 'draw' }, undefined, rng)
  })
})
