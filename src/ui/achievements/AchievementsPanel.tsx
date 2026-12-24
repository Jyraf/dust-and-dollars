import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENTS, type AchievementDef } from '../../content/achievements'
import { BALANCE } from '../../content/balance'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { WithTooltip } from '../common/WithTooltip'
import { LogoArt } from './LogoArt'
import { achievementLogo } from './logo'
import { achievementDescription, achievementName } from './text'

/** Onglet Succès (GDD §8) : bonus total, puis une grille de badges par catégorie. */
export function AchievementsPanel() {
  const owned = useGame((s) => s.game.permanent.achievements)
  const done = Object.keys(owned).length
  const percent = Math.round(done * BALANCE.achievementProdBonus * 100)

  return (
    <div className="space-y-3 text-sm">
      <div className="ui-card rounded border-2 border-gold/70 bg-gold/15 px-3 py-2 text-center">
        <p className="font-western text-lg text-accent">{t('achievements.bonus', { percent })}</p>
        <p className="text-xs text-ink/70">{t('achievements.count', { done, total: ACHIEVEMENTS.length })}</p>
      </div>
      {ACHIEVEMENT_CATEGORIES.map((category) => {
        const defs = ACHIEVEMENTS.filter((a) => a.category === category)
        const got = defs.filter((a) => owned[a.id] !== undefined).length
        return (
          <section key={category}>
            <h3 className="mb-1 flex justify-between ui-heading border-b border-line/40 font-western font-bold text-accent">
              <span>{t(`achievements.categories.${category}`)}</span>
              <span className="font-sans text-xs font-normal text-ink/70">
                {got} / {defs.length}
              </span>
            </h3>
            <ul className="flex flex-wrap gap-1">
              {defs.map((def) => (
                <Badge key={def.id} def={def} unlockedAt={owned[def.id]} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function Badge({ def, unlockedAt }: { def: AchievementDef; unlockedAt: number | undefined }) {
  const unlocked = unlockedAt !== undefined
  const hidden = def.secret && !unlocked
  const logo = achievementLogo(def)
  const name = hidden ? t('achievements.secret') : achievementName(def)
  const description = hidden ? t('achievements.secretDescription') : achievementDescription(def)
  const date = unlocked ? new Date(unlockedAt).toLocaleDateString('fr-FR') : t('achievements.locked')
  const tip = (
    <>
      <div className="font-western font-bold">{name}</div>
      <div>{description}</div>
      <div className="mt-1 text-xs italic text-accent">{date}</div>
    </>
  )
  return (
    <li>
      <WithTooltip tip={tip} touch="tap">
        <div
          role="img"
          aria-label={`${name}. ${description}. ${date}`}
          className={`flex h-14 w-14 flex-col items-center justify-between overflow-hidden rounded border-2 pt-0.5 ${
            unlocked
              ? 'border-gold bg-gold/30 text-ink shadow-[1px_1px_0_rgba(59,36,22,0.5)]'
              : 'border-line/30 bg-ink/10 text-ink/70'
          }`}
        >
          {hidden ? (
            <span className="m-auto font-western text-xl">?</span>
          ) : (
            <>
              <span className={`flex min-h-0 flex-1 items-center justify-center ${unlocked ? '' : 'opacity-80 grayscale'}`}><LogoArt logo={logo} /></span>
              {logo.label && <span className="whitespace-nowrap text-[10px] font-bold leading-[13px]">{logo.label}</span>}
            </>
          )}
        </div>
      </WithTooltip>
    </li>
  )
}
