import { useEffect, useState } from 'react'
import { cleanOutlawName, OUTLAW_NAME_MAX } from '../../core/engine/wantedCard'
import { formatDuration, formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useLeague } from '../../store/leagueStore'
import { Portrait } from '../common/Portrait'
import { lookOf, rank, RANKINGS, type Placed, type Ranking, type Rival } from '../../sync/league'
import { RaidCard } from './RaidCard'
import { showCode } from '../../sync/protocol'

const BUTTON = 'rounded border border-line bg-surface px-3 py-1 font-bold hover:bg-shade/50 disabled:cursor-not-allowed disabled:opacity-40'
/** Vu il y a moins longtemps que ça : il joue sûrement en ce moment. */
const ACTIVE_MS = 11 * 60_000

/** Classement entre amis (GDD §9.8). */
export function LeaguePanel() {
  const group = useGame((s) => s.game.permanent.league.group)
  const status = useLeague((s) => s.status)
  return (
    <div className="space-y-3 text-sm">
      <NameField />
      {group ? <Board group={group} /> : <Entrance />}
      <p role="status" className={`min-h-4 text-center text-xs font-bold ${status === 'busy' ? 'text-good' : 'text-alert'}`}>
        {status === 'idle' ? '' : t(`league.status.${status}`)}
      </p>
    </div>
  )
}

function NameField() {
  const name = useGame((s) => s.game.permanent.settings.outlawName)
  const update = useGame((s) => s.updateSettings)
  return (
    <label className="flex flex-wrap items-center gap-2">
      <span>{t('wanted.nameLabel')}</span>
      <input value={name} maxLength={OUTLAW_NAME_MAX} placeholder={t('league.namePlaceholder')} onChange={(e) => update({ outlawName: cleanOutlawName(e.target.value) })} className="min-w-32 max-w-64 flex-1 select-text rounded border border-line bg-surface px-2 py-1" />
    </label>
  )
}

function Entrance() {
  const { start, join, invite, status } = useLeague()
  const [code, setCode] = useState(invite)
  useEffect(() => {
    if (invite) setCode(invite)
  }, [invite])
  const busy = status === 'busy'
  return (
    <div className="space-y-3">
      <p>{t(invite ? 'league.invited' : 'league.intro')}</p>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void join(code) }}>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('league.codePlaceholder')} aria-label={t('league.codePlaceholder')} autoComplete="off" spellCheck={false} className="min-w-0 max-w-64 flex-1 select-text rounded border border-line bg-surface px-2 py-1 font-mono" />
        <button type="submit" className={BUTTON} disabled={busy || !code.trim()}>{t('league.join')}</button>
      </form>
      {!invite && <button type="button" className={BUTTON} disabled={busy} onClick={() => void start()}>{t('league.start')}</button>}
      <p className="text-xs text-ink/70">{t('league.privacy')}</p>
    </div>
  )
}

function Board({ group }: { group: string }) {
  const { rivals, refresh, leave, updatedAt } = useLeague()
  const [by, setBy] = useState<Ranking>('fortune')
  const [copied, setCopied] = useState('')
  useEffect(() => void refresh(), [refresh])
  const invite = async () => {
    const link = `${window.location.origin}${window.location.pathname}#groupe=${group}`
    setCopied(await navigator.clipboard.writeText(link).then(() => t('league.inviteCopied'), () => link))
  }
  return (
    <>
      <RaidCard />
      <div role="tablist" className="flex flex-wrap gap-1">
        {RANKINGS.map((id) => (
          <button key={id} type="button" role="tab" aria-selected={by === id} onClick={() => setBy(id)} className={`ui-chip rounded border border-line px-2 py-0.5 text-xs font-bold ${by === id ? 'bg-bar text-gold' : 'bg-surface hover:bg-shade/50'}`}>
            {t(`league.rankings.${id}`)}
          </button>
        ))}
      </div>
      <ol className="space-y-1.5">
        {rank(rivals, by).map((placed, i) => <Row key={i} placed={placed} by={by} now={updatedAt} />)}
      </ol>
      {rivals.length === 1 && <p className="text-center italic">{t('league.alone')}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line/40 pt-3">
        <button type="button" className={BUTTON} onClick={() => void invite()}>{t('league.invite')}</button>
        <span className="text-xs">{t('league.code')} <b className="select-text font-mono">{showCode(group)}</b></span>
        <button type="button" className="ml-auto text-xs underline hover:text-accent" onClick={() => window.confirm(t('league.leaveConfirm')) && void leave()}>{t('league.leave')}</button>
      </div>
      {copied && <p role="status" className="select-text break-all text-xs font-bold text-good">{copied}</p>}
    </>
  )
}

function value(r: Rival, by: Ranking): string {
  switch (by) {
    case 'fortune': return `${formatNumber(r.earned)} $`
    case 'duel': return r.reaction > 0 ? `${r.reaction} ms` : '—'
    case 'towns': return formatNumber(r.towns)
    case 'posters': return formatNumber(r.posters)
    case 'kills': return formatNumber(r.kills)
    case 'achievements': return formatNumber(r.achievements)
  }
}

function Row({ placed: { rival, rank: place, titles }, by, now }: { placed: Placed; by: Ranking; now: number }) {
  const age = now - rival.updatedAt
  return (
    <li className={`flex flex-wrap items-center gap-x-3 ui-card rounded border-2 px-2 py-1.5 ${rival.me ? 'border-gold bg-highlight/50' : 'border-line/40 bg-surface'}`}>
      <span className={`w-7 shrink-0 text-center font-western text-xl font-bold ${place === 1 ? 'text-alert' : 'text-ink/60'}`}>{place}</span>
      <Portrait {...lookOf(rival)} className="-ml-2 size-11 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline font-western font-bold">
          <span className="truncate">{rival.name}</span>
          {rival.me && <span className="ml-1 shrink-0 text-xs text-accent">{t('league.me')}</span>}
          {rival.debug && <span role="img" className="ml-1 shrink-0 text-xs" title={t('league.debug')} aria-label={t('league.debug')}>🐞</span>}
        </span>
        <span className="block truncate text-[11px] text-ink/70 max-sm:whitespace-normal">{rival.town} · {rival.me || age < ACTIVE_MS ? t('league.active') : t('league.seen', { time: formatDuration(age) })}</span>
      </span>
      <span className="shrink-0 text-right font-western font-bold">{value(rival, by)}</span>
      {titles.length > 0 && <span className="w-full pl-10 text-[11px] font-bold text-accent">{titles.map((id) => `★\u00a0${t(`league.titles.${id}`).replaceAll(' ', '\u00a0')}`).join('  ')}</span>}
    </li>
  )
}
