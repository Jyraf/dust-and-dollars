import { useSyncExternalStore } from 'react'

/** Écran étroit : la rue prend toute la place, la boutique devient un tiroir (GDD §14.3). Même seuil que `max-sm`. */
const query = typeof matchMedia === 'function' ? matchMedia('(width < 40rem)') : null
const subscribe = (notify: () => void) => {
  query?.addEventListener('change', notify)
  return () => query?.removeEventListener('change', notify)
}
export const isPhone = (): boolean => query?.matches ?? false
export const usePhone = (): boolean => useSyncExternalStore(subscribe, isPhone, () => false)
