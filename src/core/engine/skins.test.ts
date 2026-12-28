import { describe, expect, it } from 'vitest'
import { BOSSES } from '../../content/bosses'
import { DAY_MS } from '../../content/daylight'
import { COMPANIONS } from '../../content/companions'
import { SKINS, SKINS_BY_ID } from '../../content/skins'
import { TRINKET_MAX_LEVEL } from '../../content/trinkets'
import { t } from '../../i18n'
import { totalProduction } from '../formulas/buildings'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import { skinProgress, unlockedSkins, wornSkin } from './skins'

const game = () => createInitialState(0, createRng(1))

describe('skins', () => {
  it('rien n’est débloqué au départ, et chaque exploit débloque le sien', () => {
    const state = game()
    expect(unlockedSkins(state)).toEqual([])
    state.permanent.stats.bossDuelsWon = 1
    expect(unlockedSkins(state)).toEqual(['redhead'])
    state.permanent.stats.kills = 9_999
    expect(unlockedSkins(state)).toEqual(['redhead'])
    state.permanent.stats.kills = 10_000
    for (const c of COMPANIONS) state.permanent.companion.unlocked[c.id] = 1
    for (const id of Object.keys(state.permanent.trinkets.levels)) state.permanent.trinkets.levels[id] = TRINKET_MAX_LEVEL
    const { stats } = state.permanent
    // Un faux départ est déjà compté dans les duels perdus
    stats.duelsLost = 9
    stats.duelsFalseStarts = 4
    expect(unlockedSkins(state)).not.toContain('potato')
    stats.duelsLost = 10
    stats.eventsCaught = 100
    stats.duelsWon = 50
    stats.playTimeMs = 30 * DAY_MS
    for (const boss of BOSSES) state.permanent.bosses[boss.id] = 1
    state.layer1.ingotsEarned = state.layer1.ingotsEarned.add(1_000)
    state.layer1.townsFounded = 10
    // Aucun duel gagné (0) ou trop lent : pas de ronin
    for (const [ms, ok] of [[0, false], [301, false], [300, true]] as const) {
      stats.bestReactionMs = ms
      expect(unlockedSkins(state).includes('ronin')).toBe(ok)
    }
    state.permanent.raids.skins = { marshal: 1, steam: 1 }
    state.permanent.line.pacific = { ...state.permanent.line.canyon, builtAt: 1 }
    expect(unlockedSkins(state)).toEqual(SKINS.map((d) => d.id))
    state.permanent.stats.kills = 1e9
    expect(skinProgress(state, SKINS_BY_ID.undertaker!)).toBe(10_000)
  })

  it('un skin verrouillé ou inconnu ne se porte pas, sauf en essai', () => {
    const state = game()
    state.permanent.settings.skin = 'chicken'
    expect(wornSkin(state)).toBe('')
    expect(wornSkin(state, true)).toBe('chicken')
    state.permanent.settings.skin = 'inconnu'
    expect(wornSkin(state, true)).toBe('')
  })

  it('est purement cosmétique, et se retrouve après une sauvegarde', () => {
    const state = game()
    state.run.buildings.ranch = 10
    const before = totalProduction(state).toString()
    state.permanent.stats.bossDuelsWon = 1
    const bare = totalProduction(state).toString()
    state.permanent.settings.skin = 'redhead'
    expect([before, totalProduction(state).toString()]).toEqual([bare, bare])
    expect(wornSkin(deserializeSave(serializeState(state, 1), 1, createRng(1)).state)).toBe('redhead')
  })

  it('chaque skin a ses textes', () => {
    for (const { id } of SKINS) for (const field of ['name', 'description', 'how']) expect(t(`skins.${id}.${field}`)).not.toContain('skins.')
  })
})
