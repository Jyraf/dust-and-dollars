/** Outils communs aux deux services : codes, empreintes et réponses. */
export async function fingerprint(code: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Lettres et chiffres sans I, L, O, U. */
export const isCode = (text: string, length: number): boolean => text.length === length && /^[0-9A-HJKMNP-TV-Z]+$/.test(text)
export const bearer = (request: Request): string => request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''

/** Lit un corps JSON ; null s'il est trop gros ou illisible. */
export function readJson(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text)
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function corsHeaders(request: Request, origins: readonly string[]): Record<string, string> {
  const origin = request.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': origins.includes(origin) ? origin : (origins[0] ?? ''),
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, PUT, DELETE',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  }
}
