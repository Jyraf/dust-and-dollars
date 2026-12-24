import { fightEnd, fightStart, RAID, raidHp, shareAt, type RaidFighterRow } from '../../src/content/raid'
import { bearer, corsHeaders, fingerprint, isCode, readJson } from './http'
import type { ScoreRow } from './league'

/** Combat en coop (GDD §9.12) : une alerte par heure et par groupe, une barre de vie commune. */
export interface RaidRow {
  startedAt: number
  starter: string
  wonAt: number
}
export interface FighterRow extends RaidFighterRow {
  player: string
}
export interface RaidDb {
  /** Les joueurs du groupe : le nom et la tenue viennent du classement. */
  members(crew: string): Promise<ScoreRow[]>
  raid(crew: string): Promise<RaidRow | null>
  /** Sonne l'alerte, sauf si la précédente est plus récente que `before`. */
  start(crew: string, player: string, now: number, before: number): Promise<void>
  fighters(crew: string, raid: number): Promise<FighterRow[]>
  /** Inscrit le joueur, ou met à jour ses dégâts : ils ne baissent jamais, et sa part de vie ne change plus. */
  hit(crew: string, player: string, raid: number, fighter: RaidFighterRow): Promise<void>
  win(crew: string, raid: number, now: number): Promise<void>
}

export async function handleRaid(request: Request, db: RaidDb, origins: readonly string[], now: number): Promise<Response> {
  const headers = corsHeaders(request, origins)
  const reply = (status: number, body: unknown) => Response.json(body, { status, headers })
  const [crewCode = '', playerCode = ''] = bearer(request).split('.')
  if (!isCode(crewCode, 8) || !isCode(playerCode, 20)) return reply(401, { error: 'code' })
  const [crew, me] = await Promise.all([fingerprint(`crew:${crewCode}`), fingerprint(`player:${playerCode}`)])
  const members = await db.members(crew)
  if (!members.some((m) => m.player === me)) return reply(403, { error: 'member' })

  let raid = await db.raid(crew)
  if (request.method === 'PUT') {
    const text = await request.text()
    const body = text.length > 200 ? null : readJson(text)
    const damage = body?.damage ?? 0
    if (!body || typeof damage !== 'number' || !Number.isInteger(damage) || damage < 0) return reply(400, { error: 'body' })
    if (body.start === true && (!raid || raid.startedAt <= now - RAID.everyMs)) {
      await db.start(crew, me, now, now - RAID.everyMs)
      // Deux alertes en même temps : la première gagne, l'autre joueur la rejoint.
      raid = await db.raid(crew)
    }
    if (raid && !raid.wonAt && now <= fightEnd(raid.startedAt) + RAID.graceMs) {
      const { startedAt } = raid
      const seconds = Math.max(0, Math.min(RAID.fightMs, now - fightStart(startedAt))) / 1000
      await db.hit(crew, me, startedAt, { damage: Math.min(damage, Math.ceil(seconds * RAID.maxDamagePerSecond)), share: shareAt(startedAt, now), seenAt: now })
      const fighters = await db.fighters(crew, startedAt)
      if (now >= fightStart(startedAt) && total(fighters) >= raidHp(fighters, startedAt, now)) {
        await db.win(crew, startedAt, now)
        raid = { ...raid, wonAt: now }
      }
    }
  } else if (request.method !== 'GET') return reply(405, { error: 'method' })

  if (!raid) return reply(200, { now, raid: null })
  const { startedAt, starter, wonAt } = raid
  const fighters = await db.fighters(crew, startedAt)
  const card = (player: string) => {
    const row = members.find((m) => m.player === player)
    const { name = '', skin = '', gear = '' } = row ? (JSON.parse(row.score) as Record<string, string>) : {}
    return { name, skin, gear }
  }
  return reply(200, {
    now,
    raid: {
      startedAt,
      wonAt,
      starter: card(starter).name,
      hp: raidHp(fighters, startedAt, wonAt || now),
      fighters: fighters.map((f) => ({ id: f.player.slice(0, 8), ...card(f.player), damage: f.damage, me: f.player === me })),
    },
  })
}
const total = (fighters: readonly FighterRow[]): number => fighters.reduce((sum, f) => sum + f.damage, 0)
