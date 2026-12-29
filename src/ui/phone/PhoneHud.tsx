import { memo } from 'react'
import { BALANCE } from '../../content/balance'
import { BANDIT_FIRST_NAMES, BANDIT_NICKNAMES, banditStars, banditTypeForLevel } from '../../content/bandits'
import { totalProduction } from '../../core/formulas/buildings'
import { shotsPay } from '../../core/formulas/territory'
import { LawSign } from '../panels/GovernorPanel'
import { bountyFor, shotProduction } from '../../core/formulas/combat'
import { streakMultiplier } from '../../core/formulas/modifiers'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'
import { BuffBar } from '../scene/BuffBar'
import { GloryButton } from '../scene/GloryButton'

/** Tout l'essentiel sur un seul bandeau fin : l'argent à gauche, la cible à droite, la série en dessous (GDD §14.3). */
export const PhoneHud = memo(function PhoneHud() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10">
      <div className="paper ui-side border-b-2 border-line pt-[env(safe-area-inset-top)] shadow-[0_3px_0_rgba(59,36,22,0.5)]">
        <div className="flex items-center gap-2 px-2.5 py-1">
          <Money />
          <Target />
        </div>
        <Streak />
      </div>
      <div className="ml-1.5 mt-1.5 w-44"><GloryButton /><BuffBar /><LawSign className="mt-1 rounded bg-wood/80 px-1.5 py-1 text-paper" /></div>
    </div>
  )
})

function Money() {
  const dollars = useGame((s) => s.game.run.dollars)
  const perSecond = totalProduction(useCalmGame())
  return (
    <div className="min-w-0 flex-[3] leading-tight">
      <div className="truncate font-western text-[clamp(1.1rem,5.6vw,1.6rem)] font-bold text-ink" data-testid="dollars">{formatNumber(dollars)} $</div>
      <div className="truncate text-[13px] text-accent">+{formatNumber(perSecond)} $/s</div>
    </div>
  )
}

function Target() {
  const bandit = useGame((s) => s.game.run.bandit)
  useCalmGame()
  const { game } = useGame.getState()
  const stars = banditStars(bandit.level)
  const name = `${BANDIT_FIRST_NAMES[bandit.firstNameIndex] ?? 'Pete'} ${BANDIT_NICKNAMES[bandit.nicknameIndex] ?? ''}`.trim()
  // Prime et part de la production réunies : ce que rapporte vraiment un tir.
  return (
    <div className="min-w-0 flex-[2] border-l border-line/40 pl-2 text-right leading-tight" title={t(`${banditTypeForLevel(bandit.level).i18nKey}.name`)}>
      <div className={`truncate text-[13px] font-bold ${bandit.golden ? 'text-coin' : ''}`}>{bandit.golden ? t('bandit.golden') : name}</div>
      <div className="truncate text-[13px] font-bold text-good">{shotsPay(game) ? `+${formatNumber(bountyFor(game).add(shotProduction(game)), 'short')} $` : '0 $'}</div>
      <div className="text-[11px] font-bold text-alert">{t('bandit.level', { level: bandit.level })}{stars > 0 && ` ${t('bandit.stars', { stars })}`}</div>
    </div>
  )
}

function Streak() {
  const streak = useGame((s) => s.game.run.streak)
  const bonus = useGame((s) => Math.round((streakMultiplier(s.game) - 1) * 100))
  const full = streak >= BALANCE.streakShots
  return (
    <div className="relative h-3.5 bg-black/60" aria-label={t('streak.name')}>
      <div className={`h-full ${full ? 'bg-gold' : 'bg-sienna'}`} style={{ width: `${(streak / BALANCE.streakShots) * 100}%` }} />
      {streak > 0 && <span className={`absolute inset-0 text-center text-[11px] font-bold leading-[14px] ${full ? 'text-[#3b2416]' : 'text-paper'}`}>{t('streak.name')} · {t('streak.bonus', { value: bonus })}</span>}
    </div>
  )
}
