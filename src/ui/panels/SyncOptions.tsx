import { useState } from 'react'
import { t } from '../../i18n'
import { useSync } from '../../store/syncStore'
import { showCode } from '../../sync/protocol'

const BUTTON = 'rounded border border-line bg-surface px-3 py-1 font-bold hover:bg-shade/50 disabled:cursor-not-allowed disabled:opacity-40'

/** Section « Jouer sur plusieurs appareils » des Options (GDD §15.10). */
export function SyncOptions() {
  const { link, status, lastOk, enable, join, unlink, removeOnline } = useSync()
  const [text, setText] = useState('')
  const [shown, setShown] = useState(false)
  const [copied, setCopied] = useState('')
  const busy = status === 'busy'
  const copy = async (value: string, message: string) => {
    setShown(true)
    setCopied(await navigator.clipboard.writeText(value).then(() => t(message), () => t('sync.copyByHand')))
  }
  const bad = !['idle', 'busy', 'ok', 'gone'].includes(status)

  return (
    <div className="space-y-2">
      <p className="text-xs">{t(link ? 'sync.helpOn' : 'sync.helpOff')}</p>
      {link ? (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BUTTON} onClick={() => void copy(`${window.location.origin}${window.location.pathname}#sync=${link.code}`, 'sync.linkCopied')}>{t('sync.copyLink')}</button>
            <button type="button" className={BUTTON} onClick={() => void copy(showCode(link.code), 'sync.codeCopied')}>{t('sync.copyCode')}</button>
          </div>
          {shown && <p className="select-text break-all rounded border border-line/50 bg-surface px-2 py-1 text-center font-mono font-bold">{showCode(link.code)}</p>}
          <p className="text-xs font-bold text-alert">{t('sync.secret')}</p>
          <div className="flex flex-wrap gap-4 text-xs">
            <button type="button" className="underline hover:text-accent" onClick={() => window.confirm(t('sync.unlinkConfirm')) && unlink()}>{t('sync.unlink')}</button>
            <button type="button" className="underline hover:text-accent" onClick={() => window.confirm(t('sync.removeConfirm')) && void removeOnline()}>{t('sync.remove')}</button>
          </div>
        </>
      ) : (
        <>
          <button type="button" className={BUTTON} disabled={busy} onClick={() => void enable()}>{t('sync.enable')}</button>
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void join(text) }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('sync.codePlaceholder')} aria-label={t('sync.codePlaceholder')} autoComplete="off" spellCheck={false} className="min-w-0 flex-1 select-text rounded border border-line bg-surface px-2 py-1 font-mono" />
            <button type="submit" className={BUTTON} disabled={busy || !text.trim()}>{t('sync.join')}</button>
          </form>
        </>
      )}
      <p role="status" className={`min-h-4 text-xs font-bold ${bad ? 'text-alert' : 'text-good'}`}>
        {copied || (status === 'ok' ? t('sync.status.ok', { time: new Date(lastOk).toLocaleTimeString('fr-FR', { timeStyle: 'short' }) }) : status === 'idle' ? '' : t(`sync.status.${status}`))}
      </p>
    </div>
  )
}
