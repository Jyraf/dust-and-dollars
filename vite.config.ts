/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * En développement, tout changement hors des composants recharge la page. À chaud, le magasin du jeu se retrouvait
 * en double : la boucle faisait avancer l'ancien, l'écran montrait le nouveau, et plus rien ne bougeait.
 */
const reloadOnLogic: Plugin = {
  name: 'reload-on-logic',
  apply: 'serve',
  handleHotUpdate({ file, server }) {
    if (!/\/src\/.*\.ts$/.test(file) || file.endsWith('.test.ts')) return
    server.ws.send({ type: 'full-reload' })
    return []
  },
}

// Chemins relatifs : le jeu fonctionne sur GitHub Pages quel que soit le nom du dépôt (GDD §15.9).
export default defineConfig({
  plugins: [react(), tailwindcss(), reloadOnLogic],
  base: './',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'sim/**/*.test.ts', 'server/src/**/*.test.ts'],
    testTimeout: 30_000,
  },
})
