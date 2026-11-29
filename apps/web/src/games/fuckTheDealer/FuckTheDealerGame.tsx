import { RANKS, type FtdAction, type FtdView, type Rank } from '@kortspil/core'
import type { Session } from '../../app'
import { Chip } from '../../components/Chip'
import { ConnectionBanner } from '../../components/ConnectionBanner'
import { EndScreen } from '../../components/EndScreen'
import { GameFrame } from '../../components/GameFrame'
import { CardBack, FlipCard } from '../../components/PlayingCard'
import { SplitWords } from '../../components/SplitWords'
import { Toast } from '../../components/Toast'
import { da } from '../../i18n/da'
import { useFlipFeedback, useTurnGame } from '../shared/useTurnGame'

export function FuckTheDealerGame({ session }: { session: Session }) {
  const g = useTurnGame<FtdView, FtdAction>(session, (v) => v.turnPlayerId)
  const { view, names, penalty } = g
  const t = da.fuckTheDealer
  const last = view.log.at(-1)
  useFlipFeedback(view.log.length)

  if (view.phase === 'finished') {
    return (
      <EndScreen
        reason={da.game.finish.deckEmpty}
        stats={[
          { value: view.log.length, label: t.statCards },
          { value: view.log.filter((e) => e.outcome.kind === 'give').length, label: t.statHits },
          {
            value: Math.max(
              0,
              ...view.log.map((e) => (e.outcome.kind === 'drink' ? e.outcome.amount : 0)),
            ),
            label: t.statDistance,
          },
        ]}
        onPlayAgain={session.playAgain}
        onQuit={session.quit}
      />
    )
  }

  /** On the second guess only ranks on the hinted side make sense. */
  const possible = (r: Rank) =>
    view.played[r] < 4 &&
    (view.firstGuess === null ||
      (view.hint === 'higher' ? r > view.firstGuess : r < view.firstGuess))

  return (
    <>
      <GameFrame
        title={g.title}
        rules={{ gameId: 'fuckTheDealer', penalty: view.options.penalty }}
        onQuit={session.quit}
        banner={<ConnectionBanner status={g.status} />}
        footer={
          g.myTurn ? (
            <>
              <p className="label text-center text-muted">
                {view.firstGuess === null ? t.question : t.secondQuestion}
              </p>
              <RankPad
                view={view}
                possible={possible}
                onPick={(rank) => void g.act({ type: 'guess', rank }, g.turn!)}
              />
            </>
          ) : (
            <>
              <RankPad view={view} possible={possible} />
              <p className="label py-2 text-center text-muted">
                {da.game.waitingFor(names(g.turn!))}
              </p>
            </>
          )
        }
      >
        <div className="flex flex-col gap-5 pt-1">
          <div className="flex items-end justify-center gap-4">
            {last && (
              <div className="flex flex-col items-center gap-2">
                <FlipCard key={last.card.id} card={last.card} className="card-sm" />
              </div>
            )}
            <div className={last ? 'card-size card-sm' : 'card-size'}>
              <CardBack />
            </div>
          </div>

          <div aria-live="polite">
            {view.hint && view.firstGuess !== null ? (
              <div key={`hint-${view.log.length}`}>
                <p className="label text-muted">{t.dealerSays}</p>
                <p className="display mt-1 text-[clamp(4rem,24vw,8rem)] text-accent">
                  <SplitWords text={t.hint[view.hint]} />
                </p>
                <p className="mt-2 text-xl">
                  {t.hintBody(da.card.short(view.firstGuess), view.hint)}
                </p>
              </div>
            ) : last ? (
              <div key={view.log.length}>
                <p className="label text-muted">
                  {t.was(names(last.playerId), da.card.label(last.card))}
                </p>
                <p className="display mt-2 text-[clamp(2.25rem,11vw,4rem)]">
                  <SplitWords text={da.outcome(names(last.playerId), last.outcome, penalty)} />
                </p>
              </div>
            ) : (
              <p className="label text-muted">{t.firstCard}</p>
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

/**
 * The guess keys double as the overview of played cards: four pips per rank,
 * filled for each one already turned.
 */
function RankPad({
  view,
  possible,
  onPick,
}: {
  view: FtdView
  possible: (r: Rank) => boolean
  /** Without it the pad is a read-only overview. */
  onPick?: (r: Rank) => void
}) {
  return (
    <div className="grid grid-cols-7 gap-1.5" role="group" aria-label={da.fuckTheDealer.played}>
      {RANKS.map((r) => (
        <button
          key={r}
          type="button"
          disabled={!onPick || !possible(r)}
          onClick={() => onPick?.(r)}
          aria-label={da.fuckTheDealer.playedCount(da.card.rank(r), view.played[r])}
          className={`press flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-raise enabled:active:bg-raise-2 ${
            onPick && !possible(r) ? 'opacity-35' : ''
          } ${view.firstGuess === r ? 'ring-2 ring-accent' : ''}`}
        >
          <span className="font-display text-2xl leading-none">{da.card.short(r)}</span>
          <span className="flex gap-0.5" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={`size-1.5 rounded-full ${i < view.played[r] ? 'bg-accent' : 'bg-raise-2'}`}
              />
            ))}
          </span>
        </button>
      ))}
    </div>
  )
}
