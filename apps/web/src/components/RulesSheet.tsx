import { useState } from 'react'
import {
  RANKS,
  formatPenalty,
  renderRuleText,
  resolvePenalty,
  type GameId,
  type PenaltySetting,
  type RuleSet,
} from '@kortspil/core'
import { da } from '../i18n/da'
import { BottomSheet } from './BottomSheet'

/** How a game is played, phrased with the penalty in use. Ring of Fire adds its card rules. */
export function RulesSheet({
  gameId,
  open,
  onClose,
  penalty,
  cardRules,
}: {
  gameId: GameId
  open: boolean
  onClose: () => void
  penalty: PenaltySetting
  cardRules?: RuleSet
}) {
  const p = (n: number) => formatPenalty(n, resolvePenalty(penalty))
  const { lead, steps } = da.rules.text[gameId](p)
  return (
    <BottomSheet open={open} title={da.games[gameId].name} onClose={onClose}>
      <p className="text-xl leading-snug text-pretty">{lead}</p>
      <ol className="mt-5 flex flex-col">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-4 border-t border-raise-2 py-4">
            <span className="display w-7 shrink-0 text-3xl text-accent">{i + 1}</span>
            <span className="text-lg leading-snug text-pretty">{step}</span>
          </li>
        ))}
      </ol>
      {cardRules && (
        <>
          <h3 className="label mt-4 mb-2 text-muted">{da.rules.cardRules}</h3>
          <dl className="flex flex-col">
            {[RANKS.at(-1)!, ...RANKS.slice(0, -1)].map((rank) => (
              <div key={rank} className="flex gap-4 border-t border-raise-2 py-3">
                <dt className="display w-10 shrink-0 text-3xl">{da.card.short(rank)}</dt>
                <dd>
                  <span className="font-semibold">{cardRules[rank].name}</span>
                  <span className="mt-0.5 block text-muted">
                    {renderRuleText(cardRules[rank], penalty)}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </BottomSheet>
  )
}

/** A quiet "Regler" text button that opens the sheet; for headers and lists. */
export function RulesButton(
  props: Omit<React.ComponentProps<typeof RulesSheet>, 'open' | 'onClose'>,
) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={da.rules.title(da.games[props.gameId].name)}
        className="press label min-h-12 rounded-full px-4 text-paper ring-2 ring-raise-2 ring-inset active:bg-raise"
      >
        {da.rules.button}
      </button>
      <RulesSheet {...props} open={open} onClose={() => setOpen(false)} />
    </>
  )
}
