import { useCallback, useState } from 'react'
import { play } from '../../audio/sound'
import { Sprite } from '../../assets/sprites'
import { CHESTS, RARITIES, TRINKET_MAX_LEVEL, TRINKETS, TRINKETS_BY_ID, type TrinketDef } from '../../content/trinkets'
import type { ChestContent } from '../../core/engine/trinkets'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { ChestOpening } from './ChestOpening'
import { RARITY_LOOK, trinketText } from './trinketText'

/** Malles et accessoires (GDD §5.9) : on ouvre, on choisit ses accessoires, on regarde sa collection. */
export function ChestsPanel() {
  const { chests, slots, levels, dry } = useGame((s) => s.game.permanent.trinkets)
  const wear = useGame((s) => s.wearTrinket)
  const firstFree = slots.indexOf('')
  const [picked, setPicked] = useState<number | null>(null)
  const target = picked ?? Math.max(0, firstFree)
  const found = TRINKETS.filter((def) => levels[def.id] > 0).length

  const choose = (id: string) => {
    const worn = slots.indexOf(id)
    if (worn >= 0) wear(worn, '')
    else wear(target, id)
    setPicked(null)
    play('equip')
  }

  return (
    <div className="space-y-4 text-sm">
      <Opening chests={chests} />

      <section>
        <Title left={t('chests.worn')} right={t('chests.wornHint')} />
        <ul className={`grid ${slots.length > 3 ? 'grid-cols-4 max-sm:grid-cols-2' : 'grid-cols-3'} gap-2`}>
          {slots.map((id, i) => (
            <Slot key={i} def={TRINKETS_BY_ID[id]} level={levels[id] ?? 0} active={target === i} onPick={() => setPicked(i)} onRemove={() => { wear(i, ''); setPicked(i) }} />
          ))}
        </ul>
      </section>

      <section>
        <Title left={t('chests.collection')} right={`${found} / ${TRINKETS.length}`} />
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-2">
          {TRINKETS.map((def) => (
            <Item key={def.id} def={def} level={levels[def.id] ?? 0} worn={slots.includes(def.id)} onPick={() => choose(def.id)} />
          ))}
        </ul>
      </section>

      <section className="text-center text-xs text-ink/70">
        <p>{RARITIES.map(({ id, chance }) => `${t(`rarities.${id}`)} ${Math.round(chance * 100)} %`).join(' · ')}</p>
        <p>{t('chests.pity', { count: Math.max(1, CHESTS.pity - dry) })}</p>
        <p className="mt-1 italic">{t('chests.sources')}</p>
      </section>
    </div>
  )
}

const Title = ({ left, right }: { left: string; right: string }) => (
  <h3 className="mb-2 flex items-baseline justify-between gap-2 ui-heading border-b border-line/40 font-western font-bold text-accent">
    <span>{left}</span>
    <span className="text-right text-xs text-ink/70">{right}</span>
  </h3>
)

function Opening({ chests }: { chests: number }) {
  const open = useGame((s) => s.openChest)
  const [shown, setShown] = useState<{ content: ChestContent; turn: number } | null>(null)
  const next = useCallback(() => {
    const content = open()
    setShown((last) => content && { content, turn: (last?.turn ?? 0) + 1 })
  }, [open])
  const close = useCallback(() => setShown(null), [])

  return (
    <section className="flex flex-col items-center gap-1.5">
      <Sprite id="ui.chest" className={`w-24 ${chests < 1 ? 'opacity-50 grayscale' : ''}`} />
      <button type="button" onClick={next} disabled={chests < 1} className="ui-danger rounded bg-wanted px-4 py-1.5 font-western font-bold text-paper enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
        {chests > 0 ? t('chests.open', { count: chests }) : t('chests.none')}
      </button>
      {shown && <ChestOpening key={shown.turn} content={shown.content} left={chests} onNext={next} onClose={close} />}
    </section>
  )
}

const Tag = ({ def }: { def: TrinketDef }) => <span className={`inline-block rounded px-1.5 text-[10px] font-bold uppercase tracking-wide text-[#fbf0d6] ${RARITY_LOOK[def.rarity].tag}`}>{t(`rarities.${def.rarity}`)}</span>

function Slot({ def, level, active, onPick, onRemove }: { def?: TrinketDef; level: number; active: boolean; onPick: () => void; onRemove: () => void }) {
  return (
    <li className="relative">
      <button type="button" onClick={onPick} aria-pressed={active} className={`ui-card flex h-full min-h-28 w-full flex-col items-center justify-center gap-1 rounded border-2 p-2 text-center ${active ? 'outline-3 outline-offset-2 outline-dashed outline-paper' : ''} ${def ? `bg-surface ${RARITY_LOOK[def.rarity].frame}` : 'border-dashed border-line/50 bg-shade/30'}`}>
        {def ? (
          <>
            <Sprite id={`trinket.${def.id}`} className="w-10" />
            <span className="font-western text-xs font-bold leading-tight">{t(`trinkets.${def.id}.name`)}</span>
            <span className="text-[11px] leading-tight text-good">{trinketText(def, level)}</span>
          </>
        ) : (
          <span className="text-xs italic text-ink/60">{t('chests.empty')}</span>
        )}
      </button>
      {def && <button type="button" onClick={onRemove} title={t('chests.remove')} aria-label={t('chests.remove')} className="absolute right-1 top-0.5 px-1 text-ink/60 hover:text-alert">✕</button>}
    </li>
  )
}

function Item({ def, level, worn, onPick }: { def: TrinketDef; level: number; worn: boolean; onPick: () => void }) {
  const known = level > 0
  return (
    <li>
      <button type="button" onClick={onPick} disabled={!known} className={`ui-card relative flex h-full w-full flex-col items-center gap-1 rounded border-2 p-2 text-center ${known ? `bg-surface hover:brightness-105 ${RARITY_LOOK[def.rarity].frame}` : 'border-dashed border-line/40 bg-shade/30'}`}>
        <Tag def={def} />
        <Sprite id={`trinket.${def.id}`} className={`w-12 ${known ? '' : 'opacity-35 brightness-0'}`} />
        <span className="font-western text-xs font-bold leading-tight">{known ? t(`trinkets.${def.id}.name`) : '???'}</span>
        {known && <span className="text-[11px] font-bold leading-tight text-good">{trinketText(def, level)}</span>}
        {known && <span className="text-[10px] italic leading-tight text-ink/70">« {t(`trinkets.${def.id}.description`)} »</span>}
        {known && (
          <span className="mt-auto flex items-center gap-1 pt-1" aria-label={t('chests.level', { level, max: TRINKET_MAX_LEVEL })}>
            {Array.from({ length: TRINKET_MAX_LEVEL }, (_, i) => <span key={i} className={`size-2 rounded-sm border border-line/60 ${i < level ? 'bg-gold' : 'bg-surface'}`} />)}
          </span>
        )}
        {worn && <span className="absolute right-1 top-1 rounded bg-bar px-1 text-[10px] font-bold text-gold">{t('chests.wornTag')}</span>}
      </button>
    </li>
  )
}
