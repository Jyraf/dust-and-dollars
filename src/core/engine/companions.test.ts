import { describe, expect, it } from 'vitest'
import { isMissing } from '../../assets/sprites'
import { ALLIES } from '../../content/allies'
import { BOSSES } from '../../content/bosses'
import { BALANCE } from '../../content/balance'
import { COMPANION, COMPANION_MAX_LEVEL, COMPANIONS, COMPANIONS_BY_ID } from '../../content/companions'
import { lookupForTest } from '../../i18n/lookup.testutil'
import { bountyFor, shotProduction } from '../formulas/combat'
import { costModifier, eventFrequencyMultiplier } from '../formulas/modifiers'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { advanceCompanion, checkCompanions, companionInterval, companionLevel, companionWait, companionXp, selectCompanion } from './companions'
import { bossReactionMs, rescueReactionMs } from './duels'
import { catchEvent, eventGain } from './events'
import { STATIONS } from '../../content/line'
import { forgeCost, forgeReady } from '../formulas/mythic'
import { clickBandit } from './actions'
import { applyOffline } from './offline'
import { foundTown } from './prestige'

const PACE = COMPANION.intervalMs[0]
const never = () => 0.999
/** Deuxième ville, 10 Ranchs, tous les compagnons, `active` au travail. */
function game(active: string, edit?: (s: GameState) => void): GameState {
  const state = createInitialState(0, createRng(1))
  state.run.buildings.ranch = 10
  state.layer1.townsFounded = 1
  state.permanent.companion = { ...state.permanent.companion, active, unlocked: Object.fromEntries(COMPANIONS.map((c) => [c.id, 1])) }
  edit?.(state)
  return state
}
const shot = (s: GameState) => bountyFor(s).add(shotProduction(s))

describe('contenu des compagnons', () => {
  it('chacun a ses textes et ses dessins', () => {
    for (const { id, secret } of COMPANIONS) {
      if (secret) expect(lookupForTest(`companions.${id}.hint`), id).toBeTypeOf('string')
      for (const key of ['name', 'description', 'talent', 'title']) expect(lookupForTest(`companions.${id}.${key}`), `${id}.${key}`).toBeTypeOf('string')
      expect(isMissing(`companion.${id}`), id).toBe(false)
      expect(isMissing(`companion.${id}.attack`), id).toBe(false)
    }
    expect(COMPANION.xp).toHaveLength(COMPANION_MAX_LEVEL - 1)
  })
})

describe('déblocage et choix', () => {
  it('rien dans la première ville, le tatou dès la deuxième', () => {
    const first = createInitialState(0, createRng(1))
    first.permanent.stats.tumbleweedsCaught = 500
    expect(checkCompanions(first, 5).joined).toEqual([])
    const second = { ...first, layer1: { ...first.layer1, townsFounded: 1 } }
    const { state, joined } = checkCompanions(second, 5)
    expect(joined).toEqual(['armadillo', 'raccoon'])
    expect(state.permanent.companion.active).toBe('armadillo')
    expect(checkCompanions(state, 9).state).toBe(state)
  })

  it('un compagnon gagné reste acquis, et suit de ville en ville', () => {
    const state = game('buffalo')
    state.run.stats.earned = new Decimal('1e12')
    expect(checkCompanions(foundTown(state, 0, createRng(2)), 0).state.permanent.companion).toMatchObject({ active: 'buffalo', unlocked: { buffalo: 1 } })
  })

  it('on en change quand on veut', () => {
    const state = selectCompanion(game('armadillo', (s) => { s.permanent.companion.chargeMs = 900 }), 'raven')
    expect(state.permanent.companion).toMatchObject({ active: 'raven', chargeMs: 0 })
    expect(selectCompanion(state, 'coyote').permanent.companion.active).toBe('coyote')
  })

  it('à deux places : le plus ancien laisse la sienne, et choisir un compagnon au travail l’envoie se reposer', () => {
    const two = game('armadillo', (s) => { s.permanent.line.plains = { ...s.permanent.line.plains, builtAt: 1 } })
    const working = (s: GameState) => [s.permanent.companion.active, s.permanent.companion.second.id]
    const full = selectCompanion(two, 'raven')
    expect(working(full)).toEqual(['armadillo', 'raven'])
    expect(working(selectCompanion(full, 'coyote'))).toEqual(['raven', 'coyote'])
    expect(working(selectCompanion(full, 'raven'))).toEqual(['armadillo', ''])
    expect(working(selectCompanion(full, 'armadillo'))).toEqual(['raven', ''])
  })

  it('à deux, ils tirent chacun leur tour et gagnent deux fois plus d’expérience', () => {
    const xp = (s: GameState) => advanceCompanion(s, PACE, false, never).state.permanent.companion.xp
    const one = game('armadillo'), two = selectCompanion(game('armadillo', (s) => { s.permanent.line.plains = { ...s.permanent.line.plains, builtAt: 1 } }), 'raccoon')
    expect(xp(two)).toBe(xp(one) * 2)
  })

  it('refuse un compagnon pas encore obtenu', () => {
    const state = game('armadillo', (s) => { s.permanent.companion.unlocked = { armadillo: 1 } })
    expect(selectCompanion(state, 'raven')).toBe(state)
  })

  it('l’expérience fait monter de niveau, vaut pour tous et suit de ville en ville', () => {
    const near = game('raccoon', (s) => { s.permanent.companion.xp = COMPANION.xp[0] - 1 })
    expect(companionLevel(near)).toBe(1)
    const { state, report } = advanceCompanion(near, COMPANION.intervalMs[0], false, never)
    expect(report.levelUp).toBe(2)
    expect(companionXp(state)).toEqual({ value: 0, goal: COMPANION.xp[1] - COMPANION.xp[0] })
    expect(companionLevel(selectCompanion(state, 'raven'))).toBe(2)
    state.run.stats.earned = new Decimal('1e12')
    expect(companionLevel(foundTown(state, 0, createRng(2)))).toBe(2)
    const top = game('raven', (s) => { s.permanent.companion.xp = 1e9 })
    expect(companionLevel(top)).toBe(COMPANION_MAX_LEVEL)
    expect(companionXp(top)).toBeNull()
  })
})

describe('tirs', () => {
  it('tire à son rythme, même par petits pas, avec la prime de Billy', () => {
    let state = game('raccoon')
    const gain = shot(state)
    let shots = 0
    for (let i = 0; i < 40; i++) {
      const step = advanceCompanion(state, 100, false, never)
      if (step.report.shot) shots++
      state = step.state
    }
    expect(shots).toBe(2)
    expect(state.run.dollars.toNumber()).toBeCloseTo(gain.mul(2).toNumber())
    expect(state.run.stats.earnedFromCompanion.eq(state.run.dollars)).toBe(true)
    expect(state.permanent.companion.xp).toBe(2)
    expect(companionWait(state, false)).toBe(PACE)
  })

  it('ses bandits ne comptent ni au classement ni pour l’Armurier, et n’usent pas l’avis de recherche', () => {
    const before = game('raccoon', (s) => { s.run.buffs.wanted = 10 })
    const { state, report } = advanceCompanion(before, PACE, false, never)
    expect(state.permanent.stats.kills).toBe(0)
    expect(state.run.stats.kills).toBe(0)
    expect(state.run.buffs.wanted).toBe(10)
    expect(report.shot!.gain.lt(shot(before))).toBe(true)
  })

  it('ne travaille pas pendant une absence', () => {
    expect(applyOffline(game('raccoon'), 3_600_000).state.run.stats.earnedFromCompanion.toNumber()).toBe(0)
  })
})

describe('talents', () => {
  it('tatou : un tir sur cinq est critique', () => {
    const before = game('armadillo')
    const { state } = advanceCompanion(before, 5 * PACE, false, never)
    expect(state.run.dollars.toNumber()).toBeCloseTo(shot(before).mul(4 + BALANCE.critMultiplier).toNumber())
  })

  it('opossum et girafe : bonus plus longs, événements plus fréquents', () => {
    const coffee = (id: string) => catchEvent(game(id), 'coffee').state.run.buffs.coffee
    expect(coffee('opossum') / coffee('raven')).toBeCloseTo(1.25)
    expect(eventFrequencyMultiplier(game('giraffe')) / eventFrequencyMultiplier(game('raven'))).toBeCloseTo(1.15)
  })

  it('coyote : plus rapide la nuit ; buffle : plusieurs bandits, moins souvent', () => {
    expect(companionInterval(COMPANIONS_BY_ID.coyote, 1, false)).toBe(PACE)
    expect(companionInterval(COMPANIONS_BY_ID.coyote, 1, true)).toBeLessThan(PACE)
    const before = game('buffalo')
    const talent = COMPANIONS_BY_ID.buffalo.talent as { value: number; slow: number }
    expect(advanceCompanion(before, PACE * talent.slow - 1, false, never).report.shot).toBeNull()
    expect(advanceCompanion(before, PACE * talent.slow, false, never).report.shot!.gain.toNumber()).toBeCloseTo(shot(before).mul(talent.value).toNumber())
  })

  it('vautour : tous les tirs rapportent plus, ceux de Billy aussi', () => {
    expect(shot(game('vulture')).div(shot(game('raccoon'))).toNumber()).toBeCloseTo(1.25)
  })

  it('moufette : chefs et ravisseurs dégainent plus tard', () => {
    expect(bossReactionMs(game('skunk')) - bossReactionMs(game('raccoon'))).toBe(100)
    expect(rescueReactionMs(game('skunk'), 'gunsmith') - rescueReactionMs(game('raccoon'), 'gunsmith')).toBe(100)
  })

  it('poule en or : tous ses tirs sont critiques, et il faut le mur complet', () => {
    const before = game('hen')
    expect(advanceCompanion(before, 3 * PACE, false, never).state.run.dollars.toNumber()).toBeCloseTo(shot(before).mul(3 * BALANCE.critMultiplier).toNumber())
    const state = createInitialState(0, createRng(1))
    state.layer1.townsFounded = 1
    for (const boss of BOSSES) state.permanent.bosses[boss.id] = 1
    ALLIES.forEach((ally, i) => { if (i > 0) state.permanent.allies[ally.id].level = 1 })
    expect(checkCompanions(state, 5).joined).not.toContain('hen')
    state.permanent.allies = { ...state.permanent.allies, [ALLIES[0].id]: { ...state.permanent.allies[ALLIES[0].id], level: 1 } }
    expect(checkCompanions(state, 5).joined).toContain('hen')
  })

  it('serpent : une morsure sur cinq paralyse, et le tir suivant de Billy compte double', () => {
    const before = game('rattlesnake')
    expect(advanceCompanion(before, 4 * PACE, false, never).state.permanent.powers.venom).toBeUndefined()
    const { state } = advanceCompanion(before, 5 * PACE, false, never)
    const plain = clickBandit({ ...state, permanent: { ...state.permanent, powers: {} } }, createRng(3)), bitten = clickBandit(state, createRng(3))
    expect(bitten.power).toBe('venom')
    expect(bitten.bounty.div(plain.bounty).toNumber()).toBeCloseTo(2)
    expect(clickBandit(bitten.state, createRng(3)).power).toBeNull()
  })

  it('tortue : elle tire pendant l’absence, sans compter deux fois le reste', () => {
    const [turtle, other] = ['turtle', 'raccoon'].map((id) => applyOffline(game(id), 3_600_000).report!)
    expect(other.shots.toNumber()).toBe(0)
    expect(turtle.shots.gt(0)).toBe(true)
    expect(turtle.gain.sub(turtle.shots).toNumber()).toBeCloseTo(other.gain.toNumber())
  })

  it('castor : bâtiments 8 % moins chers', () => {
    expect(costModifier(game('beaver')) / costModifier(game('raccoon'))).toBeCloseTo(0.92)
  })

  it('mule : elle remplit la Forge sans toucher à la bourse, et jamais trop', () => {
    const talent = COMPANIONS_BY_ID.mule.talent as { everyMs: number }
    const open = game('mule', (s) => { s.layer1.townsFounded = 9 })
    const { state, report } = advanceCompanion(open, talent.everyMs, false, never)
    expect(report.forged!.gt(0)).toBe(true)
    expect(state.permanent.forge.eq(report.forged!)).toBe(true)
    expect(state.run.dollars.eq(report.shot!.gain)).toBe(true)
    const nearly = { ...open, permanent: { ...open.permanent, forge: forgeCost(open).sub(1) } }
    expect(forgeReady(advanceCompanion(nearly, talent.everyMs, false, never).state)).toBe(true)
    // Forge pas encore ouverte : rien.
    expect(advanceCompanion(game('mule'), talent.everyMs, false, never).report.forged).toBeNull()
  })

  it('grizzly : un coup énorme, dix fois moins souvent', () => {
    const before = game('grizzly')
    expect(advanceCompanion(before, PACE * 10 - 1, false, never).report.shot).toBeNull()
    expect(advanceCompanion(before, PACE * 10, false, never).report.shot!.gain.toNumber()).toBeCloseTo(shot(before).mul(30).toNumber())
  })

  it('les cinq nouveaux arrivent chacun par leur chemin', () => {
    const joined = (edit: (s: GameState) => void) => { const s = createInitialState(0, createRng(1)); s.layer1.townsFounded = 1; edit(s); return checkCompanions(s, 5).joined }
    expect(joined((s) => { s.permanent.stats.rescues = 30 })).toContain('rattlesnake')
    expect(joined((s) => { s.permanent.stats.offlineMs = 48 * 3_600_000 })).toContain('turtle')
    expect(joined((s) => { s.permanent.stats.buildingsBought = 10_000 })).toContain('beaver')
    expect(joined((s) => { s.permanent.mythics = { hat: 1 } })).toContain('mule')
    expect(joined((s) => { s.permanent.line = Object.fromEntries(STATIONS.map((x) => [x.id, { ...s.permanent.line[x.id], builtAt: 1 }])) as typeof s.permanent.line })).toContain('grizzly')
    expect(joined(() => {})).toEqual(['armadillo'])
  })

  it('corbeau : un objet brillant de temps en temps', () => {
    const before = game('raven')
    const talent = COMPANIONS_BY_ID.raven.talent as { everyMs: number; productionSeconds: number; bounties: number }
    expect(advanceCompanion(before, talent.everyMs - 1, false, never).report.treasure).toBeNull()
    expect(advanceCompanion(before, talent.everyMs, false, never).report.treasure!.toNumber()).toBeCloseTo(eventGain(before, talent).toNumber())
  })
})

it('sauvegarde : le compagnon est relu tel quel, et une ancienne partie part de zéro', () => {
  const state = game('coyote', (s) => { s.permanent.companion.xp = 4_321 })
  const raw = JSON.parse(JSON.stringify(serializeState(state, 0)))
  expect(deserializeSave(raw, 0, createRng(1)).state.permanent.companion).toEqual(state.permanent.companion)
  delete raw.state.permanent.companion
  expect(deserializeSave(raw, 0, createRng(1)).state.permanent.companion).toMatchObject({ unlocked: {}, active: '', xp: 0 })
})
