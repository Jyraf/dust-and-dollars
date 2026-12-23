/** Rythme des attaques d'un compagnon, en temps réel (GDD §6.7). */

/** Une attaque dure au plus ce temps (ms), et touche à cette part du trajet. */
export const ATTACK_MS = 650
export const IMPACT = 0.45
/** Plus courte, elle serait illisible : s'il tire plus vite que ça, il ne s'élance pas à chaque tir. */
const MIN_ATTACK_MS = 420

/** Durée d'une attaque, pour un tir toutes les `intervalMs` (temps réel). */
export const attackMs = (intervalMs: number): number => Math.max(MIN_ATTACK_MS, Math.min(ATTACK_MS, intervalMs * 0.95))

/**
 * Faut-il s'élancer maintenant ? D'habitude un peu avant le tir (`near`), pour toucher quand le bandit tombe.
 * Mais le jeu avance parfois par grands pas et saute ce moment : un tir (`fired`) que rien n'annonçait le lance aussi.
 * `announced` : le dernier élan était pour ce tir-là.
 */
export const shouldAttack = ({ near, fired, announced, sinceLastMs, totalMs }: { near: boolean; fired: boolean; announced: boolean; sinceLastMs: number; totalMs: number }): boolean =>
  (near || (fired && !announced)) && sinceLastMs >= totalMs
