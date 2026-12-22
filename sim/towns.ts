/**
 * Rapport des villes successives (GDD §12.2) : `npm run sim:villes`.
 * Durée, lingots et arbre de prestige de chaque ville, pour les 3 profils de joueur.
 */
import { formatDuration, formatNumber } from '../src/core/numbers/format'
import { PROFILES, simulate } from './player'

const TOWNS = 10
for (const [label, profile] of Object.entries(PROFILES)) {
  const { cps } = profile
  const { towns, rescueCount } = simulate({ ...profile, durationMs: 200 * 3_600_000, towns: TOWNS })
  console.log(`\n=== Joueur ${label} (${cps} clic/s), ${TOWNS} villes, ${rescueCount} sauvetages ===`)
  towns.forEach((town, i) => {
    const nodes = Object.entries(town.nodes)
      .filter(([, level]) => level > 0)
      .map(([id, level]) => `${id}:${level}`)
    console.log(
      `  ville ${String(i + 1).padStart(2)}  ${formatDuration(town.durationMs).padEnd(12)} fin à ${formatDuration(town.endedAtMs).padEnd(12)} +${formatNumber(town.ingots).padEnd(8)} ${nodes.join(' ')}`,
    )
  })
}
