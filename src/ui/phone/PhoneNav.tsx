import type { ReactNode } from 'react'
import { Sprite } from '../../assets/sprites'
import { ALLIES } from '../../content/allies'
import { rescueReady } from '../../core/engine/allies'
import { ridesReady } from '../../core/engine/companions'
import { mythicCalls } from '../../core/engine/mythicAllies'
import { tutorialStep } from '../../core/engine/tutorial'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useUi, type PanelId, type ShopTab } from '../../store/uiStore'
import { MORE, PANEL_ICONS, useCanSpend, useChests, useExpeditionsCall, useExpeditionsOpen, useGovernorCalls, useGovernorOpen, useKnowsChests, useLineCalls, useLineOpen } from '../panels/menu'

const TABS: readonly { id: ShopTab; icon: string }[] = [
  { id: 'buildings', icon: 'badge.houses' },
  { id: 'equipment', icon: 'icon.revolver.1' },
  { id: 'allies', icon: `ally.${ALLIES[0].id}` },
  { id: 'companions', icon: 'companion.raccoon' },
]

const Badge = ({ count }: { count: number }) => <span className="absolute right-1 top-0.5 z-10 rounded-full bg-wanted px-1.5 font-sans text-[11px] font-bold leading-4 text-paper">{count}</span>
/** Le dessin tient dans une case fixe : les libellés restent alignés, quelle que soit sa forme. */
const Icon = ({ id, className }: { id: string; className: string }) => <span className={`flex items-center justify-center ${className}`}><Sprite id={id} className="max-h-full w-full object-contain" /></span>

/** Barre du bas du téléphone : la boutique et le menu s'ouvrent en tiroir au-dessus d'elle (GDD §14.3). */
export function PhoneNav() {
  const { drawer, tab, panel, openTab, toggleMenu, closeDrawer } = useUi()
  const target = useGame((s) => tutorialStep(s.game)?.target)
  const rescues = useGame((s) => ALLIES.filter((a) => rescueReady(s.game, a.id)).length + Number(mythicCalls(s.game)))
  const rides = useGame((s) => ridesReady(s.game))
  const chests = useChests()
  const spend = useCanSpend()
  const lineCalls = useLineCalls(), unionCalls = useGovernorCalls(), calls = useExpeditionsCall() || unionCalls || lineCalls
  const pointed = { buildings: target === 'building', equipment: target === 'equipment', allies: target === 'allies', companions: false }
  const look = (active: boolean) => `ui-tab relative flex min-w-0 flex-1 flex-col items-center gap-0.5 px-0.5 pb-1 pt-1.5 font-western text-[11px] leading-none ${active ? 'bg-bar text-gold' : 'bg-shade/60 text-ink/80'}`
  return (
    <nav className="paper ui-side ui-menu relative z-[60] flex shrink-0 border-t-2 border-line pb-[env(safe-area-inset-bottom)]">
      {TABS.map(({ id, icon }) => {
        const active = drawer === 'shop' && tab === id && !panel
        return (
          <button key={id} type="button" aria-expanded={active} onClick={() => (active ? closeDrawer() : openTab(id))} className={`${look(active)} ${pointed[id] && !active ? 'fx-target' : ''}`}>
            <Icon id={icon} className="h-8 w-10" />
            <span className="max-w-full truncate">{t(`shop.short.${id}`)}</span>
            {id === 'allies' && rescues > 0 && <Badge count={rescues} />}
            {id === 'companions' && rides > 0 && <Badge count={rides} />}
          </button>
        )
      })}
      <button type="button" aria-expanded={drawer === 'menu'} onClick={toggleMenu} className={`${look(drawer === 'menu' || !!panel)} ${target === 'prestige' && drawer !== 'menu' ? 'fx-target' : chests > 0 || spend || calls ? 'fx-glow' : ''}`}>
        <Icon id="badge.sign" className="h-8 w-10" />
        <span>{t('menu.more')}</span>
        {chests > 0 && <Badge count={chests} />}
      </button>
    </nav>
  )
}

/** Le menu du téléphone : tous les panneaux, en grosses cases. */
export function PhoneMenu() {
  const town = useGame((s) => s.game.layer1.townName)
  const muted = useGame((s) => s.game.permanent.settings.muted)
  const pointed = useGame((s) => tutorialStep(s.game)?.target === 'prestige')
  const update = useGame((s) => s.updateSettings)
  const { togglePanel, closeDrawer } = useUi()
  const chests = useChests(), knowsChests = useKnowsChests(), spend = useCanSpend(), line = useLineOpen(), calls = useLineCalls(), governor = useGovernorOpen(), unionCalls = useGovernorCalls(), trails = useExpeditionsOpen(), tripCalls = useExpeditionsCall()
  const panels = (['prestige', 'chests', ...MORE] as PanelId[]).filter((id) => (id !== 'line' || line) && (id !== 'governor' || governor) && (id !== 'expeditions' || trails) && (id !== 'chests' || knowsChests))
  const tile = (key: string, icon: string, label: string, onClick: () => void, extra: ReactNode, glow: string) => (
    <button key={key} type="button" onClick={onClick} className={`ui-chip relative flex flex-col items-center gap-1 rounded border-2 border-line bg-surface px-1 py-2 font-western text-sm font-bold ${glow}`}>
      <Icon id={icon} className="h-9 w-12" />
      <span className="max-w-full truncate">{label}</span>
      {extra}
    </button>
  )
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-2">
      <h2 className="mb-2 text-center font-western text-lg font-bold tracking-wider text-accent">{town}</h2>
      <div className="grid grid-cols-3 gap-2">
        {panels.map((id) => tile(id, PANEL_ICONS[id], t(`menu.${id}`), () => { togglePanel(id); closeDrawer() }, id === 'chests' && chests > 0 && <Badge count={chests} />, id === 'prestige' && pointed ? 'fx-target' : (id === 'prestige' && spend) || (id === 'chests' && chests > 0) || (id === 'line' && calls) || (id === 'governor' && unionCalls) || (id === 'expeditions' && tripCalls) ? 'fx-glow' : ''))}
        {tile('sound', muted ? 'ui.muted' : 'ui.sound', t(muted ? 'menu.soundOff' : 'menu.soundOn'), () => update({ muted: !muted }), null, '')}
      </div>
    </div>
  )
}
