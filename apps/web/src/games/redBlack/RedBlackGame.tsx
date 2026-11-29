import {
  RED_BLACK_SUIT_GIVE,
  RED_BLACK_WRONG,
  SUITS,
  colorOf,
  type RedBlackAction,
  type RedBlackView,
} from '@kortspil/core'
import type { Session } from '../../app'
import { Button } from '../../components/Button'
import { Chip } from '../../components/Chip'
import { ConnectionBanner } from '../../components/ConnectionBanner'
import { EndScreen } from '../../components/EndScreen'
import { GameFrame } from '../../components/GameFrame'
import { CardBack, FlipCard } from '../../components/PlayingCard'
import { SplitWords } from '../../components/SplitWords'
import { Toast } from '../../components/Toast'
import { SUIT_SYMBOL, da } from '../../i18n/da'
import { useFlipFeedback, useTurnGame } from '../shared/useTurnGame'

export function RedBlackGame({ session }: { session: Session }) {
  const g = useTurnGame<RedBlackView, RedBlackAction>(session, (v) => v.turnPlayerId)
  const { view, names, penalty } = g
  const t = da.redBlack
  const last = view.log.at(-1)
  useFlipFeedback(view.log.length)

  if (view.phase === 'finished') {
    return (
      <EndScreen
        reason={da.game.finish.deckEmpty}
        stats={[
          { value: view.log.length, label: t.statCards },
          { value: view.log.filter((e) => e.outcome?.kind === 'give').length, label: t.statSuits },
          { value: view.log.filter((e) => e.outcome?.kind === 'drink').length, label: t.statWrong },
        ]}
        onPlayAgain={session.playAgain}
        onQuit={session.quit}
      />
    )
  }

  const act = (action: RedBlackAction) => void g.act(action, g.turn!)
  const suitOpen = view.phase === 'suit'

  let footer: React.ReactNode
  if (!g.myTurn) {
    footer = (
      <p className="label py-6 text-center text-muted">{da.game.waitingFor(names(g.turn!))}</p>
    )
  } else if (suitOpen) {
    footer = (
      <>
        <div className="grid grid-cols-2 gap-3">
          {SUITS.filter((s) => colorOf(s) === view.color).map((suit) => (
            <Button
              key={suit}
              variant="secondary"
              className="min-h-18 text-xl"
              onClick={() => act({ type: 'guessSuit', suit })}
            >
              <span className={view.color === 'red' ? 'text-card-red' : ''}>
                {SUIT_SYMBOL[suit]}
              </span>{' '}
              {da.horseRace.suitName[suit]}
            </Button>
          ))}
        </div>
        <Button variant="ghost" onClick={() => act({ type: 'stop' })}>
          {t.stop}
        </Button>
      </>
    )
  } else {
    footer = (
      <div className="grid grid-cols-2 gap-3">
        <Button
          className="min-h-18 text-xl"
          onClick={() => act({ type: 'guessColor', color: 'red' })}
        >
          ♥ ♦ {t.red}
        </Button>
        <Button
          variant="outline"
          className="min-h-18 text-xl"
          onClick={() => act({ type: 'guessColor', color: 'black' })}
        >
          ♠ ♣ {t.black}
        </Button>
      </div>
    )
  }

  return (
    <>
      <GameFrame
        title={g.title}
        rules={{ gameId: 'redBlack', penalty: view.options.penalty }}
        onQuit={session.quit}
        banner={<ConnectionBanner status={g.status} />}
        footer={footer}
      >
        <div className="flex flex-col gap-5 pt-1">
          <div className="flex items-end justify-center gap-4">
            {last && <FlipCard key={last.card.id} card={last.card} className="card-sm" />}
            <div
              className={`${last ? 'card-size card-sm' : 'card-size'} ${suitOpen ? '-translate-y-3 rotate-2' : ''}`}
              style={{
                transition:
                  'translate var(--dur-base) var(--ease-house), rotate var(--dur-base) var(--ease-house)',
              }}
            >
              <CardBack />
            </div>
          </div>

          <div aria-live="polite">
            {suitOpen ? (
              <div key="suit">
                <p className="display text-[clamp(3rem,17vw,6rem)] text-accent">
                  <SplitWords text={t.suitQuestion} />
                </p>
                <p className="mt-3 text-lg text-muted">
                  {t.suitHint(penalty(RED_BLACK_SUIT_GIVE), penalty(RED_BLACK_WRONG))}
                </p>
              </div>
            ) : last ? (
              <div key={view.log.length}>
                <p className="label text-muted">{da.card.label(last.card)}</p>
                <p className="display mt-2 text-[clamp(2.25rem,11vw,4rem)]">
                  <SplitWords
                    text={
                      last.outcome
                        ? da.outcome(names(last.playerId), last.outcome, penalty)
                        : t.stopped(names(last.playerId))
                    }
                  />
                </p>
              </div>
            ) : (
              <p className="display text-[clamp(3rem,17vw,6rem)]">
                <SplitWords text={t.colorQuestion} />
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Chip>{t.deckCount(view.deckCount)}</Chip>
          </div>
        </div>
      </GameFrame>
      <Toast message={g.error} onDone={() => g.setError(null)} />
    </>
  )
}
