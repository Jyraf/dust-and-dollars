import { useEffect, useRef } from 'react'
import { governorOpen } from '../core/engine/governor'
import { isLineOpen } from '../core/engine/line'
import type { BuyMode } from '../core/state/types'
import { startGlory } from './scene/GloryButton'
import { useDuel } from '../store/duelStore'
import { useHeist } from '../store/heistStore'
import { useEscape } from '../store/escapeStore'
import { useRodeo } from '../store/rodeoStore'
import { useRaid } from '../store/raidStore'
import { t } from '../i18n'
import { isDebugEnabled, useGame } from '../store/gameStore'
import { useUi, type PanelId, type ShopTab } from '../store/uiStore'

const BUY_KEYS: Record<string, BuyMode> = { '1': 1, '2': 10, '3': 100, '4': 'max' }
const TAB_KEYS: Record<string, ShopTab> = { b: 'buildings', e: 'equipment', a: 'allies', c: 'companions' }
const PANEL_KEYS: Record<string, PanelId> = { p: 'prestige', s: 'achievements', w: 'wall', r: 'league', l: 'chests', v: 'wardrobe', n: 'line', x: 'expeditions', u: 'governor', t: 'stats', o: 'options' }
const SECRET = 'yeehaw'
/** Tir automatique en mode debug quand Espace est maintenu (20 tirs/s). */
const AUTOFIRE_MS = 50

/** Liste affichée dans les Options (GDD §15.6). */
export const SHORTCUTS: readonly { keys: string; i18nKey: string }[] = [
  { keys: '1 · 2 · 3 · 4', i18nKey: 'shortcuts.buyMode' },
  { keys: 'B · E · A · C', i18nKey: 'shortcuts.tabs' },
  { keys: 'P · S · W · R · L · V · N · X · U · T · O', i18nKey: 'shortcuts.panels' },
  { keys: 'Espace', i18nKey: 'shortcuts.shoot' },
  { keys: 'G', i18nKey: 'shortcuts.glory' },
  { keys: 'M', i18nKey: 'shortcuts.mute' },
  { keys: 'Échap', i18nKey: 'shortcuts.close' },
]

/**
 * Raccourcis clavier (GDD §15.6). Ignorés quand un champ de saisie a le focus ;
 * maintenir une touche n'en répète pas l'action, sauf Espace en mode debug (tir continu).
 */
export function useKeyboard(shoot: () => void, debug: boolean) {
  const shootRef = useRef(shoot)
  shootRef.current = shoot
  const debugRef = useRef(debug)
  debugRef.current = debug

  useEffect(() => {
    let autofire: number | undefined
    let typed = ''

    const stopAutofire = () => {
      if (autofire !== undefined) window.clearInterval(autofire)
      autofire = undefined
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return

      if (useGame.getState().takenOver) return

      // Fenêtre de retour : Entrée est gérée par son bouton, les autres raccourcis attendent.
      if (useGame.getState().offlineReport) {
        if (e.code === 'Space' || e.key === 'Escape') {
          e.preventDefault()
          if (!e.repeat) useGame.getState().dismissOfflineReport()
        }
        return
      }

      // Pendant un mini-jeu, les touches sont pour lui (ui/escape) ; restent le son et la sortie.
      const { escape, leave } = useEscape.getState()
      if (escape && e.key.toLowerCase() !== 'm') {
        if (e.repeat) return
        if (e.key === 'Escape' || (escape.phase === 'free' && e.key === 'Enter')) {
          e.preventDefault()
          leave()
        }
        return
      }

      const { rodeo, leave: dismount } = useRodeo.getState()
      if (rodeo && e.key.toLowerCase() !== 'm') {
        if (e.repeat) return
        if ((e.key === 'Escape' && rodeo.phase !== 'held') || (rodeo.phase === 'tamed' && e.key === 'Enter')) {
          e.preventDefault()
          dismount()
        }
        return
      }

      if (e.code === 'Space') {
        e.preventDefault()
        if (e.repeat) return
        // En duel, Espace dégaine et ne tire pas sur le bandit.
        if (useDuel.getState().duel) {
          useDuel.getState().draw(e.timeStamp)
          return
        }
        // Un appui, un sac : maintenir la touche ne sert à rien, même en debug.
        if (useHeist.getState().heist) {
          useHeist.getState().grab()
          return
        }
        if (useRaid.getState().fighting) {
          useRaid.getState().shoot(false)
          return
        }
        shootRef.current()
        if (debugRef.current && autofire === undefined) {
          autofire = window.setInterval(() => shootRef.current(), AUTOFIRE_MS)
        }
        return
      }

      // Le code secret passe avant les raccourcis à lettre (« yeehaw » contient E et A).
      if (e.key.length === 1) {
        typed = (typed + e.key.toLowerCase()).slice(-SECRET.length)
        if (typed === SECRET) {
          typed = ''
          const { game, unlockDebug } = useGame.getState()
          if (!isDebugEnabled(game) && window.confirm(t('debug.unlockConfirm'))) unlockDebug()
          return
        }
      }
      if (e.repeat) return

      if (e.key.toLowerCase() === 'm') {
        const { game, updateSettings } = useGame.getState()
        updateSettings({ muted: !game.permanent.settings.muted })
        return
      }

      if (useDuel.getState().duel) {
        if (e.key === 'Escape') useDuel.getState().close()
        return
      }
      if (useHeist.getState().heist) {
        if (e.key === 'Escape' || e.key === 'Enter') useHeist.getState().close()
        return
      }
      if (useRaid.getState().fighting) {
        if (e.key === 'Escape' || (e.key === 'Enter' && useRaid.getState().won)) useRaid.getState().leave()
        return
      }
      if (e.key.toLowerCase() === 'g') {
        startGlory()
        return
      }
      if (e.key === 'Escape') {
        const ui = useUi.getState()
        if (ui.foreman) ui.closeForeman()
        else ui.closePanel()
        return
      }
      const mode = BUY_KEYS[e.key]
      if (mode !== undefined) {
        useGame.getState().setBuyMode(mode)
        return
      }
      const key = e.key.toLowerCase()
      const tab = TAB_KEYS[key]
      if (tab) {
        useUi.getState().openTab(tab)
        return
      }
      const panel = PANEL_KEYS[key]
      if (panel === 'line' && !isLineOpen(useGame.getState().game)) return
      if (panel === 'governor' && !governorOpen(useGame.getState().game)) return
      if (panel) useUi.getState().togglePanel(panel)
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') stopAutofire()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', stopAutofire)
    return () => {
      stopAutofire()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', stopAutofire)
    }
  }, [])
}
