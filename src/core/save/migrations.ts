/**
 * Migrations de sauvegarde (GDD §15.5).
 * `migrations[v]` transforme une sauvegarde brute de la version v vers la version v + 1.
 * Pour faire évoluer le format : incrémenter SAVE_VERSION et ajouter `migrations[ancienne version]`,
 * avec un test utilisant une sauvegarde figée dans `__fixtures__/`.
 */
import { Decimal } from '../numbers/decimal'

export const SAVE_VERSION = 7

export type RawSave = { version: number; savedAt: number; state: Record<string, unknown> }
export type Migration = (save: RawSave) => RawSave

/** Dictionnaire d'une sauvegarde brute, vide s'il manque. */
const dict = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}

/**
 * v2 : un enlèvement ne passe plus d'une ville à l'autre. On retire les avis des alliés déjà sauvés une fois
 * (ils reviendront si le nouveau seuil est atteint) et on fait repartir leurs compteurs cumulés d'ici.
 */
const COUNTERS_V2: Record<string, string> = { gunsmith: 'kills', sharpshooter: 'crits', bountyHunter: 'bossDuelsWon' }

function dropCarriedNotices(save: RawSave): RawSave {
  const permanent = dict(save.state.permanent)
  const stats = dict(permanent.stats)
  const allies = Object.fromEntries(
    Object.entries(dict(permanent.allies)).map(([id, raw]) => {
      const ally = dict(raw)
      if (!(Number(ally.level) > 0)) return [id, raw]
      return [id, { ...ally, notice: 0, defeats: 0, retryAt: 0, base: Number(stats[COUNTERS_V2[id]] ?? 0) }]
    }),
  )
  return { ...save, version: 2, state: { ...save.state, permanent: { ...permanent, allies } } }
}

/**
 * v3 : le seuil des lingots passe de 10^12 à 2 × 10^13. Les lingots « déjà gagnés » suivent la même échelle,
 * sinon une partie en cours n'en gagnerait plus avant longtemps. La bourse et l'arbre ne changent pas.
 */
const rescaleIngots = (version: number, factor: number): Migration => (save) => {
  const layer1 = dict(save.state.layer1)
  const raw = String(layer1.ingotsEarned ?? '')
  if (!raw.startsWith('D:')) return { ...save, version }
  const scaled = new Decimal(raw.slice(2)).mul(factor ** -0.4).floor()
  return { ...save, version, state: { ...save.state, layer1: { ...layer1, ingotsEarned: `D:${scaled.toString()}` } } }
}

/**
 * v4 : un tir abat un bandit. Les bandits abattus sont recomptés sur les tirs déjà faits (sinon les anciens
 * compteurs partiraient avec du retard au classement), et l'Armurier garde sa part du chemin vers son prochain enlèvement.
 */
const GUNSMITH_V3 = [2_500, 4_000, 7_000, 12_000, 20_000]
const GUNSMITH_V4 = [12_500, 15_000, 22_500, 35_000, 50_000]

function oneShot(save: RawSave): RawSave {
  const recount = (raw: unknown) => {
    const stats = dict(raw)
    return 'kills' in stats ? { ...stats, kills: Math.max(Number(stats.kills) || 0, Number(stats.clicks) || 0) } : stats
  }
  const run = dict(save.state.run)
  const permanent = dict(save.state.permanent)
  const before = dict(permanent.stats)
  const stats = recount(before)
  const allies = dict(permanent.allies)
  const gunsmith = dict(allies.gunsmith)
  const { hp: _hp, maxHp: _maxHp, ...bandit } = dict(run.bandit)
  const buffs = dict(run.buffs)
  const level = Math.max(0, Math.min(GUNSMITH_V3.length - 1, Math.floor(Number(gunsmith.level) || 0)))
  const done = Math.max(0, Math.min(1, ((Number(before.kills) || 0) - (Number(gunsmith.base) || 0)) / GUNSMITH_V3[level]))
  const base = Math.round((Number(dict(stats).kills) || 0) - done * GUNSMITH_V4[level])
  return {
    ...save,
    version: 4,
    state: {
      ...save.state,
      run: {
        ...run,
        ...(run.bandit ? { bandit } : {}),
        ...(run.stats ? { stats: recount(run.stats) } : {}),
        ...(run.buffs ? { buffs: { ...buffs, wanted: (Number(buffs.wanted) || 0) * 5 } } : {}),
      },
      permanent: {
        ...permanent,
        ...(permanent.stats ? { stats } : {}),
        ...(allies.gunsmith ? { allies: { ...allies, gunsmith: { ...gunsmith, base } } } : {}),
      },
    },
  }
}

/** v6 : les malles arrivent. Les anciens joueurs en reçoivent une par ville déjà fondée, dix au plus. */
function welcomeChests(save: RawSave): RawSave {
  const permanent = dict(save.state.permanent)
  const towns = Math.floor(Number(dict(save.state.layer1).townsFounded) || 0)
  return { ...save, version: 6, state: { ...save.state, permanent: { ...permanent, trinkets: { chests: Math.max(0, Math.min(10, towns)) } } } }
}

/** v7 : les lingots se comptent sur les dollars du territoire. Jusqu'ici, il n'y en avait qu'un. */
function countTerritory(save: RawSave): RawSave {
  const earned = dict(dict(save.state.permanent).stats).totalEarned
  return { ...save, version: 7, state: { ...save.state, layer1: { ...dict(save.state.layer1), ...(earned === undefined ? {} : { earned }) } } }
}

export const migrations: Record<number, Migration> = {
  1: dropCarriedNotices,
  2: rescaleIngots(3, 20),
  3: oneShot,
  // v5 : le seuil passe de 2 × 10^13 à 2,5 × 10^13, pour compenser la série et les bandits en or.
  4: rescaleIngots(5, 1.25),
  5: welcomeChests,
  6: countTerritory,
}

export class SaveVersionError extends Error {}

export function migrate(save: RawSave, target = SAVE_VERSION, list: Record<number, Migration> = migrations): RawSave {
  if (save.version > target) {
    throw new SaveVersionError(`Sauvegarde v${save.version} plus récente que le jeu (v${target}).`)
  }
  let current = save
  while (current.version < target) {
    const step = list[current.version]
    if (!step) throw new SaveVersionError(`Aucune migration depuis la v${current.version}.`)
    const next = step(current)
    if (next.version !== current.version + 1) {
      throw new SaveVersionError(`La migration v${current.version} doit produire la v${current.version + 1}.`)
    }
    current = next
  }
  return current
}
