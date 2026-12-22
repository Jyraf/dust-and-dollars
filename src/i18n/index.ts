import { fr, type Messages } from './fr'

type Params = Record<string, string | number>

/** Chemins « a.b.c » vers les feuilles de l'objet de messages. */
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends readonly string[]
      ? `${P}${K}`
      : T[K] extends { one: string; other: string }
        ? `${P}${K}`
        : Leaves<T[K], `${P}${K}.`>
}[keyof T & string]

export type MessageKey = Leaves<Messages>

const messages: Messages = fr

function lookup(key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages)
}

function interpolate(text: string, params?: Params): string {
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (_, name: string) => (name in params ? String(params[name]) : `{${name}}`))
}

/**
 * Traduit une clé. Les clés dynamiques (contenu piloté par les données) sont acceptées en chaîne simple.
 * Pour une entrée plurielle, passer `count` dans les paramètres.
 */
export function t(key: MessageKey | (string & {}), params?: Params): string {
  const value = lookup(key)
  if (typeof value === 'string') return interpolate(value, params)
  if (value && typeof value === 'object' && 'one' in value && 'other' in value) {
    const count = Number(params?.count ?? 0)
    const form = Math.abs(count) < 2 ? (value as { one: string }).one : (value as { other: string }).other
    return interpolate(form, params)
  }
  return key
}

/** Liste de variantes (ex. cris de coup critique). */
export function tList(key: MessageKey | (string & {})): readonly string[] {
  const value = lookup(key)
  return Array.isArray(value) ? value : [key]
}
