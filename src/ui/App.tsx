import { useCallback, useEffect, useRef } from 'react'
import { startSoundtrack } from '../audio/soundtrack'
import { DebugPanel } from '../debug/DebugPanel'
import { isDebugEnabled, useGame } from '../store/gameStore'
import { startGameLoop } from '../store/loop'
import { startRaids } from '../store/raidStore'
import { startLeague } from '../store/leagueStore'
import { startSync } from '../store/syncStore'
import { Toasts } from './achievements/Toasts'
import { DuelOverlay } from './scene/DuelOverlay'
import { EventsLayer } from './scene/EventsLayer'
import { HeistOverlay } from './scene/HeistOverlay'
import { RaidBanner } from './scene/RaidBanner'
import { RaidOverlay } from './scene/RaidOverlay'
import { Scene } from './scene/Scene'
import { BackupReminder } from './BackupReminder'
import { SyncDialog } from './SyncDialog'
import { TakenOverDialog } from './TakenOverDialog'
import { OfflineDialog } from './OfflineDialog'
import { MenuBar, PanelOverlay } from './panels/Panels'
import { Shop } from './shop/Shop'
import { Tutorial } from './tutorial/Tutorial'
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
  useReducedMotion()
  useTheme()
  useKeyboard(() => shootRef.current(), debug)

  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_minmax(270px,29%)] gap-1 bg-wood p-1 max-sm:grid-cols-1 max-sm:grid-rows-[56fr_44fr]">
      {/* La rue : la ville, le combat et les duels ; les panneaux s'ouvrent par-dessus */}
      <section className="relative min-h-0 overflow-hidden rounded">
        <Scene registerShoot={registerShoot} />
        <Tutorial />
        <BackupReminder />
        <EventsLayer />
        <RaidBanner />
        <PanelOverlay />
        <DuelOverlay />
        <HeistOverlay />
        <RaidOverlay />
      </section>

      {/* Colonne droite : boutique, puis menus */}
      <section className="paper ui-side flex min-h-0 flex-col overflow-hidden rounded">
        <Shop />
        <MenuBar />
      </section>

      <Toasts />
      <OfflineDialog />
      <SyncDialog />
      <TakenOverDialog />
      {debug && <DebugPanel />}
    </div>
  )
}
