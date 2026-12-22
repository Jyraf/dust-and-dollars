import { describe, expect, it } from 'vitest'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { ingotGain } from '../formulas/prestige'
import { createInitialState } from '../state/initialState'
import { migrate, SaveVersionError, type Migration, type RawSave } from './migrations'
import { deserializeSave, serializeState } from './serialize'
import { BACKUP_KEY, claimSave, ownsSave, readSave, SAVE_KEY, writeSave, type KeyValueStore } from './storage'

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }
}

describe('deux onglets', () => {
  it('le dernier ouvert a la main, l’autre la perd', () => {
    const store = memoryStore()
    claimSave(store, 'a')
    expect(ownsSave(store, 'a')).toBe(true)
    claimSave(store, 'b')
    expect(ownsSave(store, 'a')).toBe(false)
    expect(ownsSave(store, 'b')).toBe(true)
  })
})

describe('sérialisation', () => {
  it('aller-retour sans perte, Decimal compris', () => {
    const rng = createRng(7)
    const state = createInitialState(1000, rng)
    state.run.dollars = new Decimal('1.234e350')
    state.run.buildings.ranch = 42
    state.permanent.settings.buyMode = 'max'
    const raw = JSON.parse(JSON.stringify(serializeState(state, 5000)))
    const loaded = deserializeSave(raw, 9000, rng)
    expect(loaded.savedAt).toBe(5000)
    expect(loaded.state.run.dollars.eq(new Decimal('1.234e350'))).toBe(true)
    expect(loaded.state.run.buildings.ranch).toBe(42)
    expect(loaded.state.permanent.settings.buyMode).toBe('max')
    expect(loaded.state.run.bandit.hp).toBeInstanceOf(Decimal)
  })

  it('complète les champs manquants avec les valeurs par défaut', () => {
    const raw = { version: 1, savedAt: 1, state: { run: { dollars: 'D:50' } } }
    const loaded = deserializeSave(raw, 2, createRng(1))
    expect(loaded.state.run.dollars.toNumber()).toBe(50)
    expect(loaded.state.run.buildings.prospector).toBe(0)
    expect(loaded.state.permanent.settings.buyMode).toBe(1)
  })

  it('rejette une sauvegarde invalide', () => {
    expect(() => deserializeSave(null, 0, createRng(1))).toThrow()
    expect(() => deserializeSave({ foo: 1 }, 0, createRng(1))).toThrow()
  })
})

describe('migrations', () => {
  it('enchaîne les migrations jusqu’à la version cible', () => {
    const list: Record<number, Migration> = {
      1: (s) => ({ ...s, version: 2, state: { ...s.state, a: 1 } }),
      2: (s) => ({ ...s, version: 3, state: { ...s.state, b: 2 } }),
    }
    const result = migrate({ version: 1, savedAt: 0, state: {} }, 3, list)
    expect(result).toEqual({ version: 3, savedAt: 0, state: { a: 1, b: 2 } })
  })

  it('v1 → v2 : retire les avis reportés, garde niveaux et premiers avis', () => {
    const v1 = {
      version: 1,
      savedAt: 1,
      state: {
        run: { rescued: { rosieLasso: 1 } },
        permanent: {
          stats: { kills: 9000 },
          allies: {
            rosieLasso: { level: 1, notice: 2, defeats: 0, retryAt: 0 },
            gunsmith: { level: 1, notice: 2, defeats: 1, retryAt: 5 },
            luckyLou: { level: 0, notice: 1, defeats: 1, retryAt: 0 },
          },
        },
      },
    }
    const { allies } = deserializeSave(v1, 2, createRng(1)).state.permanent
    expect(allies.rosieLasso).toMatchObject({ level: 1, notice: 0 })
    expect(allies.gunsmith).toMatchObject({ level: 1, notice: 0, base: 9000 })
    expect(allies.luckyLou).toMatchObject({ level: 0, notice: 1, defeats: 1, base: 0 })
  })

  it('v2 → v3 : lingots gagnés ramenés au nouveau seuil, bourse et arbre intacts', () => {
    // 2 × 10^13 $ gagnés : 33 lingots avec l'ancien seuil, 10 avec le nouveau.
    const v2 = {
      version: 2,
      savedAt: 1,
      state: { layer1: { ingots: 'D:7', ingotsEarned: 'D:33', townsFounded: 1, nodes: { R0: 1 } }, permanent: { stats: { totalEarned: 'D:4e14' } } },
    }
    const { state } = deserializeSave(v2, 2, createRng(1))
    expect(state.layer1.ingotsEarned.toNumber()).toBe(9)
    expect(state.layer1.ingots.toNumber()).toBe(7)
    expect(state.layer1.nodes.R0).toBe(1)
    // Sans migration : totalIngots(4e14) = 33 − 33 = 0 lingot à gagner.
    expect(ingotGain(state).toNumber()).toBe(24)
  })

  it('refuse une sauvegarde plus récente que le jeu', () => {
    const save: RawSave = { version: 99, savedAt: 0, state: {} }
    expect(() => migrate(save)).toThrow(SaveVersionError)
  })

  it('signale une migration manquante', () => {
    expect(() => migrate({ version: 1, savedAt: 0, state: {} }, 2, {})).toThrow(SaveVersionError)
  })
})

describe('stockage', () => {
  it('écrit, relit et garde une copie de secours', () => {
    const store = memoryStore()
    const rng = createRng(3)
    const state = createInitialState(0, rng)
    state.run.dollars = new Decimal(10)
    writeSave(store, state, 1)
    state.run.dollars = new Decimal(20)
    writeSave(store, state, 2)
    expect(store.data.has(BACKUP_KEY)).toBe(true)
    expect(readSave(store, 3, rng)?.state.run.dollars.toNumber()).toBe(20)
  })

  it('se rabat sur la copie de secours si la principale est corrompue', () => {
    const store = memoryStore()
    const rng = createRng(3)
    const state = createInitialState(0, rng)
    state.run.dollars = new Decimal(10)
    writeSave(store, state, 1)
    writeSave(store, state, 2)
    store.setItem(SAVE_KEY, '{pas du json')
    const warn = console.warn
    console.warn = () => {}
    expect(readSave(store, 3, rng)?.state.run.dollars.toNumber()).toBe(10)
    console.warn = warn
  })

  it('renvoie null sans sauvegarde', () => {
    expect(readSave(memoryStore(), 0, createRng(1))).toBeNull()
  })
})
