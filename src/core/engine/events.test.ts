import { describe, expect, it } from 'vitest'
import { ALLY_ART } from '../../assets/sprites/allies'
import { isMissing } from '../../assets/sprites'
import { ALLIES, ALLIES_BY_ID, ALLY_MAX_LEVEL } from '../../content/allies'
import { BUFFS, EVENTS, EVENT_TIMING, HEIST } from '../../content/events'
import { lookupForTest } from '../../i18n/lookup.testutil'
import { totalProduction } from '../formulas/buildings'
import { bountyFor, critChance } from '../formulas/combat'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { clickBandit } from './actions'
import { checkKidnappings, kidnap, noticeVisible, rescueReady, rescueRetryMs } from './allies'
import { bossReactionMs, canRescue, heatedReactionMs, rescueReactionMs, rescueRules, resolveBossDuel, resolveRescue } from './duels'
import { advanceEvents, catchEvent, catchTumbleweed, createEvents, eventGain, heistGain, pickEvent, resolveHeist, spawnEvent } from './events'
import { foundTown } from './prestige'
import { tick } from './tick'

const MIN = 60_000
const win = { type: 'win', reactionMs: 300 } as const

/** Partie de 30 min de jeu avec 10 Ranchs (10 $/s). */
function game(edit?: (s: GameState) => void): GameState {
  const state = createInitialState(0, createRng(1))
  state.run.buildings.ranch = 10
  state.permanent.stats.playTimeMs = 30 * MIN
  edit?.(state)
  return state
}

const unarmed = game

describe('contenu', () => {
  it('a des textes et un sprite pour chaque allié', () => {
    expect(ALLIES).toHaveLength(17)
    for (const ally of ALLIES) {
      for (const key of ['name', 'description', 'kidnapper', 'story', 'thanks']) {
        expect(lookupForTest(`${ally.i18nKey}.${key}`), `${ally.id}.${key}`).toBeTypeOf('string')
      }
      expect(ally.thresholds).toHaveLength(ALLY_MAX_LEVEL)
      expect(ally.effect.values).toHaveLength(ALLY_MAX_LEVEL + 1)
      expect(ALLY_ART[ally.id], ally.id).toBeDefined()
    }
  })

  it('a des textes pour chaque événement et bonus', () => {
    for (const e of EVENTS) {
      expect(lookupForTest(`events.${e.id}.name`)).toBeTypeOf('string')
      if (e.effect.type !== 'duel') expect(isMissing(`event.${e.id}`), e.id).toBe(false)
    }
    for (const b of BUFFS) expect(lookupForTest(`buffs.${b.id}`)).toBeTypeOf('string')
  })
})

describe('planificateur d’événements', () => {
  const clock = { gameMs: 1000, realMs: 1000, frequency: 1, visible: true }

  function msUntilEvent(frequency: number, seed: number) {
    const rng = createRng(seed)
    let events = createEvents(rng)
    let ms = 0
    while (!events.active) {
      events = advanceEvents(events, { ...clock, frequency }, rng)
      ms += 1000
    }
    return ms
  }

  it('fait apparaître un événement entre 3 et 8 min, plus vite avec la Ceinture', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const ms = msUntilEvent(1, seed)
      expect(ms).toBeGreaterThanOrEqual(3 * MIN)
      expect(ms).toBeLessThanOrEqual(8 * MIN + 1000)
      expect(msUntilEvent(2, seed)).toBeLessThanOrEqual(ms / 2 + 1000)
    }
  })

  it('retire un événement ignoré après 12 s', () => {
    const rng = createRng(1)
    let events = spawnEvent(createEvents(rng), 'elixir', rng)
    events = advanceEvents(events, { ...clock, realMs: EVENT_TIMING.visibleMs - 1 }, rng)
    expect(events.active).not.toBeNull()
    events = advanceEvents(events, clock, rng)
    expect(events.active).toBeNull()
    expect(events.nextEventMs).toBeGreaterThanOrEqual(3 * MIN)
  })

  it('onglet masqué : rien n’apparaît, puis l’événement attend le retour du joueur', () => {
    const rng = createRng(1)
    let events = advanceEvents(createEvents(rng), { ...clock, gameMs: 60 * MIN, visible: false }, rng)
    expect(events.active).toBeNull()
    events = advanceEvents(events, clock, rng)
    expect(events.active).not.toBeNull()
  })

  it('respecte les poids', () => {
    const rng = createRng(5)
    const counts: Record<string, number> = {}
    for (let i = 0; i < 20_000; i++) {
      const { id } = pickEvent(rng)
      counts[id] = (counts[id] ?? 0) + 1
    }
    for (const e of EVENTS) expect(counts[e.id] / 200, e.id).toBeCloseTo(e.weight, -0.5)
  })
})

describe('effets des événements', () => {
  it('Diligence dorée : 4 min de production, crédités une fois', () => {
    const { state, gain } = catchEvent(game(), 'goldenCoach')
    expect(gain!.toNumber()).toBeCloseTo(2400)
    expect(state.run.dollars.toNumber()).toBeCloseTo(2400)
    expect(state.run.stats.earnedFromEvents.toNumber()).toBeCloseTo(2400)
    expect(state.permanent.stats.eventsCaught).toBe(1)
  })

  it('le gain vaut au moins 300 primes en début de partie', () => {
    const { gain } = catchEvent(createInitialState(0, createRng(1)), 'goldenCoach')
    expect(gain!.toNumber()).toBe(450) // 300 × 1,5 $
  })

  it('les bonus temporaires ne gonflent pas les gains d’événements', () => {
    const buffed = catchEvent(catchEvent(game(), 'giantNugget').state, 'wantedPoster').state
    expect(eventGain(buffed, { productionSeconds: 600, bounties: 30 }).toNumber()).toBeCloseTo(6000)
  })

  it('Pépite × Élixir se multiplient ; deux Pépites se rallongent', () => {
    let state = catchEvent(game(), 'giantNugget').state
    expect(totalProduction(state).toNumber()).toBeCloseTo(70)
    state = catchEvent(state, 'elixir').state
    expect(totalProduction(state).toNumber()).toBeCloseTo(140)
    state = catchEvent(state, 'giantNugget').state
    expect(totalProduction(state).toNumber()).toBeCloseTo(140)
    expect(state.run.buffs.goldRush).toBe(154_000)
  })

  it('un grand tick à cheval sur la fin d’un bonus est exact', () => {
    const buffed = catchEvent(game(), 'giantNugget').state
    const jump = tick(buffed, 100_000)
    expect(jump.run.dollars.toNumber()).toBeCloseTo(77 * 70 + 23 * 10)
    let steps = buffed
    for (let i = 0; i < 1000; i++) steps = tick(steps, 100)
    expect(steps.run.dollars.toNumber()).toBeCloseTo(jump.run.dollars.toNumber(), 5)
    expect(jump.run.buffs.goldRush).toBe(0)
  })

  it('Café : ×4 pendant 2 min, entre la Pépite et l’Élixir', () => {
    const { state } = catchEvent(game(), 'coffee')
    expect(state.run.buffs.coffee).toBe(120_000)
    expect(totalProduction(state).toNumber()).toBeCloseTo(totalProduction(game()).toNumber() * 4)
    expect(totalProduction(tick(state, 120_000)).toNumber()).toBeCloseTo(totalProduction(game()).toNumber())
  })

  it('une sauvegarde d’avant le café se charge avec le bonus à zéro', () => {
    const raw = JSON.parse(JSON.stringify(serializeState(game(), 1)))
    delete raw.state.run.buffs.coffee
    const { state } = deserializeSave(raw, 2, createRng(1))
    expect(state.run.buffs.coffee).toBe(0)
    expect(totalProduction(state).toNumber()).toBeGreaterThan(0)
  })

  it('Gâchette folle : 100 % de critiques malgré le plafond', () => {
    expect(critChance(catchEvent(game(), 'whisky').state)).toBe(1)
  })

  it('Avis de recherche : ×25 pendant exactement 50 bandits', () => {
    let state = catchEvent(game(), 'wantedPoster').state
    for (let i = 0; i < 50; i++) {
      const shot = clickBandit(state, () => 0.99, false)
      expect(shot.bounty.toNumber()).toBe(37.5) // 1,5 $ × 25
      state = shot.state
    }
    expect(clickBandit(state, () => 0.99, false).bounty.toNumber()).toBe(1.5)
  })

  it('virevoltant : 15 s de production', () => {
    const { state, gain } = catchTumbleweed(game())
    expect(gain.toNumber()).toBeCloseTo(150)
    expect(state.permanent.stats.tumbleweedsCaught).toBe(1)
    expect(state.permanent.stats.eventsCaught).toBe(0)
  })
})

describe('chef de gang', () => {
  it('tire de plus en plus vite, jusqu’à 300 ms, jamais injouable', () => {
    expect(bossReactionMs(game())).toBe(600)
    expect(bossReactionMs(game((s) => (s.permanent.stats.bossDuelsWon = 5)))).toBe(500)
    expect(bossReactionMs(game((s) => (s.permanent.stats.bossDuelsWon = 99)))).toBe(300)
  })

  it('victoire : 15 min de production ; défaite : rien', () => {
    const won = resolveBossDuel(game(), win)
    expect(won.gain.toNumber()).toBeCloseTo(9_000)
    expect(won.state.permanent.stats).toMatchObject({ duelsWon: 1, bossDuelsWon: 1, bestReactionMs: 300 })
    const lost = resolveBossDuel(game(), { type: 'falseStart' })
    expect(lost.state.run.dollars.toNumber()).toBe(0)
    expect(lost.state.permanent.stats).toMatchObject({ duelsLost: 1, duelsFalseStarts: 1, bossDuelsWon: 0 })
  })
})

describe('enlèvements et sauvetages', () => {
  /** Armé pour tous les ravisseurs. */
  const game = (edit?: (s: GameState) => void) =>
    unarmed((s) => {
      s.run.equipment.revolver = 5
      edit?.(s)
    })
  const ranches = (n: number) => game((s) => (s.run.buildings.ranch = n))

  it('40 Ranchs → Rosie est enlevée, une seule fois', () => {
    expect(checkKidnappings(ranches(39)).kidnapped).toEqual([])
    const { state, kidnapped } = checkKidnappings(ranches(40))
    expect(kidnapped).toEqual(['rosieLasso'])
    const again = checkKidnappings(state)
    expect(again.kidnapped).toEqual([])
    expect(again.state).toBe(state)
  })

  it('dès que les conditions affichées sont remplies, même en début de partie', () => {
    const early = ranches(200)
    early.permanent.stats.playTimeMs = MIN
    expect(checkKidnappings(early).kidnapped).toContain('rosieLasso')
  })

  it('victoire : niveau 1 et production du bâtiment ×2, sans argent', () => {
    const before = checkKidnappings(ranches(40)).state
    const after = resolveRescue(before, 'rosieLasso', win)
    expect(after.permanent.allies.rosieLasso.level).toBe(1)
    expect(totalProduction(after).toNumber()).toBeCloseTo(totalProduction(before).toNumber() * 2)
    expect(after.run.dollars.toNumber()).toBe(0)
    expect(after.permanent.stats).toMatchObject({ rescues: 1, flawlessRescues: 1, duelsWon: 1, bossDuelsWon: 0 })
  })

  it('un seul sauvetage par ville, et rien à l’arrivée dans la suivante : il faut y atteindre le seuil suivant', () => {
    const [, second] = ALLIES_BY_ID.rosieLasso.thresholds
    const rich = ranches(500)
    rich.permanent.stats.totalEarned = new Decimal(1e13)
    const rescued = resolveRescue(checkKidnappings(rich).state, 'rosieLasso', win)
    expect(checkKidnappings(rescued)).toEqual({ state: rescued, kidnapped: [] })

    const arrival = foundTown(rescued, 0, createRng(2))
    arrival.run.equipment.revolver = 5
    expect(checkKidnappings(arrival).kidnapped).toEqual([])
    const withRanches = (n: number) => ({ ...arrival, run: { ...arrival.run, buildings: { ...arrival.run.buildings, ranch: n } } })
    expect(checkKidnappings(withRanches(second - 1)).kidnapped).toEqual([])
    const { state, kidnapped } = checkKidnappings(withRanches(second))
    expect(kidnapped).toEqual(['rosieLasso'])
    expect(resolveRescue(state, 'rosieLasso', win).permanent.allies.rosieLasso.level).toBe(2)
  })

  it('alliés globaux : plusieurs sauvetages dans la même ville, le compteur repart à chaque fois', () => {
    const [first, second] = ALLIES_BY_ID.gunsmith.thresholds
    const withKills = (from: GameState, extra: number): GameState => ({
      ...from,
      permanent: { ...from.permanent, stats: { ...from.permanent.stats, kills: from.permanent.stats.kills + extra } },
    })
    // Même très en avance sur le seuil, pas de second enlèvement dans la foulée.
    const saved = resolveRescue(checkKidnappings(withKills(game(), first * 50)).state, 'gunsmith', win)
    expect(checkKidnappings(saved).kidnapped).toEqual([])
    expect(checkKidnappings(withKills(saved, second - 1)).kidnapped).toEqual([])
    const again = checkKidnappings(withKills(saved, second))
    expect(again.kidnapped).toEqual(['gunsmith'])
    expect(resolveRescue(again.state, 'gunsmith', win).permanent.allies.gunsmith.level).toBe(2)

    // Le compteur suit le joueur d'une ville à l'autre.
    const halfway = withKills(saved, second - 1)
    halfway.permanent.stats.totalEarned = new Decimal(1e13)
    const arrival = foundTown(halfway, 0, createRng(3))
    arrival.run.equipment.revolver = 5
    expect(checkKidnappings(arrival).kidnapped).toEqual([])
    expect(checkKidnappings(withKills(arrival, 1)).kidnapped).toEqual(['gunsmith'])
  })

  it('Maire : deux sauvetages possibles dans la même ville', () => {
    const [first, second] = ALLIES_BY_ID.mayor.thresholds
    const town = (from: GameState, n: number): GameState => ({ ...from, run: { ...from.run, buildings: { ...from.run.buildings, ranch: n } } })
    const saved = resolveRescue(checkKidnappings(town(game(), first)).state, 'mayor', win)
    expect(checkKidnappings(saved).state.permanent.allies.mayor.notice).toBe(0)
    expect(checkKidnappings(town(saved, second)).kidnapped).toContain('mayor')
  })

  it('un avis pas encore réglé suit dans la ville suivante', () => {
    const state = checkKidnappings(ranches(40)).state
    state.permanent.stats.totalEarned = new Decimal(1e13)
    expect(noticeVisible(foundTown(state, 0, createRng(2)), 'rosieLasso')).toBe(true)
  })

  it('les seuils montent à chaque niveau', () => {
    for (const { id, thresholds } of ALLIES) {
      expect([...thresholds].sort((a, b) => a - b), id).toEqual(thresholds)
      expect(new Set(thresholds).size, id).toBe(thresholds.length)
    }
  })

  it('défaite : 60 s d’attente et un ravisseur plus lent, plafonné à 700 ms', () => {
    let state = checkKidnappings(ranches(40)).state
    expect(rescueReactionMs(state, 'rosieLasso')).toBe(440)
    state = resolveRescue(state, 'rosieLasso', { type: 'lose' })
    expect(rescueReactionMs(state, 'rosieLasso')).toBe(465)
    expect(rescueRetryMs(state, 'rosieLasso')).toBe(60_000)
    expect(resolveRescue(state, 'rosieLasso', win)).toBe(state)
    state = tick(state, 60_000)
    expect(canRescue(state, 'rosieLasso')).toBe(true)
    const saved = resolveRescue(state, 'rosieLasso', win)
    expect(saved.permanent.stats).toMatchObject({ rescues: 1, flawlessRescues: 0, rescueDefeats: 1 })
    state.permanent.allies.rosieLasso.defeats = 50
    expect(rescueReactionMs(state, 'rosieLasso')).toBe(700)
  })

  it('le ravisseur est plus rapide à chaque niveau : 440 → 360 ms', () => {
    const speeds = [0, 1, 2, 3, 4].map((level) => {
      const state = game((s) => (s.permanent.allies.mayor.level = level))
      return rescueReactionMs(kidnap(state, 'mayor'), 'mayor')
    })
    expect(speeds).toEqual([440, 420, 400, 380, 360])
  })

  it('pas d’enlèvement sans le Revolver du bon niveau', () => {
    const at = (level: number, revolver: number) =>
      game((s) => {
        s.run.buildings.ranch = 500
        s.run.equipment.revolver = revolver
        for (const ally of ALLIES) s.permanent.allies[ally.id].level = level
      })
    expect(checkKidnappings(at(0, 0)).kidnapped).toEqual([])
    expect(checkKidnappings(at(0, 1)).kidnapped).toContain('rosieLasso')
    expect(checkKidnappings(at(3, 3)).kidnapped).toEqual([])
    expect(checkKidnappings(at(3, 4)).kidnapped).toContain('rosieLasso')
  })

  it('un avis apporté d’une autre ville attend le Revolver, sans rien perdre', () => {
    const noticed = checkKidnappings(ranches(40)).state
    noticed.permanent.stats.totalEarned = new Decimal(1e13)
    const arrival = foundTown(noticed, 0, createRng(2))
    expect(noticeVisible(arrival, 'rosieLasso')).toBe(true)
    expect(rescueReady(arrival, 'rosieLasso')).toBe(false)
    expect(resolveRescue(arrival, 'rosieLasso', win)).toBe(arrival)
    arrival.run.equipment.revolver = 1
    expect(canRescue(arrival, 'rosieLasso')).toBe(true)
  })

  it('1 à 5 touches selon le niveau ; Revolver 5 en enlève une, Veste 4 encaisse une balle', () => {
    const rules = (revolver: number, vest: number) =>
      [0, 1, 2, 3, 4].map((level) => {
        const state = game((s) => {
          s.permanent.allies.mayor.level = level
          Object.assign(s.run.equipment, { revolver, vest })
        })
        return rescueRules(kidnap(state, 'mayor'), 'mayor')
      })
    expect(rules(4, 3).map((x) => x.rounds)).toEqual([1, 2, 3, 4, 5])
    expect(rules(5, 4).map((x) => x.rounds)).toEqual([1, 1, 2, 3, 4])
    expect(rules(4, 3).every((x) => x.shields === 0)).toBe(true)
    expect(rules(5, 4).every((x) => x.shields === 1)).toBe(true)
  })

  it('le ravisseur accélère à chaque touche, jamais sous 280 ms', () => {
    expect([0, 1, 2, 3].map((hits) => heatedReactionMs(390, hits))).toEqual([390, 380, 370, 360])
    expect(heatedReactionMs(310, 4)).toBe(280)
  })

  it('alliés globaux : renommée, critique, production et primes', () => {
    const base = unarmed()
    const state = unarmed((s) => {
      for (const id of ['gunsmith', 'sharpshooter', 'mayor', 'bountyHunter']) s.permanent.allies[id].level = 5
    })
    expect(critChance(state)).toBeCloseTo(0.12)
    expect(totalProduction(state).toNumber()).toBeCloseTo(totalProduction(base).toNumber() * 5)
    expect(bountyFor(state).toNumber()).toBeCloseTo(1.5 * 14 * 8)
  })
})

describe('sauvegarde', () => {
  it('conserve alliés, avis, bonus et sauvetages de la ville', () => {
    let state = catchEvent(checkKidnappings(game((s) => Object.assign(s.run.buildings, { ranch: 60 }) && (s.run.equipment.revolver = 1))).state, 'elixir').state
    state = checkKidnappings(resolveRescue(state, 'rosieLasso', win)).state
    const { state: loaded } = deserializeSave(JSON.parse(JSON.stringify(serializeState(state, 1))), 2, createRng(1))
    expect(loaded.permanent.allies.rosieLasso).toEqual({ level: 1, notice: 0, defeats: 0, retryAt: 0, base: 0, mythic: 0, slips: 0, stars: 0 })
    expect(loaded.run.rescued.rosieLasso).toBe(1)
    expect(loaded.run.buffs.elixir).toBe(300_000)
  })

  it('charge une sauvegarde de l’étape 4 (sans alliés ni bonus)', () => {
    const old = JSON.parse(JSON.stringify(serializeState(game(), 1)))
    delete old.state.permanent.allies
    delete old.state.run.buffs
    delete old.state.run.rescued
    delete old.state.run.stats.earnedFromEvents
    const { state } = deserializeSave(old, 2, createRng(1))
    expect(state.permanent.allies.mayor.level).toBe(0)
    expect(totalProduction(tick(state, 1000)).toNumber()).toBeCloseTo(10)
  })
})

describe('attaque du train (GDD §9.10)', () => {
  it('chaque sac rapporte autant : plus on clique, plus on gagne', () => {
    const state = game()
    expect(heistGain(state, 0).toNumber()).toBe(0)
    expect(heistGain(state, 60).div(heistGain(state, 20)).toNumber()).toBeCloseTo(3)
    // 10 $/s, ou des primes si elles valent plus
    expect(heistGain(state, 1).toNumber()).toBeCloseTo(eventGain(state, HEIST.bag).toNumber())
  })

  it('encaisse, compte le train et garde le record', () => {
    const first = resolveHeist(game(), 40)
    expect(first.record).toBe(true)
    expect(first.state.run.dollars.toNumber()).toBeCloseTo(first.gain.toNumber())
    expect(first.state.run.stats.earnedFromEvents.toNumber()).toBeCloseTo(first.gain.toNumber())
    const second = resolveHeist(first.state, 25)
    expect(second.record).toBe(false)
    expect(second.state.permanent.stats).toMatchObject({ trainsRobbed: 2, bestHeist: 40 })
  })

  it('un joueur type gagne plus qu\'avec la diligence, et moins qu\'à un duel', () => {
    const state = game((s) => void (s.run.buildings.saloon = 50))
    const coach = catchEvent(state, 'goldenCoach').gain!
    // De 68 à 112 sacs en 15 s
    expect(heistGain(state, 68).gt(coach)).toBe(true)
    expect(heistGain(state, 112).lt(eventGain(state, { productionSeconds: 900, bounties: 2_000 }))).toBe(true)
  })

  it('une ancienne sauvegarde sans ces compteurs repart de zéro', () => {
    const old = JSON.parse(JSON.stringify(serializeState(game(), 1)))
    delete old.state.permanent.stats.trainsRobbed
    delete old.state.permanent.stats.bestHeist
    const loaded = deserializeSave(old, 2, createRng(1))
    expect(loaded.state.permanent.stats).toMatchObject({ trainsRobbed: 0, bestHeist: 0 })
  })
})
