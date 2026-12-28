import { describe, expect, it } from 'vitest'
import { ALLIES } from '../../content/allies'
import { BOSSES, WALL } from '../../content/bosses'
import { DAY_MS, nightAt } from '../../content/daylight'
import { t } from '../../i18n'
import { fr } from '../../i18n/fr'
import { bountyModifier, productionMultiplier } from '../formulas/modifiers'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { resolveBossDuel } from './duels'
import { pickBoss, wallSeries } from './wall'

const fresh = () => createInitialState(0, createRng(1))
const withBosses = (state: GameState, ids: readonly string[]): GameState => ({
  ...state,
  permanent: { ...state.permanent, bosses: Object.fromEntries(ids.map((id) => [id, 1])) },
})

describe('mur des primes', () => {
  it('ajoute l’affiche du chef battu, et compte les revanches', () => {
    const win = { type: 'win', reactionMs: 200 } as const
    const once = resolveBossDuel(fresh(), win, 'cole').state
    expect(once.permanent.bosses).toEqual({ cole: 1 })
    expect(resolveBossDuel(once, win, 'cole').state.permanent.bosses).toEqual({ cole: 2 })
    expect(resolveBossDuel(once, { type: 'lose' }, 'vern').state.permanent.bosses).toEqual({ cole: 1 })
  })

  it('augmente les primes par série complète, et la production quand tout est au mur', () => {
    const base = fresh()
    expect(Number(bountyModifier(withBosses(base, ['vern'])))).toBeCloseTo(Number(bountyModifier(base)))
    expect(Number(bountyModifier(withBosses(base, ['vern', 'grosJim']))) / Number(bountyModifier(base))).toBeCloseTo(1 + WALL.seriesBounty)
    const bosses = withBosses(base, BOSSES.map((b) => b.id))
    expect(wallSeries(bosses).filter((s) => !s.complete).map((s) => s.id)).toEqual(['kidnappers', 'line'])
    // Les ravisseurs de la Ligne ne sont pas nécessaires : un mur déjà complet le reste.
    const allies = Object.fromEntries(ALLIES.filter((a) => !a.station).map((a) => [a.id, { ...(base.permanent.allies[a.id] ?? {}), level: 1 }]))
    const saved = { ...base, permanent: { ...base.permanent, allies } } as GameState
    const full = withBosses(saved, BOSSES.map((b) => b.id))
    expect(Number(productionMultiplier(full)) / Number(productionMultiplier(saved))).toBeCloseTo(WALL.fullProduction)
    const line = Object.fromEntries(ALLIES.map((a) => [a.id, { ...base.permanent.allies[a.id], level: 1 }]))
    const more = { ...full, permanent: { ...full.permanent, allies: line } } as GameState
    expect(Number(bountyModifier(more))).toBeGreaterThan(Number(bountyModifier(full)))
    expect(Number(productionMultiplier(more))).toBeCloseTo(Number(productionMultiplier(full)))
  })

  it('présente tous les chefs, en favorisant ceux qui manquent', () => {
    const rolls = Array.from({ length: 1300 }, (_, i) => i / 1300)
    expect(new Set(rolls.map((r) => pickBoss(r, {}).id)).size).toBe(BOSSES.length)
    const allButOne = Object.fromEntries(BOSSES.slice(1).map((b) => [b.id, 1]))
    expect(rolls.filter((r) => pickBoss(r, allButOne).id === BOSSES[0].id).length / rolls.length).toBeGreaterThan(0.5)
    const all = Object.fromEntries(BOSSES.map((b) => [b.id, 1]))
    expect(new Set(rolls.map((r) => pickBoss(r, all).id)).size).toBe(BOSSES.length)
  })

  it('a un texte pour chaque chef', () => {
    expect(Object.keys(fr.bosses).sort()).toEqual(BOSSES.map((b) => b.id).sort())
    const names = [...Object.values(fr.bosses).map((x) => x.name), ...ALLIES.map((a) => t(`allies.${a.id}.kidnapper`))]
    expect(names.filter((x, i) => names.some((y, j) => i !== j && y.startsWith(x)))).toEqual([])
  })

  it('garde les affiches à la sauvegarde, et complète une partie d’avant le mur', () => {
    const raw = JSON.parse(JSON.stringify(serializeState(withBosses(fresh(), ['cole']), 0)))
    expect(deserializeSave(raw, 0, createRng(1)).state.permanent.bosses).toEqual({ cole: 1 })
    delete raw.state.permanent.bosses
    delete raw.state.permanent.settings.volume
    const { permanent } = deserializeSave(raw, 0, createRng(1)).state
    expect(permanent.bosses).toEqual({})
    expect(permanent.settings).toMatchObject({ muted: false, volume: 0.6, dayNight: true })
  })
})

describe('jour et nuit', () => {
  it('commence de jour, passe par la nuit et boucle sans saut', () => {
    expect(nightAt(0)).toBe(0)
    const steps = Array.from({ length: 1441 }, (_, i) => nightAt((i * DAY_MS) / 1440))
    expect(Math.max(...steps)).toBe(1)
    expect(steps[0]).toBe(steps[1440])
    steps.slice(1).forEach((v, i) => expect(Math.abs(v - steps[i])).toBeLessThan(0.06))
  })
})
