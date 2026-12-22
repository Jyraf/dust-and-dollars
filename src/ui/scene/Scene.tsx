import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { play } from '../../audio/sound'
import { getBandit, Sprite } from '../../assets/sprites'
import type { Canvas } from '../../assets/sprites/canvas'
import { H, MOODS, near, W } from '../../assets/street/scene'
import { PLACES } from '../../assets/street/buildings'
import { figure, hostagePost, tiedFigure } from '../../assets/street/figures'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { banditStars, banditTypeForLevel, BANDIT_FIRST_NAMES, BANDIT_NICKNAMES } from '../../content/bandits'
import { BUILDINGS } from '../../content/buildings'
import { visualTier } from '../../core/formulas/buildings'
import { bountyFor } from '../../core/formulas/combat'
import { tutorialStep } from '../../core/engine/tutorial'
import { formatNumber } from '../../core/numbers/format'
import { t, tList } from '../../i18n'
import { useDuel } from '../../store/duelStore'
import { useGame } from '../../store/gameStore'
import { useNight } from '../../store/daylight'
import { useEffectsLayer } from '../effects/useEffectsLayer'
import { Billy, Horse } from './Billy'
import { BuffBar } from './BuffBar'
import { Counter } from './Counter'
import { Labels } from './Labels'
import { at, COACH_LANE, standing, u } from './stage'
import { duskTint, StreetView } from './StreetView'
import { Townsfolk } from './Townsfolk'
import { useTutorialTarget } from '../tutorial/Tutorial'
import { useStreet } from './useStreet'
import { Built, WorkSite } from './WorkSite'

/**
 * Taille d'un pixel : la scène remplit la largeur, et la hauteur tant que --visible colonnes restent à l'écran.
 * Au-delà, le ciel se prolonge vers le haut, sous le compteur.
 */
const PIXEL = `max(100cqw / ${W}, min(100cqh / ${H}, 100cqw / var(--visible)))`
/** Hauteur du ciel ajouté : jusqu'au haut de la rue, même quand elle occupe moins de la moitié de l'écran. */
const SKY = `max(50%, 100% - ${H} * ${PIXEL} + 2px)`

/** L'écran de jeu : la rue qui se construit, Billy de dos et son adversaire en face (GDD §14.3). */
export function Scene({ registerShoot }: { registerShoot: (fn: () => void) => void }) {
  const buildings = useGame((s) => s.game.run.buildings)
  const town = useGame((s) => s.game.layer1.townsFounded)
  const duel = useDuel((s) => s.duel)
  const tiers = useMemo(() => Object.fromEntries(BUILDINGS.map((def) => [def.id, visualTier(buildings[def.id] ?? 0)])), [buildings])
  const { shown, pixels, works } = useStreet(tiers, town)
  const next = BUILDINGS.find((def) => !tiers[def.id])?.id
  const visible = shown?.tiers ?? {}
  const mood = MOODS[(shown?.mood ?? town) % MOODS.length]

  const night = useNight()
  const aimed = useTutorialTarget('bandit')
  const coached = useGame((s) => tutorialStep(s.game) !== null)
  const { layer, floatText, dropBills } = useEffectsLayer()
  const box = useRef<HTMLDivElement>(null)
  const target = useRef<HTMLButtonElement>(null)
  const shoot = useGame((s) => s.shoot)
  const type = useGame((s) => banditTypeForLevel(s.game.run.bandit.level).id)
  const first = useGame((s) => s.game.run.bandit.firstNameIndex)
  const nick = useGame((s) => s.game.run.bandit.nicknameIndex)
  const bandit = getBandit(type, first, nick)
  const [hitKey, setHitKey] = useState(0)
  const [hitKind, setHitKind] = useState<'hit' | 'crit' | null>(null)
  const [spawnKey, setSpawnKey] = useState(0)
  /** Sprite du dernier bandit abattu, qui s'envole pendant que le suivant arrive. */
  const [fallen, setFallen] = useState<Canvas | null>(null)

  const fire = useCallback(
    (clientX?: number, clientY?: number) => {
      const result = shoot()
      const area = box.current?.getBoundingClientRect()
      const aimed = target.current?.getBoundingClientRect()
      const middle = aimed ? aimed.left + aimed.width / 2 : 0
      // Au clavier ou en cliquant à côté, les effets partent de la tête du bandit.
      const x = (clientX ?? middle) - (area?.left ?? 0)
      const y = (clientY ?? (aimed ? aimed.top + aimed.height * 0.25 : 0)) - (area?.top ?? 0)
      setHitKind(result.crit ? 'crit' : 'hit')
      setHitKey((k) => k + 1)
      if (result.crit) {
        const lines = tList('bandit.crit')
        floatText(Math.min(middle - (area?.left ?? 0), (area?.width ?? 600) - 130), y - 28, lines[Math.floor(Math.random() * lines.length)], 'crit')
      }
      if (result.killed) {
        floatText(x, y, `+${formatNumber(result.bounty)} $`, 'money')
        // 3 à 12 billets selon l’ordre de grandeur de la prime (GDD §14.4).
        dropBills(x, y, Math.max(3, Math.min(12, 2 + Math.floor(result.bounty.log10()) + (result.crit ? 2 : 0))))
        setFallen(bandit)
        setSpawnKey((k) => k + 1)
      }
    },
    [shoot, floatText, dropBills, bandit],
  )
  useEffect(() => registerShoot(() => fire()), [registerShoot, fire])

  /** Toute la scène tire (GDD §3) : pas besoin de viser. Les autres boutons gardent leur action. */
  const onPress = (e: PointerEvent) => {
    if (duel || e.button !== 0) return
    const button = (e.target as Element).closest('button')
    if (button && button !== target.current) return
    if (button) fire(e.clientX, e.clientY)
    else fire()
  }

  useEffect(() => {
    if (works.length) play('hammer')
  }, [works])

  // Un chantier qui se termine disparaît dans un nuage de poussière.
  const [built, setBuilt] = useState<readonly string[]>([])
  const sites = useRef(works)
  useEffect(() => {
    const done = sites.current.filter((id) => !works.includes(id))
    sites.current = works
    if (!done.length) return
    setBuilt(done)
    // Si on vient de changer de ville, le chantier est abandonné, pas terminé.
    if (done.some((id) => tiers[id] > 0)) play('built')
    const timer = window.setTimeout(() => setBuilt([]), 900)
    return () => window.clearTimeout(timer)
  }, [works])

  const won = duel?.outcome?.type === 'win'
  const lost = duel?.phase === 'over' && !won

  return (
    <div ref={box} onPointerDown={onPress} onMouseDown={(e) => e.preventDefault()} className={`absolute inset-0 touch-none select-none overflow-hidden [--visible:440] [container-type:size] max-sm:[--visible:250] ${duel ? '' : 'cursor-crosshair'}`} style={{ background: `linear-gradient(${mood.sky[0]} 20%, ${mood.sky[6]} 50%, ${mood.sand} 51%)` }}>
      {pixels && <div className="absolute inset-x-0 top-0" style={{ height: SKY, background: mood.sky[0] }} />}
      {pixels && <div className="fx-daylight fx-stars absolute inset-x-0 top-0" style={{ height: SKY, opacity: night }} />}
      {pixels && <div className="fx-daylight absolute inset-x-0 top-0 bg-[#ff8a4a] mix-blend-multiply" style={{ height: SKY, opacity: duskTint(night) }} />}
      <div
        className="fx-dusk absolute bottom-0 left-1/2 -translate-x-1/2"
        style={{ '--px': PIXEL, '--night': night, width: u(W), height: u(H) } as CSSProperties}
      >
        {pixels && <StreetView pixels={pixels} railTier={visible.railroad ?? 0} night={night} />}
        <Labels tiers={visible} />
        <Townsfolk tiers={visible} />
        {/* La diligence dorée roule ici : devant les bâtiments, derrière Billy et le bandit (EventsLayer). */}
        <div id={COACH_LANE} />
        {works.map((id) => <WorkSite key={id} id={id} />)}
        {built.map((id) => <Built key={id} id={id} />)}
        {next && PLACES[next] && shown && !works.length && <ForSale id={next} />}
        <div className="absolute" style={at(446, H - 60, 18)}><Sprite id="deco.cactus" className="w-full" /></div>
        <div className="absolute" style={at(92, H - 104, 72)}><Horse /></div>

        {duel ? (
          <DuelCast duel={duel} />
        ) : (
          <div className="absolute" style={at(309 - bandit.width / 2, H - 52 - bandit.height, bandit.width)}>
            <Shadow />
            {aimed && <span aria-hidden className="fx-point pointer-events-none absolute -top-10 left-1/2 z-10 -translate-x-1/2 text-4xl leading-none text-gold [text-shadow:2px_2px_0_#2a1614]">▼</span>}
            <button
              ref={target}
              type="button"
              className="group relative block w-full cursor-crosshair outline-none"
              aria-label={t('bandit.hint')}
            >
              {fallen && (
                <div key={`ko-${spawnKey}`} className="fx-ko pointer-events-none absolute bottom-0 left-1/2" style={{ width: u(fallen.width), marginLeft: u(-fallen.width / 2) }} aria-hidden>
                  <PixelSprite canvas={fallen} className="w-full" />
                </div>
              )}
              <div key={spawnKey} className="fx-walk-in">
                <div key={hitKey} className={hitKind === 'crit' ? 'fx-crit' : hitKind === 'hit' ? 'fx-hit' : ''}>
                  <PixelSprite canvas={bandit} className="w-full transition-transform group-active:scale-y-95" />
                </div>
              </div>
            </button>
          </div>
        )}
        <div className="absolute" style={at(190, H - 88, 42)}>
          <Shadow />
          <div className={lost ? 'fx-fall origin-bottom [--fall-lift:-14%] [--fall-side:1]' : ''}><Billy shots={duel ? (duel.hits ? hitKey + duel.hits : 0) : hitKey} /></div>
        </div>
      </div>

      {/* Compteur à gauche, fiche du bandit à droite */}
      {!duel && (
        <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex items-start justify-between gap-2 max-sm:inset-x-1 max-sm:top-1 max-sm:gap-1">
          <Hud />
          <BanditCard />
        </div>
      )}
      {!coached && !Object.values(tiers).some(Boolean) && <p className="pointer-events-none absolute inset-x-6 top-[34%] text-center text-lg italic text-paper [text-shadow:1px_1px_0_#2a1614]">{t('town.empty')}</p>}
      <p className="pointer-events-none absolute bottom-2 right-3 z-10 text-right text-xs text-paper [text-shadow:1px_1px_0_#2a1614]">{t('bandit.hint')}</p>
      <MuteButton />
      {layer}
    </div>
  )
}

/** Coupe et remet le son (touche M). */
function MuteButton() {
  const muted = useGame((s) => s.game.permanent.settings.muted)
  const update = useGame((s) => s.updateSettings)
  const label = t(muted ? 'options.unmute' : 'options.mute')
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={muted} onClick={() => update({ muted: !muted })} className="absolute bottom-7 right-3 z-10 rounded border-2 border-line bg-wood/85 p-1.5 hover:brightness-125">
      <Sprite id={muted ? 'ui.muted' : 'ui.sound'} className="w-6" />
    </button>
  )
}

const Shadow = () => <span className="absolute bottom-[-2%] left-[4%] h-[8%] w-[92%] rounded-[50%] bg-[#3a1820]/45" />

/** L'otage, ligoté à un poteau entre Billy et le ravisseur ; il gigote pendant l'attente, puis s'avance, libre. */
function Hostage({ id, free, struggling }: { id: string; free: boolean; struggling: boolean }) {
  const [x, y, h] = [256, 252, 62]
  const canvas = free ? figure(id) : tiedFigure(id)
  const post = hostagePost()
  return (
    <>
      <div className="absolute" style={standing(x, y, (h * post.height) / canvas.height, post)}><PixelSprite canvas={post} className="w-full" /></div>
      <div className="absolute" style={standing(free ? x + 26 : x, free ? y + 6 : y, h, canvas)}>
        <Shadow />
        <PixelSprite canvas={canvas} className={`relative w-full origin-bottom ${struggling ? 'fx-wiggle' : ''}`} />
      </div>
    </>
  )
}

/** L'adversaire du duel, et l'otage près de lui. */
function DuelCast({ duel }: { duel: NonNullable<ReturnType<typeof useDuel.getState>['duel']> }) {
  const { target, phase, outcome, round } = duel
  const won = outcome?.type === 'win'
  const rescue = target.kind === 'rescue'
  return (
    <>
      {/* Chefs et ravisseurs sont bien plus grands que les bandits ; le ravisseur laisse de la place à l'otage. */}
      <div className="absolute" style={at(rescue ? 284 : 274, H - 142, 72)}>
        <Shadow />
        <div className={`relative ${won ? 'fx-fall origin-bottom [--fall-lift:-14%] [--fall-side:1]' : 'fx-walk-in'}`}>
          {/* Touché mais encore debout : il accuse le coup. */}
          <div key={duel.hits} className={phase === 'round' && round === 'hit' ? 'fx-crit' : ''}><Sprite id={target.sprite} className="w-full" /></div>
        </div>
      </div>
      {rescue && <Hostage id={target.allyId} free={won} struggling={phase !== 'over'} />}
    </>
  )
}

/** Pancarte sur le terrain du prochain bâtiment. */
function ForSale({ id }: { id: string }) {
  // Les deux terrains du premier plan sont au bord du cadre : pancarte du côté de la rue.
  const x0 = PLACES[id][0]
  const [x, y] = near(id, Math.abs(x0) > 8 ? -Math.sign(x0) * 1.9 : 0, -1)
  return (
    <div className="theme-light pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center" style={{ left: u(x), top: u(y) }}>
      <span className="whitespace-nowrap border-2 border-[#2a1614] bg-surface px-1.5 font-western text-xs font-bold text-alert">{t('town.forSale')}</span>
      <span className="border-x-2 border-[#2a1614] bg-[#b07c4a]" style={{ width: u(3), height: u(11) }} />
    </div>
  )
}

function Hud() {
  const townName = useGame((s) => s.game.layer1.townName)
  return (
    <div className="paper min-w-52 rounded border-2 border-line shadow-[3px_3px_0_rgba(59,36,22,0.5)] max-sm:min-w-0 max-sm:flex-1">
      <h1 className="bg-bar px-3 py-0.5 text-center font-western tracking-widest text-gold">{townName}</h1>
      <div className="px-3 pb-1.5 pt-1 max-sm:px-1">
        <Counter />
        <BuffBar />
      </div>
    </div>
  )
}

function BanditCard() {
  const game = useGame((s) => s.game)
  const { bandit } = game.run
  const type = banditTypeForLevel(bandit.level)
  const stars = banditStars(bandit.level)
  const ratio = bandit.maxHp.gt(0) ? Math.max(0, Math.min(1, bandit.hp.div(bandit.maxHp).toNumber())) : 0
  const name = `${BANDIT_FIRST_NAMES[bandit.firstNameIndex] ?? 'Pete'} ${BANDIT_NICKNAMES[bandit.nicknameIndex] ?? ''}`.trim()
  return (
    <div className="paper w-64 min-w-0 rounded border-2 border-line px-3 py-1.5 shadow-[3px_3px_0_rgba(59,36,22,0.5)] max-sm:w-auto max-sm:flex-1 max-sm:px-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate font-western font-bold">{name}</span>
        <span className="shrink-0 text-xs font-bold text-alert">
          {t('bandit.level', { level: bandit.level })}
          {stars > 0 && ` ${t('bandit.stars', { stars })}`}
        </span>
      </div>
      <div className="truncate text-xs italic text-accent">{t(`${type.i18nKey}.name`)}</div>
      <div className="mt-1 h-3 w-full overflow-hidden rounded-sm border border-line bg-ink/20">
        <div className="h-full bg-wanted transition-[width] duration-100" style={{ width: `${ratio * 100}%` }} />
      </div>
      <div className="mt-0.5 flex justify-between gap-2 text-[11px]">
        <span className="max-sm:hidden">{t('bandit.hp', { hp: formatNumber(bandit.hp), max: formatNumber(bandit.maxHp) })}</span>
        <span className="font-bold text-good">{t('bandit.bounty', { bounty: formatNumber(bountyFor(game, bandit.level)) })}</span>
      </div>
    </div>
  )
}
