/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Chemins relatifs : le jeu fonctionne sur GitHub Pages quel que soit le nom du dépôt (GDD §15.9).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'sim/**/*.test.ts', 'server/src/**/*.test.ts'],
    testTimeout: 30_000,
  },
})
