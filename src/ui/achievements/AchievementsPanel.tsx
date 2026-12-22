import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENTS, type AchievementDef } from '../../content/achievements'
import { BALANCE } from '../../content/balance'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { achievementDescription, achievementName } from './text'

/** Onglet Succès (GDD §8) : bonus total, puis une grille de badges par catégorie. */
export function AchievementsPanel() {
  const owned = useGame((s) => s.game.permanent.achievements)
  const done = Object.keys(owned).length
  const percent = Math.round(done * BALANCE.achievementProdBonus * 100)

  return (
    <div className="space-y-3 text-sm">
      <div className="rounded border-2 border-gold/70 bg-gold/15 px-3 py-2 text-center">
        <p className="font-western text-lg text-burnt">{t('achievements.bonus', { percent })}</p>
        <p className="text-xs text-wood/70">{t('achievements.count', { done, total: ACHIEVEMENTS.length })}</p>
      </div>
      {ACHIEVEMENT_CATEGORIES.map((category) => {
        const defs = ACHIEVEMENTS.filter((a) => a.category === category)
        const got = defs.filter((a) => owned[a.id] !== undefined).length
        return (
          <section key={category}>
            <h3 className="mb-1 flex justify-between border-b border-wood/40 font-western font-bold text-burnt">
              <span>{t(`achievements.categories.${category}`)}</span>
              <span className="font-sans text-xs font-normal text-wood/70">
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
  const name = hidden ? t('achievements.secret') : achievementName(def)
  const description = hidden ? t('achievements.secretDescription') : achievementDescription(def)
  const date = unlocked ? new Date(unlockedAt).toLocaleDateString('fr-FR') : t('achievements.locked')
  return (
    <li
      title={`${name}\n${description}\n${date}`}
      aria-label={`${name}. ${description}. ${date}`}
      className={`flex h-9 w-9 items-center justify-center rounded border-2 font-western text-base ${
        unlocked
          ? 'border-gold bg-gold/30 text-burnt shadow-[1px_1px_0_rgba(59,36,22,0.5)]'
          : 'border-wood/30 bg-wood/10 text-wood/30'
      }`}
    >
      {hidden ? '?' : unlocked ? '★' : '☆'}
    </li>
  )
}
