import { fr } from './fr'

/** Pour les tests : la valeur brute d'une clé i18n, ou undefined si elle n'existe pas. */
export function lookupForTest(key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], fr)
}
