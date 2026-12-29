import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { getBandit, getBilly, getSprite, Sprite } from '../../assets/sprites'
import { Canvas } from '../../assets/sprites/canvas'
import { RAID_ART_SIZE, RAID_MUZZLES, RAID_SMOKE, RAID_SPOTS, WAGON_DROP, type RaidSpot } from '../../assets/sprites/raid'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { raidEnemy, STAGES, weakSpot, weakTurn } from '../../content/raid'
import { gunsNow, useRaid } from '../../store/raidStore'
import type { RaidFighter } from '../../sync/raid'
import { lookOf } from '../../sync/league'
import { chiefOf } from './raidText'
import { at, standing, u } from './stage'
import { useServerClock } from './useServerClock'

/** Coin haut gauche de l'ennemi dans la rue : il tient dans le cadre, même sur téléphone. */
const LEFT = 258, TOP = 136
/** La bande autour du chariot : milieu, pieds, allure ; les derniers sont devant. */
const GANG = [{ x: 78, y: 98, look: [2, 5] }, { x: 154, y: 98, look: [6, 1] }] as const
const CHIEF = { gang: { x: 116, y: 99, h: 92 }, fort: { x: 103, y: 167, h: 82 } } as const
/** Durée des explosions quand une étape cède. */
const BLAST_MS = 1_600
/** Tête et épaules du bandit qui surgit au fort. */
const BUST = { width: 30, height: 25 } as const
/** Places des coéquipiers derrière Billy : pieds, taille. Les plus loin d'abord. */
const PLACES = [[186, 262, 60], [146, 266, 61], [106, 264, 61], [66, 268, 62], [166, 280, 67], [126, 284, 68], [86, 282, 68], [150, 300, 74], [106, 302, 75]] as const
/** Ordre d'arrivée : on remplit d'abord les places les plus visibles. */
const FILL = [7, 8, 5, 6, 1, 3, 2, 0, 4]
export const MATES_SHOWN = PLACES.length
/** Élément à toucher pour les cinq tirs d'un coup (RaidOverlay). */
export const WEAK_SPOT = 'raid-weak-spot'
const SPOT = 24
/** De la ligne d'où surgit un bandit à sa tête. */
const HEAD = 12

/** L'ennemi : arrivée, salves, point faible, et ce qu'il en reste à chaque étape (GDD §9.12). */
export function RaidBoss() {
  const enemy = useRaid((s) => raidEnemy(s.raid?.number ?? 1))
  return enemy === 'train' ? null : <Boss enemy={enemy} />
}

function Boss({ enemy }: { enemy: 'fort' | 'gang' }) {
  const { raid, news, won, damage, calmUntil } = useRaid()
  const now = useServerClock(100)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (damage > 0) body.current?.animate([{ filter: 'none' }, { filter: 'brightness(1.4)', offset: 0.3 }, { filter: 'none' }], 110)
  }, [damage])
  if (!raid) return null
  const hurt = Math.min(raid.stage, STAGES - 1)
  const drop = enemy === 'gang' && hurt ? WAGON_DROP : 0
  const spots = RAID_SPOTS[enemy][hurt], muzzles = RAID_MUZZLES[enemy][hurt]
  const guns = won ? 'calm' : gunsNow(raid, calmUntil, now)
  const turn = weakTurn(now), spot = spots[weakSpot(raid.id, turn, spots.length)]
  const live = !won && raid.stage < STAGES
  const blast = !!news && Date.now() - news.at < BLAST_MS
  const move = won ? 'fx-raid-wreck' : enemy === 'fort' ? 'fx-raid-rise' : 'fx-raid-in'
  const chief = getSprite(`boss.${chiefOf(raid)}`)
  return (
    <div key={raid.id} className="absolute" style={{ ...at(LEFT, TOP, RAID_ART_SIZE.width), height: u(RAID_ART_SIZE.height) }}>
      <span className="absolute left-[4%] top-[97%] h-[7%] w-[94%] rounded-[50%] bg-[#3a1820]/45" />
      {/* Rien ne dépasse sous le sol : le fort sort de terre et s'y effondre. */}
      <div className="absolute inset-0 [clip-path:inset(-100%_-100%_-2%_-150%)]">
        <div className={move} style={{ '--sink': enemy === 'fort' ? '58%' : '14%' } as CSSProperties}>
          <div ref={body} className={live && enemy === 'gang' && !hurt ? 'fx-raid-idle' : ''}>
            {enemy === 'fort' ? <Fort hurt={hurt} spot={live && spot.pop ? spot : null} turn={turn} seed={raid.id} chief={chief} beaten={won} />
              : <div className="relative" style={{ top: u(drop) }}><Gang hurt={hurt} chief={chief} beaten={won} /></div>}
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0" style={{ top: u(drop) }}>
        {RAID_SMOKE[enemy][hurt].map(([x, y], i) => <span key={`${x}.${y}`} aria-hidden className="fx-smoke absolute rounded-full bg-[#8a7a70]/70" style={{ ...at(x - 6, y - 12, 12), height: u(11), animationDelay: `${i * -0.7}s` }} />)}
        {guns === 'warning' && muzzles.map(([x, y]) => <span key={y} aria-hidden className="fx-raid-charge absolute rounded-full" style={{ ...at(x - 9, y - 10, 20), height: u(20) }} />)}
        {guns === 'firing' && muzzles.map(([x, y], i) => <div key={y} aria-hidden className="fx-raid-blast absolute" style={{ ...at(x - 38, y - 14, 40), animationDelay: `${i * 160}ms` }}><Sprite id="raid.blast" className="w-full" /></div>)}
        {live && (
          <div key={turn} id={WEAK_SPOT} className="fx-pop-in absolute" style={at(spot.x - SPOT / 2, spot.y - (spot.pop ? HEAD : 0) - SPOT / 2, SPOT)}>
            <Sprite id="raid.target" className="fx-raid-target w-full" />
          </div>
        )}
        {guns === 'firing' && [0, 1, 2, 3].map((i) => {
          const [x, y] = muzzles[i % muzzles.length]
          return (
            <div key={i} aria-hidden className="fx-raid-ball absolute" style={{ ...at(x - 8, y - 6, 11), '--dx': u(-60 - i * 38), '--dy': u(Math.max(4, 152 - drop - y) + (i % 3) * 8), animationDelay: `${i * 170}ms` } as CSSProperties}>
              <Sprite id="raid.ball" className="w-full" />
            </div>
          )
        })}
      </div>
      {(won || blast) && (
        <div key={raid.stage}>
          {/* Explosions, fumée, puis les sacs qui volent vers la bande */}
          {[[60, 110], [130, 80], [175, 60], [105, 130]].map(([x, y], i) => <div key={x} aria-hidden className="fx-raid-boom absolute rounded-full" style={{ ...at(x - 24, y - 24, 48), height: u(48), animationDelay: `${i * 190}ms` }} />)}
          {won && [0, 1, 2, 3, 4, 5].map((i) => <span key={i} aria-hidden className="fx-smoke absolute rounded-full bg-[#8a7a70]/80" style={{ ...at(30 + i * 28, 120, 16), height: u(15), animationDelay: `${i * -0.5}s` }} />)}
          {Array.from({ length: won ? 16 : 7 }, (_, i) => (
            <div key={i} aria-hidden className="fx-loot fx-raid-loot absolute" style={{ ...at(70 + ((i * 29) % 70), 100, 13), '--dx': u(-60 - ((i * 47) % 170)), '--dy': u(44 + ((i * 13) % 24)), animationDelay: `${300 + i * 90}ms` } as CSSProperties}>
              <Sprite id="fx.loot" className="w-full" />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Le fort : un bandit surgit à l'endroit visé, jamais le même. La porte tombée, le chef sort en personne. */
function Fort({ hurt, spot, turn, seed, chief, beaten }: { hurt: number; spot: RaidSpot | null; turn: number; seed: number; chief: Canvas; beaten: boolean }) {
  const bandit = useMemo(() => {
    const n = (turn + seed) % 1_000
    const full = getBandit(['chickenThief', 'trainRobber'][n % 2], (n * 3) % 10, (n * 7) % 10)
    const bust = new Canvas(BUST.width, BUST.height)
    // Cadré sur la tête, au milieu du dessin
    const left = Math.round((full.width - BUST.width) / 2)
    for (let y = 0; y < BUST.height; y++) for (let x = 0; x < BUST.width; x++) bust.px(x, y, full.get(x + left, y))
    return bust
  }, [turn, seed])
  return (
    <>
      {hurt < 2 && <div className="absolute" style={at(196, -30, 36)}><Sprite id="raid.flag" className="fx-raid-flag w-full" /></div>}
      <Sprite id={`raid.fort.${hurt}`} className="relative w-full" />
      {hurt === STAGES - 1 && <div className={`absolute ${beaten ? 'fx-ko' : 'fx-pop-in'}`} style={standing(CHIEF.fort.x, CHIEF.fort.y, CHIEF.fort.h, chief)}><PixelSprite canvas={chief} className="w-full" /></div>}
      {spot && (
        <div className="absolute overflow-hidden" style={{ ...at(spot.x - BUST.width / 2, spot.y - BUST.height, BUST.width), height: u(BUST.height) }}>
          <div key={turn} className="fx-raid-pop"><PixelSprite canvas={bandit} className="w-full" /></div>
        </div>
      )}
    </>
  )
}

/** Le gang au complet : un chef différent à chaque fois, debout sur son chariot blindé. */
function Gang({ hurt, chief, beaten }: { hurt: number; chief: Canvas; beaten: boolean }) {
  return (
    <>
      {GANG.map(({ x, y, look }) => {
        const canvas = getBandit('trainRobber', look[0], look[1])
        return <div key={x} className={`absolute ${beaten ? 'fx-ko' : ''}`} style={standing(x, y, 58, canvas)}><PixelSprite canvas={canvas} className="w-full" /></div>
      })}
      <div className={`absolute ${beaten ? 'fx-ko' : ''}`} style={standing(CHIEF.gang.x, CHIEF.gang.y, CHIEF.gang.h, chief)}><PixelSprite canvas={chief} className="w-full" /></div>
      <Sprite id={`raid.gang.${hurt}`} className="relative w-full" />
    </>
  )
}

/** Les amis présents, et ceux qui viennent de tirer. */
export function useMates(): { mates: readonly RaidFighter[]; busy: readonly string[] } {
  const { raid, fighting } = useRaid()
  // Ceux dont les dégâts viennent de monter tirent à l'écran.
  const known = useRef<Record<string, number>>({})
  const [busy, setBusy] = useState<readonly string[]>([])
  useEffect(() => {
    const list = raid?.fighters ?? []
    setBusy(list.filter((f) => f.damage > (known.current[f.id] ?? f.damage)).map((f) => f.id))
    known.current = Object.fromEntries(list.map((f) => [f.id, f.damage]))
  }, [raid])
  if (!raid || !fighting) return { mates: [], busy: [] }
  return { mates: raid.fighters.filter((f) => f.here && !f.me).sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, MATES_SHOWN), busy: raid.stage < STAGES ? busy : [] }
}

/** Les amis qui se battent en ce moment, alignés dans la rue. */
export const RaidMates = memo(function RaidMates() {
  const { mates, busy } = useMates()
  return (
    <>
      {mates.map((mate, i) => ({ mate, spot: FILL[i] })).sort((a, b) => a.spot - b.spot).map(({ mate, spot }) => (
        <Mate key={mate.id} mate={mate} spot={spot} shooting={busy.includes(mate.id)} />
      ))}
    </>
  )
})

function Mate({ mate, spot, shooting }: { mate: RaidFighter; spot: number; shooting: boolean }) {
  const { skin, levels } = lookOf(mate)
  // Un pistolet pour tous : les fusils se croiseraient.
  const canvas = getBilly({ ...levels, revolver: Math.min(2, levels.revolver) }, skin)
  const [x, y, h] = PLACES[spot]
  return (
    <div className="fx-walk-in pointer-events-none absolute" style={standing(x, y, h, canvas)}>
      <span className="absolute bottom-[-2%] left-[4%] h-[8%] w-[92%] rounded-[50%] bg-[#3a1820]/45" />
      <span className="absolute bottom-full left-1/2 max-w-24 -translate-x-1/2 truncate whitespace-nowrap rounded bg-wood/75 px-1 text-[10px] font-bold leading-4 text-paper max-sm:hidden">{mate.name}</span>
      <div className={shooting ? 'fx-raid-mate relative' : 'relative'} style={{ animationDelay: `${-spot * 70}ms` }}><PixelSprite canvas={canvas} className="w-full" /></div>
      {shooting && <span aria-hidden className="fx-raid-spark absolute right-[-8%] top-[2%] w-[30%]" style={{ animationDelay: `${-spot * 70}ms` }} />}
    </div>
  )
}

/** Étoiles au-dessus de Billy, le temps qu'il reprenne ses esprits. */
export function Dizzy() {
  const until = useRaid((s) => s.stunnedUntil)
  const now = useServerClock(100)
  if (now >= until) return null
  return <div aria-hidden className="fx-raid-dizzy absolute inset-x-0 -top-[12%] flex justify-between">{[0, 1, 2].map((i) => <Sprite key={i} id="raid.dizzy" className={`w-[26%] ${i === 1 ? '-mt-[8%]' : ''}`} />)}</div>
}
