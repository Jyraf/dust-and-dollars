import { useCallback, useEffect, useRef } from 'react'
import { startSoundtrack } from '../audio/soundtrack'
import { DebugPanel } from '../debug/DebugPanel'
import { isDebugEnabled, useGame } from '../store/gameStore'
import { startGameLoop } from '../store/loop'
import { t } from '../i18n'
import { useDuel } from '../store/duelStore'
import { useEscape } from '../store/escapeStore'
import { useRodeo } from '../store/rodeoStore'
import { useHeist } from '../store/heistStore'
import { startRaids, useRaid } from '../store/raidStore'
import { useUi } from '../store/uiStore'
import { startLeague } from '../store/leagueStore'
import { startSync } from '../store/syncStore'
import { Toasts } from './achievements/Toasts'
import { EscapeOverlay } from './escape/EscapeOverlay'
import { RodeoOverlay } from './escape/RodeoOverlay'
import { DuelOverlay } from './scene/DuelOverlay'
import { EventsLayer } from './scene/EventsLayer'
import { HeistOverlay } from './scene/HeistOverlay'
import { RaidBanner } from './scene/RaidBanner'
import { RaidOverlay } from './scene/RaidOverlay'
import { Scene } from './scene/Scene'
import { BackupReminder } from './BackupReminder'
import { ForemanDialog } from './panels/ForemanDialog'
import { SyncDialog } from './SyncDialog'
import { TakenOverDialog } from './TakenOverDialog'
import { OfflineDialog } from './OfflineDialog'
import { MenuBar, PanelOverlay } from './panels/Panels'
import { PhoneMenu, PhoneNav } from './phone/PhoneNav'
import { Shop } from './shop/Shop'
import { Tutorial } from './tutorial/Tutorial'
import { usePhone } from './usePhone'
import { useReducedMotion } from './useReducedMotion'
import { useTheme } from './useTheme'
import { useKeyboard } from './useKeyboard'

export function App() {
  const debug = useGame((s) => isDebugEnabled(s.game))
  const shootRef = useRef<() => void>(() => useGame.getState().shoot())
  const registerShoot = useCallback((fn: () => void) => {
    shootRef.current = fn
  }, [])

  useEffect(() => startGameLoop(), [])
  useEffect(() => startSoundtrack(), [])
  useEffect(() => startSync(), [])
  useEffect(() => startLeague(), [])
  useEffect(() => startRaids(), [])
  const phone = usePhone()
  const drawer = useUi((s) => s.drawer)
  const panel = useUi((s) => s.panel)
  const closeDrawer = useUi((s) => s.closeDrawer)
  // Un combat prend tout l'écran du téléphone ; le tiroir revient après.
  const dueling = useDuel((s) => s.duel !== null), robbing = useHeist((s) => s.heist !== null), sieging = useRaid((s) => s.fighting)
  const escaping = useEscape((s) => s.escape !== null)
  const riding = useRodeo((s) => s.rodeo !== null)
  const fighting = escaping || riding || dueling || robbing || sieging
  useReducedMotion()
  useTheme()
  useKeyboard(() => shootRef.current(), debug)

  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_minmax(270px,29%)] gap-1 bg-wood p-1 max-sm:flex max-sm:flex-col max-sm:gap-0 max-sm:p-0">
      {/* La rue : la ville, le combat et les duels ; les panneaux s'ouvrent par-dessus */}
      <section className="relative min-h-0 overflow-hidden rounded max-sm:flex-1 max-sm:rounded-none">
        <Scene registerShoot={registerShoot} />
        <Tutorial />
        <BackupReminder />
        <EventsLayer />
        <RaidBanner />
        <PanelOverlay />
        <DuelOverlay />
        <EscapeOverlay />
        <RodeoOverlay />
        <HeistOverlay />
        <RaidOverlay />
      </section>

      {/* Colonne droite : boutique, puis menus. Sur téléphone, un tiroir et une barre de boutons. */}
      {phone ? (
        !fighting && (
          <>
            {drawer && !panel && (
              <section className="paper ui-side fx-drawer relative flex h-[52%] shrink-0 flex-col overflow-hidden border-t-2 border-line">
                <button type="button" aria-label={t('panel.close')} onClick={closeDrawer} className="flex h-5 shrink-0 items-center justify-center"><span className="h-1 w-14 rounded-full bg-ink/50" /></button>
                {drawer === 'shop' ? <Shop /> : <PhoneMenu />}
              </section>
            )}
            <PhoneNav />
          </>
        )
      ) : (
        <section className="paper ui-side flex min-h-0 flex-col overflow-hidden rounded">
          <Shop />
          <MenuBar />
        </section>
      )}

      <Toasts />
      <ForemanDialog />
      <OfflineDialog />
      <SyncDialog />
      <TakenOverDialog />
      {debug && <DebugPanel />}
    </div>
  )
}
