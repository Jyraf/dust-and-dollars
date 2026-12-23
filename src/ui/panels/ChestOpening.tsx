import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { play } from '../../audio/sound'
import { Sprite } from '../../assets/sprites'
import { RARITIES, TRINKET_MAX_LEVEL, TRINKETS_BY_ID, type Rarity } from '../../content/trinkets'
import type { ChestContent } from '../../core/engine/trinkets'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { reducedMotion } from '../effects/motion'
import { ChestStage } from './chestStage'
import { RARITY_LOOK, trinketText } from './trinketText'

const FALL_MS = 420
/** Une secousse par cran de rareté : plus ça dure, mieux c'est. */
const SHAKE_MS = 560
/** La malle se tasse, silence, puis tout sort. */
const HOLD_MS = 300
const COINS: Record<Rarity, number> = { common: 14, rare: 26, epic: 44, legendary: 80 }
const SHAKES = ['chestShake1', 'chestShake2', 'chestShake3', 'chestShake4'] as const

/** -1 : elle tombe ; 0 : posée ; 1 à 4 : secousses. */
type Phase = number | 'hold' | 'open'

/** Ouverture d'une malle en plein écran (GDD §5.9). Le contenu est déjà acquis : on peut tout passer ou fermer. */
export function ChestOpening({ content, left, onNext, onClose }: { content: ChestContent; left: number; onNext: () => void; onClose: () => void }) {
  const def = 'id' in content ? TRINKETS_BY_ID[content.id]! : null
  const rarity: Rarity = def?.rarity ?? 'common'
  const [phase, setPhase] = useState<Phase>(() => (reducedMotion() ? 'open' : -1))
  const open = phase === 'open'
  const back = useRef<HTMLCanvasElement>(null)
  const front = useRef<HTMLCanvasElement>(null)
  const chest = useRef<HTMLDivElement>(null)
  const stage = useRef<ChestStage | null>(null)

  useEffect(() => {
    const s = (stage.current = new ChestStage(back.current!, front.current!))
    const fit = () => {
      const r = chest.current!.getBoundingClientRect()
      s.resize(window.innerWidth, window.innerHeight, r.left + r.width / 2, r.top + r.height * 0.5, r.bottom)
      if (reducedMotion()) s.still(rarity)
    }
    fit()
    window.addEventListener('resize', fit)
    let raf = 0, last = performance.now()
    const loop = (now: number) => {
      s.frame(Math.min(0.05, (now - last) / 1000))
      last = now
      raf = requestAnimationFrame(loop)
    }
    if (!reducedMotion()) raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', fit)
    }
  }, [rarity])

  // Chaque phase se met en scène, puis appelle la suivante.
  useEffect(() => {
    const s = stage.current!
    const steps = RARITIES.findIndex((r) => r.id === rarity) + 1
    let wait = 0
    let next: Phase = 'open'
    if (phase === 'open') {
      play('chestBurst')
      play(rarity === 'legendary' ? 'chestLegendary' : rarity === 'epic' ? 'chestEpic' : 'chestFound')
      if (!reducedMotion()) s.burst(rarity, def ? COINS[rarity] : 60)
      return
    }
    if (phase === 'hold') wait = HOLD_MS
    else if (phase < 0) [wait, next] = [FALL_MS, 0]
    else if (phase === 0) {
      s.land()
      play('chestLand')
      ;[wait, next] = [260, 1]
    } else {
      s.charge(RARITIES[phase - 1]!.id, phase)
      play(SHAKES[phase - 1]!)
      ;[wait, next] = [SHAKE_MS, phase < steps ? phase + 1 : 'hold']
    }
    const timer = window.setTimeout(() => setPhase(next), wait)
    return () => window.clearTimeout(timer)
  }, [phase, rarity, def])

  const forward = useCallback(() => {
    if (!open) setPhase('open')
    else if (left > 0) onNext()
    else onClose()
  }, [open, left, onNext, onClose])

  // Tant que la malle est à l'écran, le clavier est pour elle.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.repeat) return
      if (e.key === 'Escape') onClose()
      else if (e.key === 'Enter' || e.code === 'Space') forward()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [forward, onClose])

  const move = phase === 'hold' ? 'fx-chest-hold' : open ? 'fx-chest-open' : phase < 0 ? 'fx-chest-fall' : phase === 0 ? 'fx-chest-land' : `fx-chest-shake-${phase}`
  const shown = typeof phase === 'number' ? RARITIES[Math.max(0, phase - 1)]!.id : rarity
  const big = open && (rarity === 'epic' || rarity === 'legendary')

  return createPortal(
    <div
      role="dialog"
      aria-modal
      aria-label={t('menu.chests')}
      className={`fixed inset-0 z-[55] flex touch-none select-none flex-col items-center justify-center overflow-hidden bg-[#140b10]/[0.97] text-center ${open ? '' : 'cursor-pointer'}`}
      onClick={(e) => { e.stopPropagation(); if (!open) forward() }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <canvas ref={back} aria-hidden className="absolute left-0 top-0 max-w-none [image-rendering:pixelated]" />
      <div className={`relative flex flex-col items-center ${big ? 'fx-chest-quake' : ''}`}>
        <div className="flex h-44 items-end justify-center">
          {open && (
            <div className="fx-chest-rise relative z-10 mb-2">
              {def ? <Sprite id={`trinket.${def.id}`} className="fx-chest-item w-32" /> : <p className="font-western text-4xl font-bold text-gold [text-shadow:3px_3px_0_#2a1614]">+{formatNumber(('dollars' in content ? content.dollars : 0))} $</p>}
            </div>
          )}
        </div>
        <div ref={chest} className="relative w-44">
          <div key={String(phase)} className={`relative ${move}`}>
            <Sprite id={open ? 'ui.chestOpen' : 'ui.chest'} className="w-full" />
            {/* La lumière passe par la fente */}
            {!open && phase !== -1 && phase !== 0 && <span aria-hidden className="absolute left-[9%] right-[9%] top-[52%] h-[5%]" style={{ background: GLOW[shown], boxShadow: `0 0 14px 4px ${GLOW[shown]}` }} />}
          </div>
        </div>
        <div className="mt-4 min-h-52 w-80 max-w-[calc(100vw-1.5rem)]" aria-live="polite">
          {open && (
            <div className="fx-chest-card relative z-30">
              <div className={`paper ui-tip rounded border-4 px-4 py-3 shadow-[4px_4px_0_rgba(20,11,16,0.7)] ${RARITY_LOOK[rarity].frame}`}>
                {def && 'id' in content ? (
                  <>
                    <p className={`mx-auto -mt-6 mb-1 w-fit rounded px-3 py-0.5 font-western font-bold uppercase tracking-widest text-[#fbf0d6] ${RARITY_LOOK[rarity].tag}`}>{t(`rarities.${rarity}`)}</p>
                    <p className="font-western text-xl font-bold leading-tight">{t(`trinkets.${def.id}.name`)}</p>
                    <p className="text-xs italic text-ink/75">« {t(`trinkets.${def.id}.description`)} »</p>
                    <p className="mt-1 text-sm font-bold text-good">{trinketText(def, content.level)}</p>
                    <p className="mt-1.5 flex items-center justify-center gap-1.5 text-xs font-bold text-accent">
                      {Array.from({ length: TRINKET_MAX_LEVEL }, (_, i) => <span key={i} aria-hidden className={`size-3 rounded-sm border border-line ${i < content.level ? 'bg-gold' : 'bg-shade'} ${i === content.level - 1 ? 'fx-chest-pip' : ''}`} />)}
                      <span className="ml-1">{content.level === 1 ? t('chests.new') : t('chests.level', { level: content.level, max: TRINKET_MAX_LEVEL })}</span>
                    </p>
                  </>
                ) : (
                  <p className="font-western text-lg font-bold">{t('chests.complete')}</p>
                )}
              </div>
              <div className="mt-3 flex justify-center gap-2">
                {left > 0 && <button type="button" onClick={onNext} className="ui-danger rounded bg-wanted px-4 py-1.5 font-western font-bold text-paper hover:brightness-110">{t('chests.next', { count: left })}</button>}
                <button type="button" onClick={onClose} className="ui-chip rounded border border-line bg-surface px-4 py-1.5 font-western font-bold text-ink hover:brightness-110">{t('chests.done')}</button>
              </div>
            </div>
          )}
        </div>
      </div>
      {!open && <p className="absolute inset-x-0 bottom-6 z-30 text-sm text-paper [text-shadow:2px_2px_0_#140b10]">{t('chests.skip')}</p>}
      <canvas ref={front} aria-hidden className="pointer-events-none absolute left-0 top-0 z-20 max-w-none [image-rendering:pixelated]" />
    </div>,
    document.body,
  )
}

const GLOW: Record<Rarity, string> = { common: '#f1dcae', rare: '#8ad0ff', epic: '#dea0ff', legendary: '#ffe26e' }
