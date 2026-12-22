import { useGame } from '../store/gameStore'

/** Fait télécharger un fichier créé dans la page. */
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** « Dusty Gulch » → « dusty-gulch », pour un nom de fichier sans surprise. */
export const slug = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Télécharge la partie dans un fichier texte, que l'import sait relire. */
export function downloadSave() {
  const { game, exportSave, backupDone } = useGame.getState()
  const now = new Date()
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  backupDone()
  download(new Blob([exportSave()], { type: 'text/plain' }), `dust-and-dollars-${slug(game.layer1.townName)}-${day}.txt`)
}
