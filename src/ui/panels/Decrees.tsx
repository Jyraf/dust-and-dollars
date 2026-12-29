import { DECREE, DECREES, type DecreeId } from '../../content/laws'
import { MYTHICS } from '../../content/mythic'
import { hasDecree } from '../../core/formulas/territory'
import type { GameState } from '../../core/state/types'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { ForemanButton } from './ForemanDialog'
import { signatures } from './lawText'

/** Ce qu'il faut signer pour embaucher chacun des deux acheteurs. */
export type Helper = 'foreman' | 'tailor'

/** Met un acheteur au travail ou en pause. Absent tant que son décret n'est pas signé. */
export function HelperChip({ id, className = '' }: { id: Helper; className?: string }) {
  const hired = useGame((s) => hasDecree(s.game, id)), on = useGame((s) => s.game.permanent.settings[id])
  const update = useGame((s) => s.updateSettings)
  if (!hired) return null
  return (
    <button type="button" aria-pressed={on} title={t(`decrees.${id}.${on ? 'on' : 'off'}`)} onClick={() => update({ [id]: !on })} className={`ui-chip whitespace-nowrap rounded border border-line px-2 py-0.5 text-sm font-bold ${on ? 'bg-bar text-gold' : 'bg-surface hover:bg-shade/50'} ${className}`}>
      {on ? '✓ ' : ''}{t(`decrees.${id}.name`)}
    </button>
  )
}

/** Décrets de l'Union (GDD §10.7) : achetés avec les signatures en poche, ils valent partout et pour toujours. */
export function Decrees({ game }: { game: GameState }) {
  const sign = useGame((s) => s.signDecree), update = useGame((s) => s.updateSettings)
  const { signatures: purse } = game.permanent.governor, { reserve } = game.permanent.settings
  const helpers = hasDecree(game, 'foreman') || hasDecree(game, 'tailor')
  // Une pièce mythique ne se rachète pas : une fois les huit forgées, le Tailleur n'a plus rien à faire.
  const idle = MYTHICS.every(({ id }) => (game.permanent.mythics[id] ?? 0) > 0)
  const params: Record<DecreeId, Record<string, number>> = { settlers: DECREE.settlers, foreman: {}, tailor: {}, thirdSeat: {} }
  return (
    <>
      <p className="mb-2 text-xs">{t('decrees.help')}</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {DECREES.map(({ id, cost }) => {
          const signed = hasDecree(game, id)
          return (
            <li key={id} className={`ui-card flex flex-col items-start rounded border-2 p-2 ${signed ? 'border-gold bg-highlight' : 'border-line bg-surface'}`}>
              <b className="font-western text-base">{t(`decrees.${id}.name`)}</b>
              <span className="flex-1">{t(`decrees.${id}.effect`, params[id])}</span>
              {id === 'tailor' && idle && <span className="text-xs italic text-alert">{t('decrees.tailor.idle')}</span>}
              {signed ? (
                <span className="mt-1 text-xs font-bold text-coin">✓ {t('decrees.signed')}</span>
              ) : (
                <button type="button" disabled={purse < cost} onClick={() => sign(id)} className="ui-chip mt-1 rounded border border-line bg-bar px-3 py-1 text-xs font-bold text-gold hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-50">
                  {t('decrees.sign', { signatures: signatures(cost) })}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {helpers && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <HelperChip id="foreman" />
          {hasDecree(game, 'foreman') && <ForemanButton label />}
          <HelperChip id="tailor" />
          <label className="flex flex-wrap items-center gap-2 text-xs">
            {t('decrees.reserve')}
            <select value={reserve} onChange={(e) => update({ reserve: Number(e.target.value) })} className="ui-chip rounded border border-line bg-surface px-2 py-1">
              {DECREE.reserves.map((n) => <option key={n} value={n} className="bg-surface text-ink">{n ? t('decrees.minutes', { count: n }) : t('decrees.nothing')}</option>)}
            </select>
          </label>
          <p className="w-full text-xs italic text-ink/70">{t('decrees.reserveHint')}</p>
        </div>
      )}
    </>
  )
}
