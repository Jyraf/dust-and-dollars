import type { ReactNode } from 'react'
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
import { LeaguePanel } from './LeaguePanel'
import { OptionsPanel } from './OptionsPanel'
import { PrestigePanel } from './PrestigePanel'
import { WallPanel } from './WallPanel'

/** Sans serveur, pas de classement. */
const MENU = (['prestige', 'achievements', 'wall', 'league', 'stats', 'options'] as const).filter((id) => id !== 'league' || syncAvailable)
const MENU_KEYS: Record<PanelId, string> = { prestige: 'P', achievements: 'S', wall: 'W', league: 'R', stats: 'T', options: 'O' }

/** Boutons du bas de la colonne droite (GDD §14.3). */
export function MenuBar() {
  const panel = useUi((s) => s.panel)
  const togglePanel = useUi((s) => s.togglePanel)
  const pointed = useTutorialTarget('prestige')
  const canSpend = useGame((s) => s.game.layer1.ingots.gte(1) && affordableNodes(s.game).length > 0)
  return (
    <nav className="grid auto-cols-fr grid-flow-col gap-1 border-t-2 border-wood p-1 max-sm:gap-0.5">
      {MENU.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => togglePanel(id)}
          title={MENU_KEYS[id]}
          className={`rounded border border-wood py-1 font-western text-[clamp(9px,0.95vw,14px)] max-sm:text-[11px] ${panel === id ? 'bg-wood text-gold' : 'bg-paper hover:bg-sepia/50'} ${id === 'prestige' && canSpend ? 'fx-glow' : ''} ${id === 'prestige' && pointed ? 'fx-target' : ''}`}
        >
          {t(`menu.${id}`)}
        </button>
      ))}
    </nav>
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
        className="paper fx-pop-in flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded border-2 border-wood shadow-[4px_4px_0_rgba(59,36,22,0.6)]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b-2 border-wood bg-wood px-3 py-1.5">
          <h2 className="font-western text-lg tracking-wider text-gold">{t(panel === 'wall' || panel === 'league' ? `${panel}.title` : `menu.${panel}`)}</h2>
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
        <Stat label={t('stats.offline')} value={`${formatNumber(run.earnedOffline)} $`} sub />
        <Stat label={t('stats.production')} value={`${formatNumber(totalProduction(game))} $/s`} />
        <Stat label={t('stats.buildings')} value={formatNumber(buildingCount)} />
        <Stat label={t('stats.buildingsBought')} value={formatNumber(run.buildingsBought)} />
        <Stat label={t('stats.spent')} value={`${formatNumber(run.spent)} $`} />
        <Stat label={t('stats.clicks')} value={formatNumber(run.clicks)} />
        <Stat label={t('stats.kills')} value={formatNumber(run.kills)} />
        <Stat label={t('stats.crits')} value={formatNumber(run.crits)} />
        <Stat label={t('stats.critRate')} value={critRate(run.crits, run.clicks)} sub />
        <Stat label={t('stats.playTime')} value={formatDuration(run.playTimeMs)} />
      </StatBlock>
      <StatBlock title={t('stats.total')}>
        <Stat label={t('stats.earned')} value={`${formatNumber(perm.totalEarned)} $`} />
        <Stat label={t('stats.spent')} value={`${formatNumber(perm.totalSpent)} $`} />
        <Stat label={t('stats.buildingsBought')} value={formatNumber(perm.buildingsBought)} />
        <Stat label={t('stats.clicks')} value={formatNumber(perm.clicks)} />
        <Stat label={t('stats.kills')} value={formatNumber(perm.kills)} />
        <Stat label={t('stats.crits')} value={formatNumber(perm.crits)} />
        <Stat label={t('stats.critRate')} value={critRate(perm.crits, perm.clicks)} sub />
        <Stat label={t('stats.achievements')} value={`${Object.keys(game.permanent.achievements).length} / ${ACHIEVEMENTS.length}`} />
        <Stat label={t('stats.bestBounty')} value={`${formatNumber(perm.bestBounty)} $`} />
        <Stat label={t('stats.maxBanditLevel')} value={String(perm.maxBanditLevel)} />
        <Stat label={t('stats.eventsCaught')} value={formatNumber(perm.eventsCaught)} />
        <Stat label={t('stats.tumbleweedsCaught')} value={formatNumber(perm.tumbleweedsCaught)} />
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
      <h3 className="mb-1 border-b border-wood/40 font-western font-bold text-burnt">{title}</h3>
      <dl className="space-y-0.5">{children}</dl>
    </section>
  )
}

function Stat({ label, value, sub = false }: { label: string; value: string; sub?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${sub ? 'pl-3 text-xs text-wood/70' : ''}`}>
      <dt>{label}</dt>
      <dd className="text-right font-bold">{value}</dd>
    </div>
  )
}
