import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ACHIEVEMENTS } from '../../content/achievements'
import { AchievementsPanel } from '../achievements/AchievementsPanel'
import { BUILDINGS } from '../../content/buildings'
import { totalProduction } from '../../core/formulas/buildings'
import { affordableNodes } from '../../core/formulas/prestige'
import { formatDuration, formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useUi, type PanelId } from '../../store/uiStore'
import { useTutorialTarget } from '../tutorial/Tutorial'
import { syncAvailable } from '../../sync/client'
import { ChestsPanel } from './ChestsPanel'
import { LeaguePanel } from './LeaguePanel'
import { canFaceLegend, currentStation, isLineOpen } from '../../core/engine/line'
import { LinePanel } from './LinePanel'
import { OptionsPanel } from './OptionsPanel'
import { PrestigePanel } from './PrestigePanel'
import { WardrobePanel } from './WardrobePanel'
import { WallPanel } from './WallPanel'

/** Rangés dans le menu déroulant. Sans serveur, pas de classement. */
const MORE = (['line', 'wardrobe', 'achievements', 'wall', 'league', 'stats', 'options'] as const).filter((id) => id !== 'league' || syncAvailable)
const MENU_KEYS: Record<PanelId, string> = { prestige: 'P', achievements: 'S', wall: 'W', league: 'R', chests: 'L', wardrobe: 'V', line: 'N', stats: 'T', options: 'O' }

/** Boutons du bas de la colonne droite (GDD §14.3) : ce qui sert en jouant, puis un menu pour le reste. */
export function MenuBar() {
  const panel = useUi((s) => s.panel)
  const togglePanel = useUi((s) => s.togglePanel)
  const pointed = useTutorialTarget('prestige')
  const canSpend = useGame((s) => s.game.layer1.ingots.gte(1) && affordableNodes(s.game).length > 0)
  const chests = useGame((s) => s.game.permanent.trinkets.chests)
  // Absent tant que le joueur n'a jamais vu de malle.
  const knowsChests = useGame((s) => s.game.permanent.trinkets.chests + s.game.permanent.trinkets.opened > 0)
  const look = (active: boolean) => `ui-chip relative min-w-0 flex-1 rounded border border-line py-1 font-western text-sm ${active ? 'bg-bar text-gold' : 'bg-surface hover:bg-shade/50'}`
  return (
    <nav className="ui-menu flex gap-1 border-t-2 border-line p-1">
      <button type="button" onClick={() => togglePanel('prestige')} title={MENU_KEYS.prestige} className={`${look(panel === 'prestige')} ${canSpend ? 'fx-glow' : ''} ${pointed ? 'fx-target' : ''}`}>
        {t('menu.prestige')}
      </button>
      {knowsChests && (
        <button type="button" onClick={() => togglePanel('chests')} title={MENU_KEYS.chests} className={`${look(panel === 'chests')} ${chests > 0 ? 'fx-glow' : ''}`}>
          {t('menu.chests')}
          {chests > 0 && <span className="absolute -right-1 -top-2 z-10 rounded-full bg-wanted px-1.5 font-sans text-[10px] font-bold leading-4 text-paper">{chests}</span>}
        </button>
      )}
      <MoreMenu className={look(MORE.some((id) => id === panel))} />
    </nav>
  )
}

/** Menu déroulant, vers le haut. Se ferme au choix, au clic à côté ou avec Échap. */
function MoreMenu({ className }: { className: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const panel = useUi((s) => s.panel)
  const togglePanel = useUi((s) => s.togglePanel)
  // La Ligne n'apparaît qu'une fois le chantier ouvert ; elle appelle tant qu'on n'a rien versé, et quand la légende attend.
  const line = useGame((s) => isLineOpen(s.game))
  const calls = useGame(({ game }) => {
    const id = currentStation(game)?.id
    if (!id || !isLineOpen(game)) return false
    const { dollars, ingots } = game.permanent.line[id]
    return dollars.add(ingots).lte(0) || canFaceLegend(game, id)
  })

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      setOpen(false)
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div ref={box} className="relative flex min-w-0 flex-1">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${className} ${calls ? 'fx-glow' : ''}`}>
        {t('menu.more')} <span aria-hidden className="text-[0.7em]">{open ? '▼' : '▲'}</span>
      </button>
      {open && (
        <ul className="paper ui-tip fx-pop-in absolute bottom-full right-0 z-50 mb-2 w-44 space-y-1.5 rounded border-2 border-line p-1.5 shadow-[3px_3px_0_rgba(59,36,22,0.5)]">
          {MORE.filter((id) => id !== 'line' || line).map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => { togglePanel(id); setOpen(false) }}
                className={`ui-chip flex w-full items-baseline justify-between rounded border-2 border-line px-2.5 py-1 text-left font-western font-bold ${id === 'line' && calls ? 'fx-glow' : ''} ${panel === id ? 'bg-bar text-gold' : 'bg-surface hover:bg-shade/50'}`}
              >
                {t(`menu.${id}`)}
                <kbd className="font-sans text-xs opacity-60 max-sm:hidden">{MENU_KEYS[id]}</kbd>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Panneau ouvert, en surimpression sur la rue. */
export function PanelOverlay() {
  const panel = useUi((s) => s.panel)
  const closePanel = useUi((s) => s.closePanel)
  if (!panel) return null
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center bg-wood/40 p-3 backdrop-blur-[1px]" onClick={closePanel}>
      <div
        className="paper ui-frame fx-pop-in flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded border-2 border-line shadow-[4px_4px_0_rgba(59,36,22,0.6)]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="ui-title flex items-center justify-between border-b-2 border-line bg-bar px-3 py-1.5">
          <h2 className="font-western text-lg tracking-wider text-gold">{t(panel === 'wall' || panel === 'league' || panel === 'line' ? `${panel}.title` : `menu.${panel}`)}</h2>
          <button type="button" onClick={closePanel} title={t('panel.close')} className="px-1 text-paper hover:text-gold">
            ✕
          </button>
        </header>
        <div className="overflow-y-auto p-3">
          {panel === 'stats' && <StatsPanel />}
          {panel === 'options' && <OptionsPanel />}
          {panel === 'achievements' && <AchievementsPanel />}
          {panel === 'prestige' && <PrestigePanel />}
          {panel === 'wall' && <WallPanel />}
          {panel === 'league' && <LeaguePanel />}
          {panel === 'chests' && <ChestsPanel />}
          {panel === 'wardrobe' && <WardrobePanel />}
          {panel === 'line' && <LinePanel />}
        </div>
      </div>
    </div>
  )
}

function StatsPanel() {
  const game = useGame((s) => s.game)
  const run = game.run.stats
  const perm = game.permanent.stats
  const buildingCount = BUILDINGS.reduce((sum, def) => sum + (game.run.buildings[def.id] ?? 0), 0)
  return (
    <div className="@container"><div className="grid gap-4 text-sm @md:grid-cols-2">
      <StatBlock title={t('stats.town')}>
        <Stat label={t('stats.earned')} value={`${formatNumber(run.earned)} $`} />
        <Stat label={t('stats.fromClicks')} value={`${formatNumber(run.earnedFromClicks)} $`} sub />
        <Stat label={t('stats.fromProduction')} value={`${formatNumber(run.earnedFromProduction)} $`} sub />
        <Stat label={t('stats.fromEvents')} value={`${formatNumber(run.earnedFromEvents)} $`} sub />
        <Stat label={t('stats.fromCompanion')} value={`${formatNumber(run.earnedFromCompanion)} $`} sub />
        <Stat label={t('stats.offline')} value={`${formatNumber(run.earnedOffline)} $`} sub />
        <Stat label={t('stats.production')} value={`${formatNumber(totalProduction(game))} $/s`} />
        <Stat label={t('stats.buildings')} value={formatNumber(buildingCount)} />
        <Stat label={t('stats.buildingsBought')} value={formatNumber(run.buildingsBought)} />
        <Stat label={t('stats.spent')} value={`${formatNumber(run.spent)} $`} />
        <Stat label={t('stats.kills')} value={formatNumber(run.kills)} />
        <Stat label={t('stats.crits')} value={formatNumber(run.crits)} />
        <Stat label={t('stats.critRate')} value={critRate(run.crits, run.clicks)} sub />
        <Stat label={t('stats.playTime')} value={formatDuration(run.playTimeMs)} />
      </StatBlock>
      <StatBlock title={t('stats.total')}>
        <Stat label={t('stats.earned')} value={`${formatNumber(perm.totalEarned)} $`} />
        <Stat label={t('stats.spent')} value={`${formatNumber(perm.totalSpent)} $`} />
        <Stat label={t('stats.buildingsBought')} value={formatNumber(perm.buildingsBought)} />
        <Stat label={t('stats.kills')} value={formatNumber(perm.kills)} />
        <Stat label={t('stats.crits')} value={formatNumber(perm.crits)} />
        <Stat label={t('stats.critRate')} value={critRate(perm.crits, perm.clicks)} sub />
        <Stat label={t('stats.achievements')} value={`${Object.keys(game.permanent.achievements).length} / ${ACHIEVEMENTS.length}`} />
        <Stat label={t('stats.bestBounty')} value={`${formatNumber(perm.bestBounty)} $`} />
        <Stat label={t('stats.maxBanditLevel')} value={String(perm.maxBanditLevel)} />
        <Stat label={t('stats.eventsCaught')} value={formatNumber(perm.eventsCaught)} />
        <Stat label={t('stats.tumbleweedsCaught')} value={formatNumber(perm.tumbleweedsCaught)} />
        <Stat label={t('stats.trainsRobbed')} value={formatNumber(perm.trainsRobbed)} />
        <Stat label={t('stats.bestHeist')} value={formatNumber(perm.bestHeist)} />
        <Stat label={t('stats.raidsWon')} value={formatNumber(game.permanent.raids.won)} />
        <Stat label={t('stats.bestRaid')} value={formatNumber(game.permanent.raids.bestDamage)} />
        <Stat label={t('stats.medals')} value={formatNumber(game.permanent.raids.medals)} />
        <Stat label={t('stats.contracts')} value={formatNumber(game.permanent.contracts.total)} />
        <Stat label={t('stats.chests')} value={formatNumber(game.permanent.trinkets.opened)} />
        <Stat label={t('stats.duelsWon')} value={formatNumber(perm.duelsWon)} />
        <Stat label={t('stats.duelsLost')} value={formatNumber(perm.duelsLost)} />
        <Stat label={t('stats.bestReaction')} value={perm.bestReactionMs > 0 ? `${perm.bestReactionMs} ms` : '—'} />
        <Stat label={t('stats.rescues')} value={formatNumber(perm.rescues)} />
        <Stat label={t('stats.rescueDefeats')} value={formatNumber(perm.rescueDefeats)} />
        <Stat label={t('stats.townsFounded')} value={formatNumber(game.layer1.townsFounded)} />
        <Stat label={t('stats.ingotsEarned')} value={formatNumber(game.layer1.ingotsEarned)} />
        <Stat label={t('stats.ingotsSpent')} value={formatNumber(game.layer1.ingotsSpent)} />
        <Stat label={t('stats.playTime')} value={formatDuration(perm.playTimeMs)} />
        <Stat label={t('stats.offlineTime')} value={formatDuration(perm.offlineMs)} />
      </StatBlock>
    </div>
    </div>
  )
}

/** Taux réel de critique (les critiques divisés par les tirs). */
function critRate(crits: number, clicks: number): string {
  return clicks === 0 ? '—' : `${((crits / clicks) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
}

function StatBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 ui-heading border-b border-line/40 font-western font-bold text-accent">{title}</h3>
      <dl className="space-y-0.5">{children}</dl>
    </section>
  )
}

function Stat({ label, value, sub = false }: { label: string; value: string; sub?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${sub ? 'pl-3 text-xs text-ink/70' : ''}`}>
      <dt>{label}</dt>
      <dd className="text-right font-bold">{value}</dd>
    </div>
  )
}
