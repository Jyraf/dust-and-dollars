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

  it('v2 → v5 : lingots gagnés ramenés aux nouveaux seuils, bourse et arbre intacts', () => {
    // 33 lingots avec le seuil de la v2, 9 avec celui de la v3, 8 avec celui de la v5.
    const v2 = {
      version: 2,
      savedAt: 1,
      state: { layer1: { ingots: 'D:7', ingotsEarned: 'D:33', townsFounded: 1, nodes: { R0: 1 } }, permanent: { stats: { totalEarned: 'D:4e14' } } },
    }
    const { state } = deserializeSave(v2, 2, createRng(1))
    expect(state.layer1.ingotsEarned.toNumber()).toBe(8)
    expect(state.layer1.ingots.toNumber()).toBe(7)
    expect(state.layer1.nodes.R0).toBe(1)
    // Sans migration : totalIngots(4e14) = 33 − 33 = 0 lingot à gagner.
    expect(ingotGain(state).toNumber()).toBe(22)
  })

  it('v4 → v5 : le joueur garde ses lingots, son arbre et son avance vers les suivants', () => {
    const v4 = {
      version: 4,
      savedAt: 1,
      state: {
        run: { dollars: 'D:123', bandit: { level: 9, firstNameIndex: 2, nicknameIndex: 3 } },
        layer1: { ingots: 'D:70', ingotsEarned: 'D:1000', townsFounded: 7, nodes: { R0: 1, E1: 6 } },
        permanent: { stats: { totalEarned: 'D:1.1e19' } },
      },
    }
    const { state } = deserializeSave(v4, 2, createRng(1))
    expect(state.layer1.ingots.toNumber()).toBe(70)
    expect(state.layer1.nodes).toMatchObject({ R0: 1, E1: 6 })
    expect(state.layer1.ingotsEarned.toNumber()).toBe(914)
    // Ancien seuil : 1 977 lingots en tout, donc 977 à gagner ; la même avance, × 0,915 à la nouvelle échelle.
    expect(ingotGain(state).toNumber()).toBe(894)
    expect(state.run.bandit).toMatchObject({ level: 9, golden: false })
    expect(state.run.streak).toBe(0)
  })

  it('v3 → v4 : un tir = un bandit, compteurs recalés et rien de perdu', () => {
    const v3 = {
      version: 3,
      savedAt: 1,
      state: {
        run: { dollars: 'D:123', bandit: { level: 9, hp: 'D:5', maxHp: 'D:9', firstNameIndex: 2, nicknameIndex: 3 }, buffs: { wanted: 4, elixir: 900 }, stats: { kills: 100, clicks: 700, crits: 20 } },
        permanent: {
          stats: { kills: 3_500, clicks: 20_000, crits: 900 },
          achievements: { 'kills-2500': 5 },
          allies: { gunsmith: { level: 1, notice: 0, defeats: 0, retryAt: 0, base: 2_500 }, sharpshooter: { level: 2, notice: 0, defeats: 0, retryAt: 0, base: 400 } },
        },
      },
    }
    const { state } = deserializeSave(v3, 2, createRng(1))
    expect(state.run.dollars.toNumber()).toBe(123)
    expect(state.run.stats).toMatchObject({ kills: 700, clicks: 700, crits: 20 })
    expect(state.run.bandit).toEqual({ level: 9, firstNameIndex: 2, nicknameIndex: 3, golden: false })
    expect(state.run.buffs).toMatchObject({ wanted: 20, elixir: 900 })
    expect(state.permanent.stats).toMatchObject({ kills: 20_000, clicks: 20_000, crits: 900 })
    expect(state.permanent.achievements['kills-2500']).toBe(5)
    // 1 000 sur 4 000 avant, donc un quart des 15 000 maintenant.
    expect(state.permanent.allies.gunsmith).toMatchObject({ level: 1, base: 20_000 - 3_750 })
    expect(state.permanent.allies.sharpshooter).toMatchObject({ level: 2, base: 400 })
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
