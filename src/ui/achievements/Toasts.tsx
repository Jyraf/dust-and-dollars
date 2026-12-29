import { useEffect } from 'react'
import { BUILDINGS_BY_ID } from '../../content/buildings'
import { ACHIEVEMENTS_BY_ID } from '../../content/achievements'
import { ALLIES } from '../../content/allies'
import { CONTRACTS_BY_ID } from '../../content/contracts'
import { formatNumber } from '../../core/numbers/format'
import { Sprite } from '../../assets/sprites'
import { isTied } from '../../core/engine/mythicAllies'
import { allyLevel, specialtyLevel } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useUi, type Toast } from '../../store/uiStore'
import { LogoArt } from './LogoArt'
import { achievementLogo } from './logo'
import { achievementName } from './text'
import { allyName } from '../shop/allyText'
import { specialtyText } from '../shop/specialty'

/** Durée d'affichage d'une notification de succès (GDD §8.1). */
const TOAST_MS = 4000

/** Notifications en bas de l'écran. Un clic ouvre l'onglet concerné (Succès ou Alliés). */
export function Toasts() {
  const toasts = useUi((s) => s.toasts)
  // Pendant un duel ou une attaque, le haut de l'écran est pris : sur téléphone, les notifications passent en bas.
  const busy = useGame((s) => s.eventsPaused)
  return (
    <div className={`pointer-events-none fixed bottom-8 right-[30%] z-40 flex flex-col items-end gap-1.5 max-sm:inset-x-2 max-sm:items-center ${busy ? 'max-sm:bottom-6' : 'max-sm:bottom-auto max-sm:top-24'}`} aria-live="polite">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  )
}

function achievementLabel(toast: Toast): string {
  const def = toast.refId ? ACHIEVEMENTS_BY_ID[toast.refId] : undefined
  return def ? achievementName(def) : t('achievements.more', { count: toast.more ?? 0 })
}

function kidnappingLabel(toast: Toast): string {
  if (!toast.refId) return t(toast.kind === 'ready' ? 'allies.readyMore' : 'allies.kidnappedMore', { count: toast.more ?? 0 })
  if (toast.kind === 'grandDuel') return isTied(useGame.getState().game, toast.refId) ? t('mythicAllies.toastTied') : t('mythicAllies.toastLabel', { name: t(`allies.${toast.refId}.kidnapper`) })
  if (toast.kind === 'ready') return t('allies.readyLabel', { name: t(`allies.${toast.refId}.name`) })
  const again = allyLevel(useGame.getState().game, toast.refId) > 0
  return t(again ? 'allies.kidnappedLabel' : 'allies.kidnappedFirst', { name: t(`allies.${toast.refId}.name`) })
}

function specialtyInfo(id: string) {
  const def = BUILDINGS_BY_ID[id]
  const level = Math.max(1, specialtyLevel(def, useGame.getState().game.run.buildings[id] ?? 0))
  return { level, name: t(`${def.i18nKey}.name`), text: specialtyText(def, level) }
}

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useUi((s) => s.dismissToast)
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(toast.id), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [toast.id, dismiss])

  const ready = toast.kind === 'ready'
  const grand = toast.kind === 'grandDuel'
  const kidnapping = ready || grand || toast.kind === 'kidnapping'
  const town = toast.kind === 'town'
  const poster = toast.kind === 'poster'
  const synced = toast.kind === 'synced'
  const chest = toast.kind === 'chest'
  const skin = toast.kind === 'skin'
  const companion = toast.kind === 'companion'
  const achievement = toast.kind === 'achievement' && toast.refId ? ACHIEVEMENTS_BY_ID[toast.refId] : undefined
  const specialty = toast.kind === 'specialty' && toast.refId ? specialtyInfo(toast.refId) : undefined
  const line = toast.kind === 'line'
  const territory = toast.kind === 'territory', union = toast.kind === 'union'
  const contract = toast.kind === 'contract'
  const siege = toast.kind === 'siege'
  const trip = toast.kind === 'trip'
  const label = trip ? t('expeditions.toast', { name: allyName(ALLIES.find((a) => a.id === toast.refId) ?? ALLIES[0]) }) : territory ? toast.refId : union ? t('governor.called') : siege ? toast.refId : line ? t('line.toast') : contract ? t(`contracts.list.${toast.refId}`, { count: CONTRACTS_BY_ID[toast.refId ?? '']?.goal ?? 0, goal: formatNumber(CONTRACTS_BY_ID[toast.refId ?? '']?.goal ?? 0) }) : skin ? t(`skins.${toast.refId}.name`) : chest ? t('chests.toast') : specialty ? specialty.text : companion ? (toast.refId ? t(`companions.${toast.refId}.name`) : t('companions.joinedMore', { count: toast.more ?? 0 })) : synced ? t('sync.taken') : poster ? t(`bosses.${toast.refId}.name`) : town ? toast.refId : kidnapping ? kidnappingLabel(toast) : achievementLabel(toast)
  return (
    <button
      type="button"
      onClick={() => {
        dismiss(toast.id)
        const ui = useUi.getState()
        if (town || synced || territory) return
        if (union) {
          if (ui.panel !== 'governor') ui.togglePanel('governor')
          return
        }
        if (trip) {
          if (ui.panel !== 'expeditions') ui.togglePanel('expeditions')
        } else if (siege) {
          if (ui.panel !== 'league') ui.togglePanel('league')
        } else if (line || contract) {
          if (ui.panel !== 'line') ui.togglePanel('line')
        } else if (skin) {
          if (ui.panel !== 'wardrobe') ui.togglePanel('wardrobe')
        } else if (chest) {
          if (ui.panel !== 'chests') ui.togglePanel('chests')
        } else if (poster) {
          if (ui.panel !== 'wall') ui.togglePanel('wall')
        } else if (specialty) ui.openTab('buildings')
        else if (companion) ui.openTab('companions')
        else if (kidnapping) ui.openTab('allies')
        else if (ui.panel !== 'achievements') ui.togglePanel('achievements')
      }}
      className={`fx-pop-in pointer-events-auto flex items-center gap-2 rounded border-2 px-3 py-1.5 text-paper shadow-[3px_3px_0_rgba(59,36,22,0.6)] hover:brightness-110 ${
        kidnapping ? 'border-paper bg-wanted' : 'border-gold bg-bar'
      }`}
    >
      {kidnapping && toast.refId ? (
        <Sprite id={`ally.${toast.refId}.tied`} className="w-8" />
      ) : companion && toast.refId ? (
        <Sprite id={`companion.${toast.refId}`} className={toast.refId === 'giraffe' ? 'w-5' : 'w-9'} />
      ) : chest ? (
        <Sprite id="ui.chest" className="w-9" />
      ) : trip ? (
        <Sprite id="ui.compass" className="w-7" />
      ) : siege ? (
        <Sprite id="raid.medal" className="w-6" />
      ) : achievement ? (
        <LogoArt logo={achievementLogo(achievement)} />
      ) : (
        <span className="text-xl text-gold">{kidnapping ? '!' : '★'}</span>
      )}
      <span className="text-left leading-tight">
        <span className="block text-[10px] uppercase tracking-wider text-sun">
          {trip ? t('menu.expeditions') : territory ? t('governor.arrived') : union ? t('menu.governor') : siege ? t('raid.toastTitle') : line ? t('line.title') : contract ? t('contracts.toast') : skin ? t('skins.toast') : chest ? t('chests.toastTitle') : specialty ? `${specialty.name} · ${t('shop.specialtyUp', { level: specialty.level })}` : t(companion ? 'companions.joined' : synced ? 'sync.takenTitle' : poster ? 'wall.newPoster' : town ? 'prestige.arrived' : grand ? 'mythicAllies.toast' : ready ? 'allies.ready' : kidnapping ? 'allies.kidnapped' : 'achievements.unlocked')}
        </span>
        <span className="font-western">{label}</span>
      </span>
    </button>
  )
}
