// @ts-nocheck : lit des fichiers avec Node, dont le jeu n’a pas les types.
/**
 * Territoires du Gouverneur (GDD §10.7).
 *   npx tsx sim/governor.ts base <graine> <fichier>            joue jusqu'à la gare du Pacifique et range la partie
 *   npx tsx sim/governor.ts <loi+loi[:bâtiment]> <graine> <fichier> [heures] [départs]   territoires suivants avec ces lois
 */
import { readFileSync, writeFileSync } from 'node:fs'
import type { LawId } from '../src/content/laws'
import { deserializeSave, serializeState } from '../src/core/save/serialize'
import { createRng } from '../src/core/rng'
import { PROFILES, simulate } from './player'

const [, , votes, seedText, file, hours = '12', trips = '1', goal = '1', profile = 'type', decrees = ''] = process.argv
const seed = Number(seedText), h = (ms: number) => (ms / 3_600_000).toFixed(1)
const play = { ...PROFILES[profile as keyof typeof PROFILES], seed, line: true, towns: 500 }
if (votes === 'base') {
  for (let limit = 36; ; limit += 6) {
    const r = simulate({ ...play, durationMs: limit * 3_600_000 })
    if (!r.stationsMs.pacific && limit < 80) continue
    writeFileSync(file, JSON.stringify(serializeState(r.state, 0)))
    console.log(`graine ${seed} : Pacifique ${h(r.stationsMs.pacific ?? 0)} h, ${r.towns.length} villes à ${limit} h, signatures`, r.signatures[0].map((s) => `${s.count}@${h(s.atMs)}`).join(' '))
    break
  }
} else {
  const [names, monopoly = 'railroad'] = votes.split(':')
  const { state } = deserializeSave(JSON.parse(readFileSync(file, 'utf8')), 0, createRng(1))
  const start = { ...state, permanent: { ...state.permanent, governor: { ...state.permanent.governor, signatures: 9, unlocked: Object.fromEntries(decrees.split('+').filter(Boolean).map((id) => [id, 1])) } } }
  const ballot = { laws: names.split('+') as LawId[], monopoly }
  const r = simulate({ ...play, start, durationMs: Number(hours) * 3_600_000, ballots: Array.from({ length: Number(trips) }, () => ballot), signatures: Number(goal) })
  r.signatures.slice(1).forEach((list, i) => {
    const from = r.leftMs[i], towns = r.towns.filter((x) => x.endedAtMs >= from && x.endedAtMs < (r.leftMs[i + 1] ?? Infinity))
    console.log(`${votes} g${seed} t${i + 2} | signatures ${list.map((s) => `${s.count}@${h(s.atMs - from)}(v${s.town})`).join(' ')} | villes ${towns.map((x) => h(x.endedAtMs - from)).join(' ')}`)
  })
}
