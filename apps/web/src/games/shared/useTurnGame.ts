import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  formatPenalty,
  resolvePenalty,
  type Player,
  type PlayerId,
  type PenaltySetting,
} from '@kortspil/core'
import type { Session } from '../../app'
import { feedback } from '../../feedback'
import { da } from '../../i18n/da'
import type { Runner } from '../../runtime/runner'
import { useRunner } from '../../runtime/useRunner'

interface BaseView {
  players: Player[]
  options: { penalty: PenaltySetting }
}

/**
 * The plumbing every turn-based game shares: names, penalty phrasing, acting
 * for the seat in turn, and feedback when a turn reaches this phone.
 */
export function useTurnGame<View extends BaseView, Action>(
  session: Session,
  turnId: (view: View) => PlayerId | null,
) {
  const runner = session.runner as Runner<View, Action>
  const { view, status, dispatch } = useRunner(runner)
  const [error, setError] = useState<string | null>(null)

  const names = useMemo(() => {
    const map = new Map(view.players.map((p) => [p.id, p.name]))
    return (id: string) => map.get(id) ?? '?'
  }, [view.players])

  const penalty = useCallback(
    (n: number) => formatPenalty(n, resolvePenalty(view.options.penalty)),
    [view.options.penalty],
  )

  const ready = status === 'ready'
  const turn = turnId(view)
  const myTurn = ready && turn !== null && session.canActFor(turn)

  /** Plays as `actor`; in a room the own seat goes without actingAs. */
  const act = useCallback(
    async (action: Action, actor: PlayerId) => {
      const err = await dispatch(action, actor === session.me ? undefined : actor)
      if (err) setError(da.errorText(err))
    },
    [dispatch, session.me],
  )

  const wasMine = useRef(false)
  useEffect(() => {
    const mine = turn !== null && session.onThisPhone(turn)
    if (mine && !wasMine.current) feedback.yourTurn()
    wasMine.current = mine
  }, [session, turn])

  const title =
    turn === null ? '' : turn === session.me ? da.game.yourTurn : da.game.turn(names(turn))

  return { view, status, ready, names, penalty, turn, myTurn, act, title, error, setError }
}

/** Card sound whenever `key` changes after the first render. */
export function useFlipFeedback(key: unknown) {
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    feedback.cardFlip()
  }, [key])
}
