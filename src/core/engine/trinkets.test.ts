import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../content/balance'
import { CHESTS, RARITIES, TRINKET_MAX_LEVEL, TRINKETS, TRINKETS_BY_ID, type TrinketEffectType } from '../../content/trinkets'
import { DAY_MS, isNightAt, untilNightChange } from '../../content/daylight'
import { totalProduction } from '../formulas/buildings'
import { critChance, goldenChance, shotShare } from '../formulas/combat'
import { buffDurationMultiplier, companionSpeed, costModifier, eventFrequencyMultiplier, offlineSettings, streakMax, trinketEffect } from '../formulas/modifiers'
import { createRng } from '../rng'
import { migrate } from '../save/migrations'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { clickBandit } from './actions'
import { bossReactionMs, resolveBossDuel } from './duels'
import { applyOffline } from './offline'
import { foundTown } from './prestige'
import { tick } from './tick'
import { addChests, gloryReady, openChest, startGlory, wearTrinket } from './trinkets'

function game(worn: Record<string, number> = {}): GameState {
  const state = createInitialState(0, createRng(1))
  state.run.buildings.ranch = 20
  const { trinkets } = state.permanent
  trinkets.levels = { ...trinkets.levels, ...worn }
  trinkets.slots = [0, 1, 2].map((i) => Object.keys(worn)[i] ?? '')
  return state
}
const production = (s: GameState) => totalProduction(s).toNumber()
const range = (type: TrinketEffectType) => TRINKETS.find((d) => d.effect === type)!.range
const openAll = (state: GameState, rng = createRng(3)) => {
  while (state.permanent.trinkets.chests > 0) state = openChest(state, rng).state
  return state
}

describe('malles', () => {
  it('les chances font 100 %, et chaque rareté a des accessoires', () => {
    expect(RARITIES.reduce((sum, r) => sum + r.chance, 0)).toBeCloseTo(1)
    for (const { id } of RARITIES) expect(TRINKETS.some((d) => d.rarity === id)).toBe(true)
  })

  it('sans malle, rien ne sort', () => {
    const state = game()
    expect(openChest(state, createRng(1))).toEqual({ state, content: null })
  })

  it('le premier exemplaire est au niveau 1 et se met à une place libre ; un doublon gagne un niveau', () => {
    const first = openChest(addChests(game(), 1), () => 0)
    expect(first.content).toEqual({ id: 'toothpick', level: 1 })
    expect(first.state.permanent.trinkets.slots).toEqual(['toothpick', '', ''])
    const second = openChest(addChests(first.state, 1), () => 0)
    expect(second.content).toEqual({ id: 'toothpick', level: 2 })
    expect(second.state.permanent.trinkets.slots).toEqual(['toothpick', '', ''])
  })

  it('un légendaire est garanti à la 50ᵉ malle sans en avoir eu', () => {
    let state = addChests(game(), CHESTS.pity)
    for (let i = 1; i < CHESTS.pity; i++) state = openChest(state, () => 0).state
    const { content, state: after } = openChest(state, () => 0)
    expect(TRINKETS_BY_ID[(content as { id: string }).id].rarity).toBe('legendary')
    expect(after.permanent.trinkets.dry).toBe(0)
  })

  it('une rareté au maximum passe à la suivante, et une collection complète donne des dollars', () => {
    const maxed = Object.fromEntries(TRINKETS.filter((d) => d.rarity === 'common').map((d) => [d.id, TRINKET_MAX_LEVEL]))
    const { content } = openChest(addChests(game(maxed), 1), () => 0)
    expect(TRINKETS_BY_ID[(content as { id: string }).id].rarity).toBe('rare')
    const full = openAll(addChests(game(), TRINKETS.length * TRINKET_MAX_LEVEL))
    for (const { id } of TRINKETS) expect(full.permanent.trinkets.levels[id]).toBe(TRINKET_MAX_LEVEL)
    const extra = openChest(addChests(full, 1), createRng(2))
    expect('dollars' in extra.content!).toBe(true)
    expect(extra.state.run.dollars.gt(full.run.dollars)).toBe(true)
  })

  it('viennent des chefs battus, des nouvelles villes et des bandits en or', () => {
    const chests = (s: GameState) => s.permanent.trinkets.chests
    expect(chests(resolveBossDuel(game(), { type: 'win', reactionMs: 200 }, 'cole').state)).toBe(1)
    expect(chests(resolveBossDuel(game(), { type: 'lose' }, 'cole').state)).toBe(0)
    const rich = game()
    rich.permanent.stats.totalEarned = rich.permanent.stats.totalEarned.add(1e16)
    expect(chests(foundTown(rich, 1, createRng(1)))).toBe(1)
    const golden = game()
    golden.run.bandit.golden = true
    expect(clickBandit(golden, () => 0).chest).toBe(true)
    expect(clickBandit(golden, () => 0.99).chest).toBe(false)
    expect(clickBandit(game(), () => 0).chest).toBe(false)
  })
})

describe('accessoires portés', () => {
  it('trois places, sans doublon : les deux s’échangent', () => {
    const state = game({ canteen: 1, dice: 1 })
    expect(wearTrinket(state, 0, 'dice').permanent.trinkets.slots).toEqual(['dice', 'canteen', ''])
    expect(wearTrinket(state, 2, 'dice').permanent.trinkets.slots).toEqual(['canteen', '', 'dice'])
    expect(wearTrinket(state, 1, '').permanent.trinkets.slots).toEqual(['canteen', '', ''])
    expect(wearTrinket(state, 0, 'star')).toBe(state)
    expect(wearTrinket(state, 3, 'dice')).toBe(state)
  })

  it('rangé, un accessoire ne fait rien', () => {
    const stored = wearTrinket(game({ canteen: 5 }), 0, '')
    expect(production(stored)).toBeCloseTo(production(game()))
  })

  it('les effets simples suivent le niveau', () => {
    expect(trinketEffect(TRINKETS_BY_ID.pillow, 3)).toBe(2)
    expect(production(game({ canteen: 5 })) / production(game())).toBeCloseTo(1 + range('production')[1])
    expect(shotShare(game({ toothpick: 1 })) - shotShare(game())).toBeCloseTo(range('shotShare')[0], 6)
    expect(critChance(game({ horseshoe: 5 })) - critChance(game())).toBeCloseTo(range('crit')[1])
    expect(companionSpeed(game({ harmonica: 5 }))).toBeCloseTo(1 + range('companionSpeed')[1])
    expect(buffDurationMultiplier(game({ pocketWatch: 5 }))).toBeCloseTo(1 + range('buffDuration')[1])
    expect(offlineSettings(game({ pillow: 5 })).capHours - offlineSettings(game()).capHours).toBe(3)
    expect(goldenChance(game({ goldTooth: 5 })) / BALANCE.goldenChance).toBeCloseTo(1 + range('goldenChance')[1])
  })

  it('les accessoires de la deuxième fournée agissent aussi', () => {
    const full = (worn = {}) => { const s = game(worn); s.run.streak = BALANCE.streakShots; return s }
    expect(production(full({ spurs: 5 })) / production(full())).toBeCloseTo((1 + streakMax(game()) + range('streak')[1]) / (1 + streakMax(game())))
    expect(eventFrequencyMultiplier(game({ cowbell: 5 }))).toBeCloseTo(1 + range('eventFreq')[1])
    expect(costModifier(game({ quill: 5 }))).toBeCloseTo(1 - range('buildingCost')[1])
    expect(bossReactionMs(game({ mirror: 5 })) - bossReactionMs(game())).toBe(60)
    expect(production(game({ sundial: 5 })) / production(game())).toBeCloseTo(1 + range('dayProduction')[1])
    const dark = game({ sundial: 5 })
    dark.permanent.stats.playTimeMs = DAY_MS * 0.7
    expect(production(dark)).toBeCloseTo(production(game()))
  })

  it('la Balle en argent multiplie un critique par dix, la Boussole trouve plus de malles', () => {
    const [plain, lucky] = [clickBandit(game(), () => 0), clickBandit(game({ silverBullet: 1 }), () => 0)]
    expect([plain.silver, lucky.silver]).toEqual([false, true])
    expect(lucky.bounty.div(plain.bounty).toNumber()).toBeCloseTo(10)
    const golden = (worn = {}) => { const s = game(worn); s.run.bandit.golden = true; return s }
    const roll = () => CHESTS.goldenChance + 0.02
    expect([clickBandit(golden(), roll).chest, clickBandit(golden({ compass: 5 }), roll).chest]).toEqual([false, true])
  })

  it('la Lanterne n’éclaire que la nuit, et pas hors-ligne', () => {
    const at = (ms: number, worn = {}) => { const s = game(worn); s.permanent.stats.playTimeMs = ms; return s }
    const night = DAY_MS * 0.7
    expect(isNightAt(night)).toBe(true)
    expect(production(at(0, { lantern: 5 }))).toBeCloseTo(production(at(0)))
    expect(production(at(night, { lantern: 5 })) / production(at(night))).toBeCloseTo(1 + range('nightProduction')[1])
    const away = (s: GameState) => applyOffline(s, 3_600_000).report!.gain.toNumber()
    expect(away(at(night, { lantern: 5 }))).toBeCloseTo(away(at(night)))
    // Un grand pas de temps donne la même chose que beaucoup de petits.
    let small = at(0, { lantern: 5 })
    for (let i = 0; i < 1440; i++) small = tick(small, 1000)
    expect(tick(at(0, { lantern: 5 }), 1_440_000).run.dollars.toNumber()).toBeCloseTo(small.run.dollars.toNumber(), 3)
    expect(isNightAt(untilNightChange(0))).toBe(true)
  })

  it('les Dés pipés amènent parfois un deuxième bandit en or', () => {
    const golden = game({ dice: 5 })
    golden.run.bandit.golden = true
    expect(clickBandit(golden, () => 0.29).state.run.bandit.golden).toBe(true)
    expect(clickBandit(golden, () => 0.31).state.run.bandit.golden).toBe(false)
    expect(clickBandit(game({ dice: 5 }), () => 0.29).state.run.bandit.golden).toBe(false)
  })

  it('l’As paie une partie des duels perdus', () => {
    const won = resolveBossDuel(game(), { type: 'win', reactionMs: 200 }).gain
    expect(resolveBossDuel(game({ ace: 5 }), { type: 'lose' }).gain.div(won).toNumber()).toBeCloseTo(0.7)
    expect(resolveBossDuel(game(), { type: 'lose' }).gain.toNumber()).toBe(0)
  })

  it('la Dynamite explose tous les 100 tirs comptés', () => {
    let state = game({ dynamite: 1 })
    let blasts = 0
    for (let i = 0; i < 250; i++) { const r = clickBandit(state, createRng(i), true); state = r.state; if (r.blast) blasts++ }
    expect(blasts).toBe(2)
    state.permanent.stats.clicks = 99
    expect(clickBandit(state, () => 0.5, false).blast).toBeNull()
  })
})

describe('heure de gloire', () => {
  const full = (worn = { star: 1 } as Record<string, number>) => { const s = game(worn); s.run.streak = BALANCE.streakShots; return s }

  it('demande l’Étoile et une série pleine', () => {
    expect(gloryReady(full())).toBe(true)
    expect(gloryReady(game({ star: 1 }))).toBe(false)
    expect(gloryReady(full({}))).toBe(false)
  })

  it('triple la production pendant 15 s, puis se repose 5 min', () => {
    const on = startGlory(full())
    expect(production(on) / production(full())).toBeCloseTo(3)
    expect(on.run.buffs.glory).toBe(15_000)
    const after = tick(on, 15_000)
    expect(after.run.buffs.glory).toBe(0)
    const rested = (ms: number) => { const s = tick(on, ms); return gloryReady({ ...s, run: { ...s.run, streak: 100 } }) }
    expect(rested(15_000 + CHESTS.gloryWaitMs - 1)).toBe(false)
    expect(rested(15_000 + CHESTS.gloryWaitMs)).toBe(true)
    expect(startGlory(after)).toBe(after)
  })

  it('s’arrête si on retire l’Étoile, et remettre l’Étoile ne la relance pas', () => {
    const off = wearTrinket(startGlory(full()), 0, '')
    expect(off.run.buffs.glory).toBe(0)
    expect(gloryReady(wearTrinket(off, 0, 'star'))).toBe(false)
  })
})

describe('sauvegarde', () => {
  it('v6 : une malle de bienvenue par ville fondée, dix au plus', () => {
    const chests = (townsFounded: number) => (migrate({ version: 5, savedAt: 0, state: { layer1: { townsFounded }, permanent: {} } }).state.permanent as { trinkets: { chests: number } }).trinkets.chests
    expect([0, 3, 40].map(chests)).toEqual([0, 3, 10])
  })

  it('garde les accessoires, et nettoie des places abîmées', () => {
    const state = game({ dice: 2, star: 1 })
    expect(deserializeSave(serializeState(state, 1), 1, createRng(1)).state.permanent.trinkets).toEqual(state.permanent.trinkets)
    state.permanent.trinkets.slots = ['dice', 'dice', 'inconnu', 'star']
    expect(deserializeSave(serializeState(state, 1), 1, createRng(1)).state.permanent.trinkets.slots).toEqual(['dice', '', ''])
  })
})
