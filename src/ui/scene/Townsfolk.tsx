import { memo } from 'react'
import { Sprite } from '../../assets/sprites'
import { figure, FOLK_POSES, folkPose } from '../../assets/street/figures'
import { near } from '../../assets/street/scene'
import { ALLIES } from '../../content/allies'
import { rescueReady } from '../../core/engine/allies'
import { isMythicAlly } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'
import { allyName } from '../shop/allyText'
import { Poses, useBeats, useReady, type Beat } from './Poses'
import { at, standing } from './stage'

/** Palier visuel (25 exemplaires) à partir duquel un bâtiment attire un habitant. */
const FOLK_TIER = 2
/** Petits habitants, au pied des façades : bâtiment, et place devant lui (le long de la façade, puis distance au mur). */
const FOLK = [
  { id: 'folkCowboy', building: 'saloon', x: 2.4, z: -3.4 },
  { id: 'folkFarmer', building: 'ranch', x: 0.6, z: -2.4 },
  { id: 'folkLady', building: 'bank', x: -1.7, z: -2.9 },
  { id: 'folkTraveller', building: 'stagecoach', x: 0.4, z: -2.4 },
  { id: 'folkShopper', building: 'generalStore', x: -1.3, z: -2.4 },
].map(({ id, building, x, z }) => {
  const [left, feet] = near(building, x, z), [, head] = near(building, x, z, 2.35)
  return { id, building, x: left, y: feet, h: feet - head }
})

const SPOTS: Record<string, readonly [building: string, x: number, z: number]> = {
  papyPepite: ['prospector', 1.6, -1.8], rosieLasso: ['ranch', 0.6, -2.4], luckyLou: ['saloon', 2.4, -3.4], mortimerLapelle: ['undertaker', 0.6, -2.4], dynamiteDan: ['dynamite', 2.6, -2.6],
  mabelBricABrac: ['generalStore', -1.3, -2.4], hankSansFrein: ['stagecoach', 0.4, -2.4], ebenezerGrosSous: ['bank', -1.7, -2.9], gedeonBourde: ['sheriff', 1.2, -2.2], baronVapeur: ['saloon', -4.4, -4.2],
  gunsmith: ['generalStore', 1.6, -2.6], sharpshooter: ['ranch', -1.6, -2.6], mayor: ['saloon', -1.6, -3.4], bountyHunter: ['sheriff', -1.6, -2.6],
  dollyPointBarre: ['bank', 1.4, -2.7], eusebeBoum: ['dynamite', 0.6, -2.6], gretaGravier: ['stagecoach', -1.8, -2.4],
}

const [REST, DIP, LOOK, WAVE, HELLO] = [0, 1, 2, 3, 4] as const
const HABITS: readonly (readonly Beat[])[] = [
  [[REST, 900], [DIP, 850]],
  [[REST, 700], [DIP, 900], [REST, 600], [DIP, 800]],
  [[LOOK, 1300], [REST, 400], [DIP, 800]],
  [[WAVE, 190], [HELLO, 190], [WAVE, 190], [HELLO, 190], [WAVE, 190], [HELLO, 190], [REST, 700]],
]

/** Il attend devant chez lui : il respire, regarde ailleurs, salue de temps en temps. */
function Idler({ id, rank }: { id: string; rank: number }) {
  const ready = useReady(FOLK_POSES.length, id, 500 + rank * 350)
  const pose = useBeats(() => HABITS[Math.floor(Math.random() * HABITS.length)]!, id, ready >= FOLK_POSES.length)
  return <Poses frames={[figure(id), ...FOLK_POSES.slice(0, ready).map((p) => folkPose(id, p))]} shown={pose} />
}

/** Les alliés mythiques (GDD §6.8), dans leur nouvelle tenue, devant leur bâtiment ; les autres, là où il reste de la place. */
const HEROES = ALLIES.map((ally) => {
  const [building, x, z] = SPOTS[ally.id]!, [left, feet] = near(building, x, z), [, head] = near(building, x, z, 2.35)
  return { id: ally.id, building, x: left, y: feet, h: feet - head }
})

/** Quelques petits habitants qui flânent, et l'avis d'enlèvement au bureau du shérif (GDD §14.3). `tiers` : la rue affichée. */
export const Townsfolk = memo(function Townsfolk({ tiers }: { tiers: Record<string, number> }) {
  const taken = useGame((s) => ALLIES.find((ally) => rescueReady(s.game, ally.id)))
  // Une valeur simple, pour ne redessiner la rue que quand un allié devient mythique.
  const mythics = useGame((s) => ALLIES.filter((ally) => isMythicAlly(s.game, ally.id)).map((ally) => ally.id).join())
  const heroes = HEROES.filter((h) => mythics.split(',').includes(h.id) && (tiers[h.building] ?? 0) > 0)
  const [x, y] = near('sheriff', -0.45, -1.7, 1.3)
  return (
    <>
      {FOLK.filter((f) => (tiers[f.building] ?? 0) >= FOLK_TIER && !heroes.some((h) => h.building === f.building)).map((f, i) => (
        <div key={f.id} className="pointer-events-none absolute" style={standing(f.x, f.y, f.h, figure(f.id))} aria-hidden>
          <span className="absolute bottom-[-2%] left-[18%] h-[7%] w-[64%] rounded-[50%] bg-[#3a1820]/45" />
          <Idler id={f.id} rank={i} />
        </div>
      ))}
      {heroes.map((h, i) => (
        <div key={h.id} className="pointer-events-none absolute" style={standing(h.x, h.y, h.h, figure(`${h.id}.mythic`))} aria-hidden>
          <span className="absolute bottom-[-2%] left-[18%] h-[7%] w-[64%] rounded-[50%] bg-[#3a1820]/45" />
          <Idler id={`${h.id}.mythic`} rank={i} />
        </div>
      ))}
      {taken && tiers.sheriff > 0 && (
        <button type="button" title={`${t('allies.kidnapped')} ${allyName(taken)}`} onClick={() => useUi.getState().openTab('allies')} className="pointer-events-auto absolute" style={at(x - 8, y - 23, 16)}>
          <Sprite id="deco.notice" className="fx-wiggle w-full" />
        </button>
      )}
    </>
  )
})
