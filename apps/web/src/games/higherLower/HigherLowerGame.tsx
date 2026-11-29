import type { HigherLowerAction, HigherLowerView } from '@kortspil/core'
import type { Session } from '../../app'
import { Button } from '../../components/Button'
import { Chip } from '../../components/Chip'
import { ConnectionBanner } from '../../components/ConnectionBanner'
import { EndScreen } from '../../components/EndScreen'
import { GameFrame } from '../../components/GameFrame'
import { CardBack, FlipCard } from '../../components/PlayingCard'
import { SplitWords } from '../../components/SplitWords'
import { Toast } from '../../components/Toast'
import { da } from '../../i18n/da'
import { useFlipFeedback, useTurnGame } from '../shared/useTurnGame'

export function HigherLowerGame({ session }: { session: Session }) {
  const g = useTurnGame<HigherLowerView, HigherLowerAction>(session, (v) => v.turnPlayerId)
  const { view, names, penalty } = g
  const t = da.higherLower
  const top = view.pile.at(-1)!
  const last = view.log.at(-1)
  useFlipFeedback(top.id)

  if (view.phase === 'finished') {
    return (
      <EndScreen
        reason={da.game.finish.deckEmpty}
        stats={[
          { value: view.log.length, label: t.statGuesses },
          { value: longestPile(view), label: t.statLongest },
          { value: view.log.filter((e) => !e.correct).length, label: t.statMisses },
        ]}
        onPlayAgain={session.playAgain}
        onQuit={session.quit}
      />
    )
  }

  const guess = (guess: 'higher' | 'lower') => void g.act({ type: 'guess', guess }, g.turn!)

  return (
    <>
      <GameFrame
        title={g.title}
        rules={{ gameId: 'higherLower', penalty: view.options.penalty }}
        onQuit={session.quit}
        banner={<ConnectionBanner status={g.status} />}
        footer={
          g.myTurn ? (
            <>
              <p className="label text-center text-muted">{t.equalHint}</p>
              <div className="grid grid-cols-2 gap-3">
                <Button className="min-h-18 text-xl" onClick={() => guess('higher')}>
                  ▲ {t.higher}
                </Button>
                <Button
                  variant="outline"
                  className="min-h-18 text-xl"
                  onClick={() => guess('lower')}
                >
                  ▼ {t.lower}
                </Button>
              </div>
            </>
          ) : (
            <p className="label py-6 text-center text-muted">
              {da.game.waitingFor(names(g.turn!))}
            </p>
          )
        }
      >
        <div className="flex flex-col items-center gap-5 pt-1">
          <div className="relative">
            {/* The pile shows its height: one offset card back per card under the top. */}
            {view.pile
              .slice(0, -1)
              .slice(-4)
              .map((c, i, arr) => (
                <div
                  key={c.id}
                  className="card-size absolute inset-0"
                  style={{
                    transform: `translate(${(arr.length - i) * -6}px, ${(arr.length - i) * 5}px) rotate(${(arr.length - i) * -2}deg)`,
                    opacity: 0.4 + i * 0.12,
                  }}
                >
                  <CardBack />
                </div>
              ))}
            <FlipCard key={top.id} card={top} />
          </div>

          <div className="flex w-full items-end justify-between gap-4">
            <div>
              <p className="label text-muted">{t.pile}</p>
              <p
                key={view.pile.length}
                className="display fade-in text-[clamp(4rem,22vw,7rem)] text-accent"
              >
                {view.pile.length}
              </p>
            </div>
            <p className="label pb-3 text-right text-muted">
              {t.pileCost(penalty(view.pile.length + 1))}
            </p>
          </div>

          <div className="w-full" aria-live="polite">
            {last ? (
              <div key={view.log.length}>
                <p className="label text-muted">
                  {t.guessed(names(last.playerId), t[last.guess], last.correct)}
                </p>
                {last.outcome && (
                  <p className="display mt-2 text-[clamp(2.25rem,11vw,4rem)]">
                    <SplitWords text={da.outcome(names(last.playerId), last.outcome, penalty)} />
                  </p>
                )}
              </div>
            ) : (
              <p className="label text-muted">{t.firstCard}</p>
            )}
          </div>

          <div className="flex w-full flex-wrap gap-2">
            <Chip>{t.deckCount(view.deckCount)}</Chip>
          </div>
        </div>
      </GameFrame>
      <Toast message={g.error} onDone={() => g.setError(null)} />
    </>
  )
}

/** Longest run of hits plus the card it started on. */
function longestPile(view: HigherLowerView): number {
  let best = 1
  let run = 1
  for (const e of view.log) {
    run = e.correct ? run + 1 : 1
    best = Math.max(best, run)
  }
  return best
}
