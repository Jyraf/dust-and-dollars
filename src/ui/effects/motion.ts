/** Animations déclenchées par une action, sans remonter l'élément (Web Animations API). */
export const reducedMotion = (): boolean => document.documentElement.classList.contains('reduce-motion')

function play(el: Element | null, frames: Keyframe[], duration: number) {
  if (el && !reducedMotion()) el.animate(frames, { duration, easing: 'ease-out' })
}

/** Recul de Billy à chaque tir. */
export const recoil = (el: Element | null) =>
  play(el, [{ transform: 'none' }, { transform: 'translateY(2px) scale(1.02, 0.98) rotate(-1.5deg)', offset: 0.3 }, { transform: 'none' }], 130)

/** Rebond d'un bâtiment qu'on vient d'acheter. */
export const bounce = (el: Element | null) =>
  play(el, [{ transform: 'none' }, { transform: 'scale(1.06, 0.92)', offset: 0.3 }, { transform: 'scale(0.98, 1.05)', offset: 0.65 }, { transform: 'none' }], 260)
