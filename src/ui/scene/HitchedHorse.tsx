import { memo, useEffect, useState } from 'react'
import { Sprite } from '../../assets/sprites'
import { HITCH_POSES, type HitchPose } from '../../assets/sprites/horse'
import { gearLook } from '../../core/formulas/modifiers'
import { useGame } from '../../store/gameStore'
import { reducedMotion } from '../effects/motion'

type Step = readonly [pose: HitchPose, ms: number]
const SIP: readonly Step[] = [['drink', 620], ['sip', 260]]
/** Ce qu'il fait pour passer le temps ; il boit une fois sur trois. */
const HABITS: readonly (readonly Step[])[] = [
  [['bow1', 130], ['bow2', 150], ...SIP, ...SIP, ...SIP, ...SIP, ['drink', 500], ['bow2', 170], ['bow1', 150]],
  [['tailBack', 190], ['stand', 90], ['tailFront', 190], ['stand', 90], ['tailBack', 190], ['stand', 90], ['tailFront', 170]],
  [['ear', 140], ['stand', 130], ['ear', 160]],
]

const POSES = Object.keys(HITCH_POSES) as HitchPose[]

/** La monture de Billy, attachée à sa barre : elle boit, chasse les mouches, tourne une oreille (GDD §14.3). */
export const HitchedHorse = memo(function HitchedHorse() {
  const level = useGame((s) => gearLook(s.game, 'horse'))
  const [pose, setPose] = useState<HitchPose>('stand')
  // Les poses se dessinent une à une, puis restent empilées : aucun à-coup, aucun clignotement
  const [ready, setReady] = useState(1)
  useEffect(() => {
    if (level === 0 || ready >= POSES.length || reducedMotion()) return
    const timer = window.setTimeout(() => setReady(ready + 1), 250)
    return () => window.clearTimeout(timer)
  }, [level, ready])
  useEffect(() => setReady(1), [level])
  const lively = ready >= POSES.length
  useEffect(() => {
    if (!lively || level === 0 || reducedMotion()) return
    let timer = 0, turn = 0
    const play = (steps: readonly Step[], i = 0) => {
      const step = steps[i]
      if (!step) return rest()
      setPose(step[0])
      timer = window.setTimeout(() => play(steps, i + 1), step[1])
    }
    const rest = () => {
      setPose('stand')
      timer = window.setTimeout(() => play(turn++ % 3 === 0 ? HABITS[0]! : HABITS[Math.random() < 0.6 ? 1 : 2]!), 2200 + Math.random() * 3000)
    }
    rest()
    return () => window.clearTimeout(timer)
  }, [level, lively])
  if (level === 0) return <Sprite id="hitch.0.stand" className="w-full" />
  return (
    <div key={level} className="fx-pop-in relative">
      {POSES.slice(0, ready).map((id, i) => (
        <div key={id} className={`${i > 0 ? 'absolute inset-0' : ''} ${id === pose ? '' : 'invisible'}`}><Sprite id={`hitch.${level}.${id}`} className="w-full" /></div>
      ))}
    </div>
  )
})
