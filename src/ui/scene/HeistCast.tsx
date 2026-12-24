import { useEffect, useState, type CSSProperties } from 'react'
import { getBandit, Sprite } from '../../assets/sprites'
import { DOORS, ROOF_Y, TRAIN } from '../../assets/sprites/heist'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import type { Heist } from '../../store/heistStore'
import { at, standing, u } from './stage'

/** Coin haut gauche du train dans la rue : roues sur le sable, derrière Billy. */
const LEFT = 78, TOP = 176
/** Les pillards : place, taille, et allure tirée des bandits ordinaires. */
const GANG = [
  { x: LEFT + 22, y: TOP + ROOF_Y, h: 46, look: [2, 5] },
  { x: LEFT + 178, y: TOP + ROOF_Y, h: 46, look: [6, 1] },
  { x: LEFT + 220, y: TOP + 86, h: 62, look: [4, 9] },
  { x: LEFT + 6, y: TOP + 88, h: 62, look: [9, 3] },
] as const
/** Tas de sacs aux pieds de Billy : trois rangées, posées une à une. */
const PILE: readonly (readonly [number, number])[] = [
  ...Array.from({ length: 6 }, (_, i) => [118 + i * 11, 284] as const),
  ...Array.from({ length: 5 }, (_, i) => [123 + i * 11, 275] as const),
  ...Array.from({ length: 4 }, (_, i) => [129 + i * 11, 266] as const),
  ...Array.from({ length: 3 }, (_, i) => [134 + i * 11, 257] as const),
  ...Array.from({ length: 2 }, (_, i) => [140 + i * 11, 248] as const),
]
/** Un sac de plus sur le tas tous les six sacs ramassés : le tas est plein à 120. */
const PER_BAG = 6

/** Tout le monde arrive et repart du même pas : les bandits du toit restent sur le toit. */
const move = ({ phase }: Heist) => (phase === 'over' ? 'fx-heist-out' : 'fx-heist-in')

/** Le train arrêté, les bandits, et le butin qui vole jusqu'à Billy (GDD §9.10). */
export function HeistTrain({ heist }: { heist: Heist }) {
  return (
    <div className={`${move(heist)} absolute`} style={at(LEFT, TOP, TRAIN.width)}>
      <span className="absolute left-[1%] top-[94%] h-[12%] w-[97%] rounded-[50%] bg-[#3a1820]/45" />
      <div className={heist.phase === 'grab' ? 'fx-heist-shake' : ''}><Sprite id="event.trainHeist" className="relative w-full" /></div>
      {/* Fumée de la cheminée */}
      {[0, 1, 2].map((i) => <span key={i} aria-hidden className="fx-smoke absolute rounded-full bg-[#efe6d8]/80" style={{ ...at(328, -8, 9), height: u(8), animationDelay: `${i * -0.9}s` }} />)}
    </div>
  )
}

export function HeistGang({ heist }: { heist: Heist }) {
  const { phase, bags } = heist
  return (
    <>
      {GANG.map(({ x, y, h, look }, i) => {
        const canvas = getBandit('trainRobber', look[0], look[1])
        const hit = phase === 'grab' && bags > 0 && bags % GANG.length === i
        return (
          <div key={i} className={`${move(heist)} absolute`} style={standing(x, y, h, canvas)}>
            {/* Chacun son tour, un bandit sursaute et lâche un sac. */}
            <div key={hit ? bags : 'calm'} className={hit ? 'fx-crit' : ''}><PixelSprite canvas={canvas} className="w-full" /></div>
          </div>
        )
      })}
    </>
  )
}

/** Le tas de sacs qui grandit, et les derniers sacs en vol. */
export function HeistLoot({ heist: { bags } }: { heist: Heist }) {
  const [flying, setFlying] = useState<readonly number[]>([])
  useEffect(() => {
    if (bags > 0) setFlying((list) => [...list.slice(-7), bags])
  }, [bags])
  return (
    <>
      {PILE.slice(0, Math.ceil(bags / PER_BAG)).map(([x, y], i) => (
        <div key={i} className="fx-pop-in absolute" style={at(x, y, 13)}><Sprite id="fx.loot" className="w-full" /></div>
      ))}
      {flying.map((n) => {
        const [dx, dy] = DOORS[n % DOORS.length]
        const from = LEFT + dx - 6 + ((n * 7) % 13) - 6
        return (
          <div key={n} className="fx-loot absolute" style={{ ...at(from, TOP + dy, 13), '--dx': u(150 - from), '--dy': u(262 - TOP - dy) } as CSSProperties} onAnimationEnd={() => setFlying((list) => list.filter((f) => f !== n))}>
            <Sprite id="fx.loot" className="w-full" />
          </div>
        )
      })}
    </>
  )
}
