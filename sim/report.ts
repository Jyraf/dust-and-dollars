/**
 * Rapport lisible de la simulation : `npm run sim`.
 * Affiche le premier achat de chaque bâtiment et l'évolution de la ville 1 pour les 3 profils de joueur.
 */
import { BUILDINGS } from '../src/content/buildings'
import { formatDuration, formatNumber } from '../src/core/numbers/format'
import { PROFILES, simulate } from './player'

const HOURS = 6
for (const [label, profile] of Object.entries(PROFILES)) {
  const { cps } = profile
  const result = simulate({ ...profile, durationMs: HOURS * 3_600_000 })
  console.log(`\n=== Joueur ${label} (${cps} clic/s), ${HOURS} h ===`)
  console.log('Premier achat :')
  for (const def of BUILDINGS) {
    const at = result.firstPurchaseMs[def.id]
    console.log(`  ${def.id.padEnd(14)} ${at === undefined ? '—' : formatDuration(at)}`)
  }
  const gear = Object.entries(result.firstPurchaseMs)
    .filter(([id]) => id.includes('.'))
    .sort((a, b) => a[1] - b[1])
    .map(([id, at]) => `${id} ${formatDuration(at)}`)
  console.log(`Équipement : ${gear.join(' · ')}`)
  const rescues = Object.entries(result.rescuesMs)
    .sort((a, b) => a[1] - b[1])
    .map(([id, at]) => `${id} ${formatDuration(at)}`)
  console.log(`Sauvetages : ${rescues.join(' · ')}`)
  console.log(`Plus longue attente entre deux achats : ${formatDuration(result.longestWait.ms)} (finie à ${formatDuration(result.longestWait.endedAtMs)})`)
  console.log('Évolution :')
  for (const snap of result.snapshots.filter((_, i) => i % 3 === 0)) {
    const share = snap.clickIncome.div(snap.clickIncome.add(snap.production).max(1e-9)).mul(100).toNumber()
    console.log(
      `  ${formatDuration(snap.atMs).padEnd(12)} gagné ${formatNumber(snap.earned, 'short').padEnd(12)} prod ${formatNumber(snap.production, 'short').padEnd(10)} $/s  clic ${share.toFixed(0)} %`,
    )
  }
}
