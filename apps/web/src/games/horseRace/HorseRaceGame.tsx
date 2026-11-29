import { useState } from 'react'
import {
  HORSE_TRACK,
  MAX_BET,
  MIN_BET,
  SUITS,
  colorOf,
  type Card,
  type HorseRaceAction,
  type HorseRaceView,
  type Suit,
} from '@kortspil/core'
import type { Session } from '../../app'
import { Button } from '../../components/Button'
import { Chip } from '../../components/Chip'
import { ConnectionBanner } from '../../components/ConnectionBanner'
import { EndScreen } from '../../components/EndScreen'
import { GameFrame } from '../../components/GameFrame'
import { Deck, FlipCard, CardBack } from '../../components/PlayingCard'
import { SplitWords } from '../../components/SplitWords'
import { Toast } from '../../components/Toast'
import { SUIT_SYMBOL, da } from '../../i18n/da'
import { useFlipFeedback, useTurnGame } from '../shared/useTurnGame'

const t = da.horseRace
/** Start square plus one per side card plus the finish. */
const SQUARES = HORSE_TRACK + 2

export function HorseRaceGame({ session }: { session: Session }) {
  const g = useTurnGame<HorseRaceView, HorseRaceAction>(session, (v) => v.turnPlayerId)
  const { view, names, penalty } = g
  const [suit, setSuit] = useState<Suit>('hearts')
  const [amount, setAmount] = useState(2)
  const lastCard = view.lastCard
  useFlipFeedback(view.log.length)

  const draws = view.log.filter((e) => e.type === 'move').length
  const backs = view.log.filter((e) => e.type === 'back').length

  if (view.phase === 'finished') {
    return (
      <EndScreen
        reason={t.winner(t.suitName[view.winner!])}
        stats={[
          { value: draws, label: t.statCards },
          { value: backs, label: t.statBack },
          { value: view.players.length, label: t.statPlayers },
        ]}
        onPlayAgain={session.playAgain}
        onQuit={session.quit}
      >
        <h2 className="label mb-2 text-muted">{t.results}</h2>
        <ul className="flex flex-col">
          {view.results.map((o) => (
            <li key={o.playerId} className="border-t border-raise-2 py-3 text-lg">
              <span className={o.kind === 'give' ? 'text-accent' : ''}>
                {da.outcome(names(o.playerId), o, penalty)}
              </span>
            </li>
          ))}
        </ul>
      </EndScreen>
    )
  }

  /** The host (or the shared phone) turns the race cards. */
  const tableActor = session.me ?? view.players[0]!.id
  const canRunTable = g.ready && session.isHost
  const betting = view.phase === 'bet'

  let footer: React.ReactNode
  if (betting && g.myTurn) {
    footer = (
      <>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t.chooseHorse}>
          {SUITS.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={suit === s}
              aria-label={t.suitName[s]}
              onClick={() => setSuit(s)}
              className={`press min-h-14 rounded-2xl text-3xl ${suit === s ? 'bg-paper' : 'bg-raise'} ${colorOf(s) === 'red' ? 'text-card-red' : suit === s ? 'text-ink' : 'text-paper'}`}
            >
              {SUIT_SYMBOL[s]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            className="w-14 px-0 text-2xl"
            aria-label={t.less}
            disabled={amount <= MIN_BET}
            onClick={() => setAmount(amount - 1)}
          >
            −
          </Button>
          <Button
            className="min-h-14 flex-1"
            onClick={() => void g.act({ type: 'bet', suit, amount }, g.turn!)}
          >
            {t.placeBet(penalty(amount))} {SUIT_SYMBOL[suit]}
          </Button>
          <Button
            variant="secondary"
            className="w-14 px-0 text-2xl"
            aria-label={t.more}
            disabled={amount >= MAX_BET}
            onClick={() => setAmount(amount + 1)}
          >
            +
          </Button>
        </div>
      </>
    )
  } else if (betting) {
    footer = (
      <p className="label py-6 text-center text-muted">{da.game.waitingFor(names(g.turn!))}</p>
    )
  } else if (!canRunTable) {
    footer = <p className="label py-6 text-center text-muted">{t.hostDraws}</p>
  }

  const event = [...view.log].reverse().find((e) => e.type !== 'bet')

  return (
    <>
      <GameFrame
        title={betting ? t.betTitle(names(g.turn!)) : t.race}
        rules={{ gameId: 'horseRace', penalty: view.options.penalty }}
        onQuit={session.quit}
        banner={<ConnectionBanner status={g.status} />}
        footer={footer}
      >
        <div className="flex flex-col gap-5 pt-1">
          <Track view={view} />

          {!betting && (
            <div className="flex items-center gap-4">
              <Deck
                label={t.drawLabel}
                disabled={!canRunTable}
                remaining={view.deckCount}
                className="card-sm"
                onDraw={() => void g.act({ type: 'draw' }, tableActor)}
              >
                {lastCard ? (
                  <FlipCard key={view.log.length} card={lastCard} className="card-sm" />
                ) : (
                  <CardBack />
                )}
              </Deck>
              <div className="min-w-0 flex-1" aria-live="polite">
                <p className="display text-[clamp(2rem,10vw,3.5rem)]">
                  <SplitWords key={view.log.length} text={eventText(event)} />
                </p>
                {canRunTable && <p className="label mt-3 text-muted">{t.draw}</p>}
              </div>
            </div>
          )}

          <div>
            <h2 className="label mb-2 text-muted">{t.bets}</h2>
            <div className="flex flex-wrap gap-2">
              {view.players.map((p) => {
                const bet = view.bets[p.id]
                return (
                  <Chip key={p.id} active={!!bet && view.horses[bet.suit] === leader(view)}>
                    {bet ? t.bet(p.name, SUIT_SYMBOL[bet.suit], penalty(bet.amount)) : p.name}
                  </Chip>
                )
              })}
            </div>
          </div>
        </div>
      </GameFrame>
      <Toast message={g.error} onDone={() => g.setError(null)} />
    </>
  )
}

function eventText(event: HorseRaceView['log'][number] | undefined): string {
  switch (event?.type) {
    case 'move':
      return t.moved(t.suitName[event.card.suit])
    case 'back':
      return t.back(t.suitName[event.card.suit])
    case 'reshuffle':
      return t.reshuffle
    default:
      return t.start
  }
}

const leader = (view: HorseRaceView) => Math.max(...SUITS.map((s) => view.horses[s]))

/**
 * Four lanes, one per ace, with the side cards under the squares they guard.
 * Horses slide on the house ease; a side card flips in place when it turns.
 */
function Track({ view }: { view: HorseRaceView }) {
  const cell = `calc((100% - ${SQUARES - 1} * 0.25rem) / ${SQUARES})`
  const grid = { gridTemplateColumns: `repeat(${SQUARES}, minmax(0, 1fr))` }
  return (
    <div className="flex flex-col gap-1.5">
      {SUITS.map((s) => (
        <div
          key={s}
          className="relative rounded-xl bg-raise py-1"
          role="img"
          aria-label={t.lane(t.suitName[s], view.horses[s], HORSE_TRACK + 1)}
        >
          <div className="grid gap-1 px-0" style={grid} aria-hidden>
            {Array.from({ length: SQUARES }, (_, i) => (
              <span
                key={i}
                className={`h-11 ${i === SQUARES - 1 ? 'rounded-r-xl bg-accent/15' : i > 0 ? 'border-l border-raise-2' : ''}`}
              />
            ))}
          </div>
          <div
            className="absolute inset-y-1"
            style={{
              width: cell,
              left: `calc((${cell} + 0.25rem) * ${view.horses[s]})`,
              transition: 'left var(--dur-reveal) var(--ease-house)',
            }}
            aria-hidden
          >
            <Mini rank="A" suit={s} lifted={view.horses[s] === leader(view) && leader(view) > 0} />
          </div>
        </div>
      ))}
      <div className="mt-1 grid gap-1" style={grid}>
        <span />
        {view.sideCards.map((c, i) => (
          <span
            key={i}
            aria-label={c ? `${t.sideCard(i + 1)}: ${da.card.label(c)}` : t.sideCard(i + 1)}
            role="img"
          >
            {c ? <Mini card={c} /> : <span className="card-back block h-11 rounded-lg" />}
          </span>
        ))}
        <span />
      </div>
    </div>
  )
}

/** A card small enough for a track square. */
function Mini({
  card,
  rank,
  suit,
  lifted = false,
}: {
  card?: Card
  rank?: string
  suit?: Suit
  lifted?: boolean
}) {
  const s = card?.suit ?? suit!
  const r = rank ?? da.card.short(card!.rank)
  return (
    <span
      className={`fade-in flex h-11 flex-col items-center justify-center rounded-lg bg-card leading-none shadow-[0_6px_14px_rgb(0_0_0/0.45)] ${colorOf(s) === 'red' ? 'text-card-red' : 'text-card-black'} ${lifted ? 'ring-2 ring-accent' : ''}`}
    >
      <span className="font-display text-base">{r}</span>
      <span className="text-sm">{SUIT_SYMBOL[s]}</span>
    </span>
  )
}
