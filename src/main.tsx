import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './ui/looks/looks.css'
import { App } from './ui/App'

/**
 * Les animations en boucle préviennent à chaque tour, des dizaines de fois par seconde, et React traitait chaque message.
 * Seul le train s'en sert (il siffle).
 */
const quiet = (e: Event) => { if (!(e.target as Element).classList.contains('fx-train')) e.stopPropagation() }
for (const type of ['animationstart', 'animationiteration', 'transitionrun', 'transitionstart', 'transitionend']) window.addEventListener(type, quiet, true)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
