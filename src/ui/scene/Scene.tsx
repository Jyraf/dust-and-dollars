import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react'
import { play } from '../../audio/sound'
import { getBandit, Sprite } from '../../assets/sprites'
import { H, moodOf, near, W } from '../../assets/street/scene'
import { PLACES } from '../../assets/street/buildings'
import { figure, hostagePost, tiedFigure } from '../../assets/street/figures'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { isAlone, LEGEND, LEGENDS } from '../../content/line'
import { banditStars, banditTypeForLevel, BANDIT_FIRST_NAMES, BANDIT_NICKNAMES } from '../../content/bandits'
import { BUILDINGS } from '../../content/buildings'
import { isForSale, visualTier } from '../../core/formulas/buildings'
import { LawSign } from '../panels/GovernorPanel'
import { shotsPay } from '../../core/formulas/territory'
import { bountyFor, shotProduction, shotShare } from '../../core/formulas/combat'
import { goldenGain } from '../../core/engine/actions'
import { tutorialStep } from '../../core/engine/tutorial'
import { companionLevel } from '../../core/engine/companions'
import { Decimal } from '../../core/numbers/decimal'
import { formatDecimal, formatNumber } from '../../core/numbers/format'
import { t, tList } from '../../i18n'
import { useDuel, type Duel } from '../../store/duelStore'
import { useHeist } from '../../store/heistStore'
import { raidEnemy } from '../../content/raid'
import { useRaid } from '../../store/raidStore'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'
import { useNight } from '../../store/daylight'
import { useEffectsLayer } from '../effects/useEffectsLayer'
import { HITCH } from '../../assets/sprites/horse'
import { Bandit, Fallen, fallOf, HAT_READY_MS, type BanditLook, type Fall } from './Bandit'
import { Billy } from './Billy'
import { FoeSprite } from './FoeSprite'
import { HitchedHorse } from './HitchedHorse'
import { BuffBar } from './BuffBar'
import { Companion } from './Companion'
import { Snow } from './Snow'
import { Counter } from './Counter'
import { HeistGang, HeistLoot, HeistTrain } from './HeistCast'
import { Dizzy, RaidBoss, RaidMates } from './RaidCast'
import { ChaseGround, ChaseMates, ChaseTrain, RidingBilly } from './RaidTrain'
import { Labels } from './Labels'
import { GloryButton } from './GloryButton'
import { StreakBar } from './StreakBar'
import { PhoneHud } from '../phone/PhoneHud'
import { usePhone } from '../usePhone'
import { at, COACH_LANE, measureStage, onScreen, panStage, stageBox, standing, u, type View } from './stage'
import { duskTint, StreetView } from './StreetView'
import { TownAir, TownLife } from './TownLife'
import { Townsfolk } from './Townsfolk'
import { useTutorialTarget } from '../tutorial/Tutorial'
import { LAIRS, useLair, useStreet, type Lair } from './useStreet'
import { Built, WorkSite } from './WorkSite'

/** Hauteur du ciel ajouté : jusqu'au haut de la rue, même quand elle occupe moins de la moitié de l'écran. */
const SKY = `max(50%, 100% - ${H} * var(--px) + 2px)`

const lairOf = (number: number): Lair => (raidEnemy(number) === 'train' ? 'prairie' : 'hideout')

/** Rue vide : toujours le même objet, pour ne rien redessiner à chaque tir. */
const NOTHING: Record<string, number> = {}

/** Poste d'attache du cheval, sur le bord gauche de la rue : coin gauche et pieds. */
const HITCH_PLACE = { x: 35, y: H - 50 }

/** Où se tient le bandit : milieu et pieds. */
const [BANDIT_X, BANDIT_FEET] = [309, H - 52]

/** Sur grand écran, presque toute la rue. Sur téléphone, un plan serré sur l'action : on fait glisser la rue pour voir le reste. */
const WIDE_VIEW: View = { visible: 440, focus: W / 2 }
const PHONE_VIEWS = { street: { visible: 240, focus: 256 }, duel: { visible: 236, focus: 274 }, legend: { visible: 270, focus: 314 }, heist: { visible: 300, focus: 294 }, siege: { visible: 300, focus: 328 }, chase: { visible: 324, focus: 296 } } satisfies Record<string, View>
/** Sans y toucher pendant ce temps, la rue revient sur Billy. */
const PAN_BACK_MS = 2_500

/** Le doigt qui glisse déplace la rue de côté. */
function useStreetDrag(box: RefObject<HTMLDivElement | null>, enabled: boolean, camera: View) {
  const hold = useRef<{ id: number; x: number; pan: number; moving: boolean } | null>(null)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  if (!enabled) return {}
  const end = (e: PointerEvent) => {
    if (hold.current?.id !== e.pointerId) return
    const el = box.current!, { moving } = hold.current
    hold.current = null
    if (!moving) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      if (hold.current?.moving) return
      delete el.dataset.drag
      panStage(el, (W / 2 - camera.focus) * stageBox.px)
    }, PAN_BACK_MS)
  }
  return {
    onPointerDownCapture: (e: PointerEvent) => { if (e.isPrimary) hold.current = { id: e.pointerId, x: e.clientX, pan: stageBox.pan, moving: false } },
    onPointerMove: (e: PointerEvent) => {
      const held = hold.current
      if (held?.id !== e.pointerId) return
      const by = e.clientX - held.x
      // Un doigt qui tire bouge toujours un peu : il faut un vrai glissement.
      if (!held.moving && Math.abs(by) < 14) return
      held.moving = true
      box.current!.dataset.drag = ''
      panStage(box.current!, held.pan + by)
    },
    onPointerUp: end,
    onPointerCancel: end,
  }
}

/** L'écran de jeu : la rue qui se construit, Billy de dos et son adversaire en face (GDD §14.3). */
export function Scene({ registerShoot }: { registerShoot: (fn: () => void) => void }) {
  const buildings = useGame((s) => s.game.run.buildings)
  const town = useGame((s) => s.game.layer1.townsFounded)
  const scenery = useGame((s) => s.game.permanent.settings.scenery)
  const duel = useDuel((s) => s.duel)
  const heist = useHeist((s) => s.heist)
  const raid = useRaid((s) => s.fighting)
  const raidHits = useRaid((s) => (s.fighting ? s.damage : 0))
  const tiers = useMemo(() => Object.fromEntries(BUILDINGS.map((def) => [def.id, visualTier(buildings[def.id] ?? 0)])), [buildings])
  const { shown, pixels: street, works } = useStreet(tiers, town, scenery)
  // Le siège se passe loin de la ville : au repaire des bandits, ou derrière le train.
  const gone = useRaid((s) => s.enteredAt > 0)
  const siege = useRaid((s) => s.fighting || s.known)
  const number = useRaid((s) => s.raid?.number ?? 1), lair = lairOf(number), far = useLair(lair, lairOf(number + 1), siege)
  const chase = raid && lair === 'prairie'
  const pixels = raid ? far : street
  const next = useGame((s) => BUILDINGS.find((def) => !tiers[def.id] && isForSale(s.game, def))?.id)
  const visible = shown?.tiers ?? NOTHING
  const mood = moodOf(raid ? LAIRS[lair] : shown ?? { mood: town, scenery })

  const night = useNight()
  const aimed = useTutorialTarget('bandit')
  const coached = useGame((s) => tutorialStep(s.game) !== null)
  const glory = useGame((s) => s.game.run.buffs.glory > 0)
  const { layer, floatText, dropBills, puff } = useEffectsLayer()
  const box = useRef<HTMLDivElement>(null)
  const phone = usePhone()
  const view: keyof typeof PHONE_VIEWS = chase ? 'chase' : raid ? 'siege' : heist ? 'heist' : duel?.target.kind === 'legend' ? 'legend' : duel ? 'duel' : 'street'
  const camera = phone ? PHONE_VIEWS[view] : WIDE_VIEW
  useLayoutEffect(() => {
    const el = box.current!, measure = () => measureStage(el, camera), observer = new ResizeObserver(measure)
    measure()
    observer.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [camera])
  const drag = useStreetDrag(box, phone && view === 'street', camera)
  const target = useRef<HTMLButtonElement>(null)
  const shoot = useGame((s) => s.shoot)
  const type = useGame((s) => banditTypeForLevel(s.game.run.bandit.level).id)
  const first = useGame((s) => s.game.run.bandit.firstNameIndex)
  const nick = useGame((s) => s.game.run.bandit.nicknameIndex)
  const golden = useGame((s) => s.game.run.bandit.golden)
  const bandit = getBandit(type, first, nick, golden)
  const tall = bandit.height
  const look = useMemo<BanditLook>(() => ({ type, first, nick, golden }), [type, first, nick, golden])
  const [hitKey, setHitKey] = useState(0)
  const [steps, setSteps] = useState(0)
  /** Les derniers bandits abattus, qui s'envolent pendant que le suivant est déjà là. */
  const [fallen, setFallen] = useState<readonly Fall[]>([])
  const lastFall = useRef(-Infinity)
  const [startled, setStartled] = useState(0)
  const falls = useRef(0)
  const lastCry = useRef(-Infinity)

  const fire = useCallback(
    (clientX?: number, clientY?: number) => {
      const result = shoot()
      // Au clavier ou en cliquant à côté, les effets partent de la tête du bandit.
      const head = onScreen(BANDIT_X, BANDIT_FEET - tall * 0.75), middle = head.x
      const x = clientX === undefined ? middle : clientX - stageBox.left
      const y = clientY === undefined ? head.y : clientY - stageBox.top
      setHitKey((k) => k + 1)
      // Les critiques peuvent s'enchaîner : un seul cri à la fois.
      if (result.crit && !result.golden && !result.blast && performance.now() - lastCry.current > 900) {
        lastCry.current = performance.now()
        const lines = tList('bandit.crit')
        floatText(Math.min(middle, stageBox.width - 130), y - 40, lines[Math.floor(Math.random() * lines.length)], 'crit')
      }
      if (result.golden) {
        play('coins')
        floatText(Math.min(middle, stageBox.width - 130), y - 40, t('bandit.goldenHit'), 'jackpot')
      }
      if (result.chest) floatText(Math.min(middle, stageBox.width - 130), y - 70, t('bandit.chest'), 'jackpot')
      if (result.silver) floatText(Math.min(middle, stageBox.width - 130), y - 70, t('bandit.silver'), 'jackpot')
      if (result.power) floatText(Math.min(middle, stageBox.width - 130), y - 95, t(`mythicAllies.shot.${result.power}`), 'jackpot')
      if (result.volley > 1) {
        for (const ms of [70, 140]) window.setTimeout(() => play('shot'), ms)
        floatText(Math.min(middle, stageBox.width - 130), y - 95, t('forge.volley', { count: result.volley }), 'jackpot')
      }
      if (result.power === 'chain') {
        play('built')
        puff(x - 30, y + 24)
        puff(x + 30, y + 24)
      }
      if (result.blast) {
        play('built')
        floatText(Math.min(middle, stageBox.width - 130), y - 40, t('bandit.blast'), 'crit')
        puff(x, y + 30)
        puff(x - 24, y + 10)
        puff(x + 24, y + 10)
      }
      if (result.bounty.gt(0)) floatText(x + (Math.random() - 0.5) * 40, y, `+${formatNumber(result.bounty)} $`, result.crit || result.golden || result.blast ? 'jackpot' : 'money')
      // Un bandit tombe à chaque tir : peu de billets, sauf sur un critique (GDD §14.4).
      const size = Math.floor(result.bounty.max(1).log10())
      if (result.bounty.gt(0)) dropBills(x, y, result.golden ? 14 : result.crit ? Math.min(8, 4 + Math.floor(size / 3)) : Math.min(3, 1 + Math.floor(size / 4)))
      const now = performance.now()
      const fall = fallOf(falls.current++, look, now - lastFall.current > HAT_READY_MS, !!result.blast || result.power === 'chain')
      // Le premier coup de feu après un moment de calme fait sursauter la rue
      if (now - lastFall.current > 8_000) setStartled((n) => n + 1)
      lastFall.current = now
      // Une rafale en couche plusieurs
      const more = Array.from({ length: result.volley > 1 || result.power === 'chain' ? 2 : 0 }, () => fallOf(falls.current++, look, false))
      setFallen((list) => [...list, ...more, fall].slice(-3))
    },
    [shoot, floatText, dropBills, puff, look, tall],
  )
  // Le compagnon a touché : le bandit tombe (et ses voisins avec, sous les sabots du buffle).
  const shot = useGame((s) => s.companionShot)
  const find = useGame((s) => s.companionFind)
  const haul = useRef({ gain: new Decimal(0), crit: false, at: 0 })
  const facing = useRef(look)
  const seen = useRef({ shot: shot?.key, find: find?.key })
  useEffect(() => {
    if (!shot || seen.current.shot === shot.key) return
    seen.current.shot = shot.key
    if (!target.current) return
    const place = onScreen(BANDIT_X, BANDIT_FEET - 60)
    const crowd = shot.crowd ? 3 : 1
    // Le bandit en or reste debout : il est pour Billy.
    if (useGame.getState().game.run.bandit.golden) return
    const victims = Array.from({ length: crowd }, () => fallOf(falls.current++, facing.current, false))
    setFallen((list) => [...list, ...victims].slice(-3))
    setSteps((k) => k + 1)
    // Il peut tirer plusieurs fois par seconde : ses gains sont affichés groupés.
    const pot = haul.current
    pot.gain = pot.gain.add(shot.gain ?? 0)
    pot.crit ||= shot.crit
    if (performance.now() - pot.at < 900) return
    floatText(place.x + 30, place.y, `+${formatNumber(pot.gain)} $`, pot.crit ? 'jackpot' : 'money')
    dropBills(place.x, place.y, pot.crit ? 4 : 1)
    haul.current = { gain: new Decimal(0), crit: false, at: performance.now() }
  }, [shot])
  useEffect(() => {
    if (!find || seen.current.find === find.key) return
    seen.current.find = find.key
    const place = { x: stageBox.width / 2, y: stageBox.height * 0.72 }
    const x = place.x - stageBox.width * 0.16
    floatText(x, place.y - 24, find.kind === 'level' ? t('companions.levelUp', { level: companionLevel(useGame.getState().game) }) : t(`companions.${find.kind}`), 'crit')
    puff(x, place.y + 20)
    if (!find.gain) return
    floatText(x, place.y, `+${formatNumber(find.gain)} $`, 'money')
    dropBills(x, place.y, 4)
  }, [find])
  // Un allié mythique vient d'agir tout seul.
  const news = useGame((s) => s.powerNews), told = useRef(news?.key)
  useEffect(() => {
    if (!news || told.current === news.key) return
    told.current = news.key
    const x = stageBox.width * 0.3, y = stageBox.height * 0.6
    if (news.kind === 'tune') play('tune')
    if (news.kind !== 'interest') floatText(x, y - 24, t(`mythicAllies.news.${news.kind}`), 'crit')
    if (news.gain) floatText(x, y, `${news.kind === 'interest' ? `${t('mythicAllies.news.interest')} ` : ''}+${formatNumber(news.gain)} $`, 'money')
  }, [news])
  useEffect(() => {
    facing.current = look
  }, [look])

  useEffect(() => {
    if (golden) play('event')
  }, [golden])

  useEffect(() => registerShoot(() => fire()), [registerShoot, fire])

  /** Toute la scène tire (GDD §3) : pas besoin de viser. Les autres boutons gardent leur action. */
  const onPress = (e: PointerEvent) => {
    if (duel || heist || raid || e.button !== 0) return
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
    <div ref={box} {...drag} onPointerDown={onPress} onMouseDown={(e) => e.preventDefault()} className={`absolute inset-0 touch-none select-none overflow-hidden ${duel ? '' : 'cursor-crosshair'}`} style={{ background: `linear-gradient(${mood.sky[0]} 20%, ${mood.sky[6]} 50%, ${mood.sand} 51%)` }}>
      {pixels && <div className="absolute inset-x-0 top-0" style={{ height: SKY, background: mood.sky[0] }} />}
      {pixels && <div className="fx-daylight fx-stars absolute inset-x-0 top-0" style={{ height: SKY, opacity: night }} />}
      {pixels && duskTint(night) > 0 && <div className="fx-daylight absolute inset-x-0 top-0 bg-[#ff8a4a] mix-blend-multiply" style={{ height: SKY, opacity: duskTint(night) }} />}
      <div
        className={`${night > 0 ? 'fx-dusk' : ''} stage absolute bottom-0 left-1/2 ${duel?.phase === 'intro' ? (duel.intro === 'full' ? 'fx-legend-cam' : '') : (duel?.target.kind === 'legend' || duel?.target.kind === 'mythic') && duel.hits > 0 ? `fx-legend-quake-${duel.hits % 2}` : ''}`}
        style={{ '--night': night, width: u(W), height: u(H) } as CSSProperties}
      >
        {pixels && <StreetView pixels={pixels} railTier={raid ? 0 : visible.railroad ?? 0} night={night} />}
        {chase && <ChaseGround night={night} />}
        {!raid && <Labels tiers={visible} />}
        {!raid && <TownAir tiers={visible} dark={night > 0.5} />}
        {/* Face à une légende, les passants courent se cacher. */}
        {!raid && <div className={duel?.target.kind === 'legend' || duel?.target.kind === 'mythic' ? 'fx-legend-flee pointer-events-none absolute inset-0' : ''}><Townsfolk tiers={visible} /><TownLife tiers={visible} dark={night > 0.5} town={town} startled={startled} /></div>}
        {/* La diligence dorée roule ici : devant les bâtiments, derrière Billy et le bandit (EventsLayer). */}
        <div id={COACH_LANE} />
        {!raid && works.map((id) => <WorkSite key={id} id={id} />)}
        {!raid && built.map((id) => <Built key={id} id={id} />)}
        {!raid && !duel && next && PLACES[next] && shown && !works.length && <ForSale id={next} />}
        {!raid && <div className="absolute" style={at(446, H - 60, 18)}><Sprite id="deco.cactus" className="w-full" /></div>}
        {heist && <HeistTrain heist={heist} />}
        <Companion layer="back" />
        {!raid && <div className="absolute" style={at(HITCH_PLACE.x, HITCH_PLACE.y - HITCH.height, HITCH.width)}><HitchedHorse /></div>}

        {duel ? (
          <DuelCast duel={duel} />
        ) : heist ? (
          <HeistGang heist={heist} />
        ) : chase ? (
          <ChaseTrain />
        ) : raid ? (
          <RaidBoss />
        ) : (
          <div className="absolute" style={at(BANDIT_X - bandit.width / 2, BANDIT_FEET - bandit.height, bandit.width)}>
            <Shadow />
            {aimed && <span aria-hidden className="fx-point pointer-events-none absolute -top-10 left-1/2 z-10 -translate-x-1/2 text-4xl leading-none text-gold [text-shadow:2px_2px_0_#2a1614]">▼</span>}
            <button
              ref={target}
              type="button"
              className="group relative block w-full cursor-crosshair outline-none"
              aria-label={t('bandit.hint')}
            >
              {fallen.map((fall) => <Fallen key={fall.key} fall={fall} onDone={() => setFallen((list) => list.filter((f) => f.key !== fall.key))} />)}
              <Bandit key={`${hitKey}-${steps}`} look={look} turn={hitKey + steps} />
            </button>
          </div>
        )}
        {chase ? <ChaseMates /> : <RaidMates />}
        <Companion layer="front" />
        {chase ? <RidingBilly shots={hitKey + raidHits} /> : <div className="absolute" style={at(190, H - 88, 42)}>
          <Shadow />
          <div className={lost ? 'fx-fall origin-bottom [--fall-lift:-14%] [--fall-side:1]' : ''}><Billy shots={duel ? (duel.hits ? hitKey + duel.hits : 0) : hitKey + (heist?.bags ?? 0) + raidHits} calm={!!duel || !!heist || raid} /></div>
          {raid && <Dizzy />}
        </div>}
        {heist && <HeistLoot heist={heist} />}
      </div>
      {/* Il neige sur les Rocheuses, et bien plus fort quand le Trappeur blanc arrive. */}
      {duel?.target.kind === 'legend' && LEGENDS[duel.target.stationId].blink ? <Snow heavy /> : mood.land === 'rockies' && <Snow />}

      {/* Le temps du trajet, à l'aller comme au retour */}
      <div key={raid ? 'siege' : 'town'} aria-hidden className={gone ? 'fx-travel pointer-events-none absolute inset-0 z-[5] bg-[#1c0f10]' : 'hidden'} />

      {/* Compteur à gauche, fiche du bandit à droite */}
      {!duel && !heist && !raid && (phone ? <PhoneHud /> :
        <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex items-start justify-between gap-2">
          <Hud />
          <BanditCard />
        </div>
      )}
      {!raid && !coached && !Object.values(tiers).some(Boolean) && <p className="pointer-events-none absolute inset-x-6 top-[34%] text-center text-lg italic text-paper [text-shadow:1px_1px_0_#2a1614]">{t('town.empty')}</p>}
      {!raid && !phone && <p className="pointer-events-none absolute bottom-2 right-3 z-10 text-right text-xs text-paper [text-shadow:1px_1px_0_#2a1614]">{t('bandit.hint')}</p>}
      {!raid && !phone && <MuteButton />}
      {glory && <div aria-hidden className="fx-glory pointer-events-none absolute inset-0 mix-blend-overlay" />}
      {layer}
    </div>
  )
}

/** Coupe et remet le son (touche M). */
const MuteButton = memo(function MuteButton() {
  const muted = useGame((s) => s.game.permanent.settings.muted)
  const update = useGame((s) => s.updateSettings)
  const label = t(muted ? 'options.unmute' : 'options.mute')
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={muted} onClick={() => update({ muted: !muted })} className="absolute bottom-7 right-3 z-10 rounded border-2 border-line bg-wood/85 p-1.5 hover:brightness-125">
      <Sprite id={muted ? 'ui.muted' : 'ui.sound'} className="w-6" />
    </button>
  )
})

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

/** Les trois images du Mirage : à droite de Billy, et toutes visibles sur un téléphone. */
const IMAGE_PLACES = [{ x: 232, y: H - 142 }, { x: 302, y: H - 142 }, { x: 372, y: H - 142 }] as const

/** Où se tiennent les tireurs d'une légende : celui de la manche, puis ceux qui attendent leur tour. */
const LEGEND_PLACES = [{ x: 274, y: H - 142 }, { x: 330, y: H - 150 }, { x: 372, y: H - 153 }] as const

/**
 * Une légende, seule ou en famille. Elle parle avec ses mains : la pose change, sans aucune animation qui trahirait le bon geste.
 * Toutes les poses sont prêtes d'avance : fabriquer l'image au moment du geste volerait du temps au joueur.
 * La nuit ne l'assombrit pas, ses mains doivent se voir.
 */
function LegendCast({ duel, stationId }: { duel: Duel; stationId: string }) {
  const { phase, outcome, round, hits } = duel
  const { gestures, blink, images, fuse } = LEGENDS[stationId]
  // Ton double change de règle à chaque manche, pas de corps.
  const shooters = isAlone(stationId) ? LEGENDS[stationId].shooters.slice(0, 1) : LEGENDS[stationId].shooters
  const poses = ['', ...gestures.map((g) => `.${g}`), '.draw', '.bare']
  const won = outcome?.type === 'win', last = shooters.length - 1
  const current = Math.min(hits, last)
  const drawn = phase === 'draw' || (phase === 'round' && round === 'shot') || outcome?.type === 'lose'
  if (images) return (
    <>
      {IMAGE_PLACES.slice(0, images.count).map((place, i) => {
        const real = i === (duel.real ?? 1), over = won && !real
        const pose = real && won ? '.bare' : (real && drawn) || i === duel.decoy ? '.draw' : ''
        return (
          <div key={i} className={`absolute ${over || (duel.hidden && !won) ? 'invisible' : ''}`} style={at(place.x, place.y, 72)}>
            {/* L'ombre du vrai doit se voir de jour comme de nuit ; les autres n'ont qu'un reflet pâle. */}
            <span className={`absolute rounded-[50%] ${real ? 'bottom-[-7%] left-[-6%] h-[15%] w-[112%] bg-[#0c0410]/90' : 'bottom-[-3%] left-[8%] h-[6%] w-[84%] bg-white/40'}`} />
            <div className={`relative ${real && won ? 'fx-fall origin-bottom [--fall-lift:-14%] [--fall-side:1] fx-legend-fall' : phase === 'intro' && duel.intro === 'full' ? 'fx-legend-in' : ''}`}>
              <div key={hits} className={`relative ${real && phase === 'round' && round === 'hit' ? 'fx-crit' : ''}`} style={{ '--night': 0 } as CSSProperties}>
                {poses.map((p) => <div key={p} data-pose={p} className={`${p ? 'absolute inset-0' : ''} ${p === pose ? '' : 'opacity-0'}`}><Sprite id={`legend.${stationId}${p}`} className="w-full" /></div>)}
              </div>
            </div>
            {real && won && <div className="fx-legend-hat pointer-events-none absolute inset-x-0 top-0"><Sprite id={`legend.${stationId}.hatOnly`} className="w-full" /></div>}
          </div>
        )
      })}
      <div className={`pointer-events-none absolute z-10 grid grid-cols-3 ${duel.hidden && !won ? '' : 'invisible'}`} style={at(IMAGE_PLACES[0].x - 14, H - 152, 240)}>{IMAGE_PLACES.map(({ x }) => <Sprite key={x} id="fx.gust" className="w-full" />)}</div>
    </>
  )
  // Ceux qui attendent sont dessinés d'abord : derrière.
  return (
    <>
      {[...shooters.entries()].reverse().map(([i, { sprite }]) => {
        const turn = last ? i === current : true, place = LEGEND_PLACES[Math.max(0, i - current)]
        const pose = turn && won ? '.bare' : fuse && (phase === 'waiting' || phase === 'draw') ? '.lit' : turn && duel.gesture ? `.${duel.gesture}` : turn && drawn ? '.draw' : ''
        // Un frère touché s'envole ; le dernier a droit à la chute au ralenti.
        const out = i < current
        return (
          <div key={sprite} className="fx-legend-shift absolute" style={at(place.x, place.y, 72)}>
            {!out && !duel.hidden && <Shadow />}
            <div className={`relative ${out ? 'fx-legend-out' : turn && won ? 'fx-fall origin-bottom [--fall-lift:-14%] [--fall-side:1] fx-legend-fall' : phase === 'intro' && duel.intro === 'full' ? 'fx-legend-in' : ''}`}>
              {/* Touché mais encore debout : il accuse le coup. */}
              <div key={last ? 0 : hits} className={`relative ${!last && phase === 'round' && round === 'hit' ? 'fx-crit' : ''}`} style={{ '--night': 0, visibility: duel.hidden ? 'hidden' : undefined } as CSSProperties}>
                {poses.map((p) => <div key={p} data-pose={p} className={`${p ? 'absolute inset-0' : ''} ${p === pose ? '' : 'opacity-0'}`}><FoeSprite id={sprite + p} className="w-full" /></div>)}
              </div>
            </div>
            {turn && won && <div className="fx-legend-hat pointer-events-none absolute inset-x-0 top-0"><FoeSprite id={`${sprite}.hatOnly`} className="w-full" /></div>}
          </div>
        )
      })}
      {/* La bourrasque qui le cache : elle se dissipe d'un coup, comme il réapparaît. */}
      {blink && <div className={`fx-legend-gust pointer-events-none absolute z-10 ${duel.hidden ? '' : 'invisible'}`} style={at(236, H - 158, 148)}><Sprite id="fx.gust" className="w-full" /></div>}
    </>
  )
}

/** L'adversaire du duel, et l'otage près de lui. */
function DuelCast({ duel }: { duel: Duel }) {
  const { target, phase, outcome, round } = duel
  const won = outcome?.type === 'win'
  const rescue = target.kind === 'rescue' || target.kind === 'mythic'
  return (
    <>
      {/* Chefs et ravisseurs sont bien plus grands que les bandits ; le ravisseur laisse de la place à l'otage. */}
      {target.kind === 'legend' ? <LegendCast duel={duel} stationId={target.stationId} /> : (
      <div className="absolute" style={at(rescue ? 284 : 274, H - 142, 72)}>
        <Shadow />
        <div className={`relative ${won ? `fx-fall origin-bottom [--fall-lift:-14%] [--fall-side:1] ${target.kind === 'mythic' ? 'fx-legend-fall' : ''}` : phase === 'intro' && duel.intro === 'full' ? 'fx-legend-in' : target.kind === 'mythic' ? '' : 'fx-walk-in'}`}>
          {/* Touché mais encore debout : il accuse le coup. */}
          <div key={duel.hits} className={phase === 'round' && round === 'hit' ? 'fx-crit' : ''}>
            <Sprite id={target.sprite} className="w-full" />
          </div>
        </div>
      </div>
      )}
      {phase === 'intro' && duel.intro === 'full' && <div className="fx-cross absolute z-10" style={{ top: '80%', width: u(20), animationDuration: `${LEGEND.intro.sunMs + 900}ms` }}><Sprite id="fx.tumbleweed" className="fx-tumble w-full" /></div>}
      {rescue && <Hostage id={target.allyId} free={won && target.kind === 'rescue'} struggling={phase !== 'over'} />}
    </>
  )
}

/** Pancarte sur le terrain du prochain bâtiment. */
const ForSale = memo(function ForSale({ id }: { id: string }) {
  // Les deux terrains du premier plan sont au bord du cadre : pancarte du côté de la rue.
  const x0 = PLACES[id][0]
  const [x, y] = near(id, Math.abs(x0) > 8 ? -Math.sign(x0) * 1.9 : 0, -1)
  return (
    <div className="theme-light pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center" style={{ left: u(x), top: u(y) }}>
      <span className="whitespace-nowrap border-2 border-[#2a1614] bg-surface px-1.5 font-western text-xs font-bold text-alert">{t('town.forSale')}</span>
      <span className="border-x-2 border-[#2a1614] bg-[#b07c4a]" style={{ width: u(3), height: u(11) }} />
    </div>
  )
})

const Hud = memo(function Hud() {
  const townName = useGame((s) => s.game.layer1.townName)
  return (
    <div className="paper ui-tip ui-hud min-w-52 rounded border-2 border-line shadow-[3px_3px_0_rgba(59,36,22,0.5)]">
      <h1 className="ui-plate bg-bar px-3 py-0.5 text-center font-western tracking-widest text-gold">{townName}</h1>
      <div className="px-3 pb-1.5 pt-1">
        <Counter />
        <StreakBar />
        <GloryButton />
        <BuffBar />
        <LawSign className="mt-1 border-t border-line/30 pt-1" />
      </div>
    </div>
  )
})

const BanditCard = memo(function BanditCard() {
  // Un nouveau bandit s'affiche tout de suite ; sa prime suit la production, deux fois par seconde.
  const bandit = useGame((s) => s.game.run.bandit)
  useCalmGame()
  const { game } = useGame.getState()
  const type = banditTypeForLevel(bandit.level)
  const stars = banditStars(bandit.level)
  const share = shotProduction(game)
  const name = `${BANDIT_FIRST_NAMES[bandit.firstNameIndex] ?? 'Pete'} ${BANDIT_NICKNAMES[bandit.nicknameIndex] ?? ''}`.trim()
  return (
    <div className="paper ui-tip ui-hud w-64 min-w-0 rounded border-2 border-line px-3 py-1.5 shadow-[3px_3px_0_rgba(59,36,22,0.5)]">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate font-western font-bold">{name}</span>
        <span className="shrink-0 text-xs font-bold text-alert">
          {t('bandit.level', { level: bandit.level })}
          {stars > 0 && ` ${t('bandit.stars', { stars })}`}
        </span>
      </div>
      <div className={`truncate text-xs italic ${bandit.golden ? 'font-bold text-coin' : 'text-accent'}`}>{t(bandit.golden ? 'bandit.golden' : `${type.i18nKey}.name`)}</div>
      <div className="mt-0.5 truncate font-bold text-good">{shotsPay(game) ? t('bandit.bounty', { bounty: formatNumber(bountyFor(game)) }) : t('governor.noBounty')}</div>
      {share.gte(0.1) && shotsPay(game) && <div className="truncate text-[11px] font-bold text-good">{bandit.golden ? t('bandit.lot', { value: formatNumber(goldenGain(game)) }) : t('bandit.share', { value: formatNumber(share), percent: formatDecimal(shotShare(game) * 100, 1) })}</div>}
    </div>
  )
})
