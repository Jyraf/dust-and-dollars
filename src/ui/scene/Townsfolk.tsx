import { memo } from 'react'
import { Sprite } from '../../assets/sprites'
import { figure, FOLK_POSES, folkPose } from '../../assets/street/figures'
import { near } from '../../assets/street/scene'
import { ALLIES } from '../../content/allies'
import { rescueReady } from '../../core/engine/allies'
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

/** Quelques petits habitants qui flânent, et l'avis d'enlèvement au bureau du shérif (GDD §14.3). `tiers` : la rue affichée. */
export const Townsfolk = memo(function Townsfolk({ tiers }: { tiers: Record<string, number> }) {
  const taken = useGame((s) => ALLIES.find((ally) => rescueReady(s.game, ally.id)))
  const [x, y] = near('sheriff', -0.45, -1.7, 1.3)
  return (
    <>
      {FOLK.filter((f) => (tiers[f.building] ?? 0) >= FOLK_TIER).map((f, i) => (
        <div key={f.id} className="pointer-events-none absolute" style={standing(f.x, f.y, f.h, figure(f.id))} aria-hidden>
          <span className="absolute bottom-[-2%] left-[18%] h-[7%] w-[64%] rounded-[50%] bg-[#3a1820]/45" />
          <Idler id={f.id} rank={i} />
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
