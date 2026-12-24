import { crowdOf, RAID, STAGES, stageHp } from '../../src/content/raid'
import { bearer, corsHeaders, fingerprint, isCode, readJson } from './http'
import type { ScoreRow } from './league'

/** Siège en coop (GDD §9.12) : un ennemi par groupe, qui garde ses dégâts jusqu'à ce qu'il tombe. */
export interface SiegeRow {
  /** Heure du lancement ; identifie le siège. */
  siege: number
  number: number
  /** Combattants attendus : fixe la vie de l'ennemi. */
  crowd: number
  starter: string
}
/** Dégâts d'un joueur à une étape. */
export interface FighterRow {
  player: string
  stage: number
  damage: number
  seenAt: number
}
export interface DueRow {
  stage: number
  damage: number
  doneAt: number
}
export interface RaidDb {
  /** Les joueurs du groupe : le nom et la tenue viennent du classement. */
  members(crew: string): Promise<ScoreRow[]>
  siege(crew: string): Promise<SiegeRow | null>
  /** Remplace le siège `previous` (0 = aucun) ; sans effet si quelqu'un l'a déjà fait. */
  start(crew: string, next: SiegeRow, previous: number): Promise<void>
  /** Étapes passées. */
  passed(crew: string, siege: number): Promise<number>
  fighters(crew: string, siege: number): Promise<FighterRow[]>
  /** Ajoute des dégâts au joueur, et note qu'il est là. */
  hit(crew: string, siege: number, fighter: FighterRow): Promise<void>
  /** L'étape a cédé ; sans effet si c'était déjà noté. */
  pass(crew: string, siege: number, stage: number, now: number): Promise<void>
  /** Étapes passées après `since` où ce joueur a tiré, de la plus ancienne à la plus récente. */
  dues(crew: string, player: string, since: number): Promise<DueRow[]>
}

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const sum = (rows: readonly FighterRow[]): number => rows.reduce((total, f) => total + f.damage, 0)

export async function handleRaid(request: Request, db: RaidDb, origins: readonly string[], now: number): Promise<Response> {
  const headers = corsHeaders(request, origins)
  const reply = (status: number, body: unknown) => Response.json(body, { status, headers })
  const [crewCode = '', playerCode = ''] = bearer(request).split('.')
  if (!isCode(crewCode, 8) || !isCode(playerCode, 20)) return reply(401, { error: 'code' })
  if (request.method !== 'PUT' && request.method !== 'GET') return reply(405, { error: 'method' })
  const text = request.method === 'PUT' ? await request.text() : JSON.stringify({ siege: 0, damage: 0, since: Number(new URL(request.url).searchParams.get('since')) })
  const body = text.length > 200 ? null : readJson(text)
  if (!body || !isCount(body.siege) || !isCount(body.damage) || !isCount(body.since)) return reply(400, { error: 'body' })

  const [crew, me] = await Promise.all([fingerprint(`crew:${crewCode}`), fingerprint(`player:${playerCode}`)])
  const members = await db.members(crew)
  if (!members.some((m) => m.player === me)) return reply(403, { error: 'member' })

  let row = await db.siege(crew)
  let [stage, fighters] = row ? await Promise.all([db.passed(crew, row.siege), db.fighters(crew, row.siege)]) : [0, []]

  if (body.start === true && (!row || stage >= STAGES)) {
    const totals = members.map((m) => sum(fighters.filter((f) => f.player === m.player)))
    // Deux lancements en même temps : le premier gagne, l'autre joueur le rejoint.
    await db.start(crew, { siege: Math.max(now, (row?.siege ?? 0) + 1), number: (row?.number ?? 0) + 1, crowd: row ? crowdOf(totals) : Math.max(1, members.filter((m) => now - m.updatedAt < RAID.recentMs).length), starter: me }, row?.siege ?? 0)
    row = await db.siege(crew)
    ;[stage, fighters] = row ? await Promise.all([db.passed(crew, row.siege), db.fighters(crew, row.siege)]) : [0, []]
  } else if (request.method === 'PUT' && row && body.siege === row.siege && stage < STAGES) {
    const mine = fighters.filter((f) => f.player === me)
    // Le jeu envoie son total : renvoyer deux fois la même chose ne compte qu'une fois.
    const elapsed = mine.length ? Math.min(RAID.catchUpMs, Math.max(0, now - Math.max(...mine.map((f) => f.seenAt)))) : 0
    const damage = Math.min(Math.max(0, body.damage - sum(mine)), Math.ceil((elapsed / 1000) * RAID.maxDamagePerSecond))
    await db.hit(crew, row.siege, { player: me, stage, damage, seenAt: now })
    fighters = await db.fighters(crew, row.siege)
    if (sum(fighters.filter((f) => f.stage === stage)) >= stageHp(stage, row.crowd, row.number)) {
      await db.pass(crew, row.siege, stage, now)
      stage++
    }
  }

  const dues = await db.dues(crew, me, body.since)
  if (!row) return reply(200, { now, raid: null, dues })
  const card = (player: string) => {
    const found = members.find((m) => m.player === player)
    const { name = '', skin = '', gear = '' } = found ? (JSON.parse(found.score) as Record<string, string>) : {}
    return { name, skin, gear }
  }
  const { siege, number, crowd, starter } = row
  const last = Math.min(stage, STAGES - 1), hp = stageHp(last, crowd, number)
  const list = [...new Set(fighters.map((f) => f.player))].map((player) => {
    const rows = fighters.filter((f) => f.player === player)
    return { id: player.slice(0, 8), ...card(player), damage: sum(rows), here: rows.some((f) => now - f.seenAt < RAID.hereMs), me: player === me }
  })
  return reply(200, {
    now,
    raid: {
      id: siege,
      number,
      starter: card(starter).name,
      stage,
      hp,
      left: stage >= STAGES ? 0 : Math.max(0, hp - sum(fighters.filter((f) => f.stage === last))),
      fighters: list.sort((a, b) => b.damage - a.damage),
    },
    dues,
  })
}
