import { useRef, useState, type ReactNode } from 'react'
import { play } from '../../audio/sound'
import { ACHIEVEMENTS } from '../../content/achievements'
import type { NumberStyle } from '../../core/numbers/format'
import { formatNumber } from '../../core/numbers/format'
import { createRng } from '../../core/rng'
import { parseExport, type ImportResult } from '../../core/save/codec'
import { t } from '../../i18n'
import { PANEL_STYLES, QUALITIES } from '../../core/state/types'
import { StyleSample } from '../looks/StyleSample'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'
import { useSync } from '../../store/syncStore'
import { syncAvailable } from '../../sync/client'
import { downloadSave } from '../saveFile'
import { SyncOptions } from './SyncOptions'
import { SHORTCUTS } from '../useKeyboard'

const NUMBER_STYLES: readonly NumberStyle[] = ['long', 'short']
const SAMPLE = 33_250_000_000

/** Panneau Options (GDD §14.5). */
export function OptionsPanel() {
  return (
    <div className="space-y-4 text-sm">
      <Help />
      <Display />
      <Sound />
      {syncAvailable && (
        <Section title={t('sync.title')}>
          <SyncOptions />
        </Section>
      )}
      <ExportSave />
      <ImportSave />
      <Shortcuts />
      <Danger />
    </div>
  )
}

function Section({ title, danger = false, children }: { title: string; danger?: boolean; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className={`ui-heading border-b border-line/40 font-western font-bold ${danger ? 'text-alert' : 'text-accent'}`}>{title}</h3>
      {children}
    </section>
  )
}

const BUTTON = 'rounded border border-line bg-surface px-3 py-1 font-bold hover:bg-shade/50 disabled:cursor-not-allowed disabled:opacity-40'
const AREA = 'w-full resize-none rounded border border-line bg-surface p-1.5 font-mono text-[11px] select-text'

function Help() {
  const replay = useGame((s) => s.replayTutorial)
  const closePanel = useUi((s) => s.closePanel)
  return (
    <Section title={t('options.help')}>
      <button
        type="button"
        className={BUTTON}
        onClick={() => {
          replay()
          closePanel()
        }}
      >
        {t('options.replayTutorial')}
      </button>
    </Section>
  )
}

const THEMES = ['light', 'dark', 'auto'] as const

function Display() {
  const settings = useGame((s) => s.game.permanent.settings)
  const update = useGame((s) => s.updateSettings)
  return (
    <Section title={t('options.display')}>
      <fieldset>
        <legend className="mb-1">{t('options.style')}</legend>
        <div className="grid grid-cols-3 gap-2 max-sm:grid-cols-2">
          {PANEL_STYLES.map((style) => (
            <button key={style} type="button" aria-pressed={settings.style === style} onClick={() => update({ style })} className={`ui-chip rounded border border-line p-1 text-xs font-bold ${settings.style === style ? 'bg-bar text-gold' : 'bg-surface hover:bg-shade/50'}`}>
              <StyleSample style={style} />
              {t(`options.styles.${style}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <legend className="float-left mr-4">{t('options.theme')}</legend>
        {THEMES.map((theme) => (
          <label key={theme} className="flex items-center gap-1.5">
            <input type="radio" name="theme" checked={settings.theme === theme} onChange={() => update({ theme })} />
            {t(`options.themes.${theme}`)}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <legend className="float-left mr-4">{t('options.numbers')}</legend>
        {NUMBER_STYLES.map((style) => (
          <label key={style} className="flex items-center gap-1.5">
            <input type="radio" name="numberStyle" checked={settings.numberStyle === style} onChange={() => update({ numberStyle: style })} />
            {formatNumber(SAMPLE, style)}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <legend className="float-left mr-4">{t('options.quality')}</legend>
        {QUALITIES.map((quality) => (
          <label key={quality} className="flex items-center gap-1.5">
            <input type="radio" name="quality" checked={settings.quality === quality} onChange={() => update({ quality })} />
            {t(`options.qualities.${quality}`)}
          </label>
        ))}
        <span className="w-full text-xs text-ink/70">{t('options.qualityHint')}</span>
      </fieldset>
      <Toggle label={t('options.floatingProduction')} checked={settings.floatingProduction} onChange={(floatingProduction) => update({ floatingProduction })} />
      <Toggle label={t('options.dayNight')} checked={settings.dayNight} onChange={(dayNight) => update({ dayNight })} />
      <Toggle label={t('options.reduceMotion')} hint={t('options.reduceMotionHint')} checked={settings.reduceMotion} onChange={(reduceMotion) => update({ reduceMotion })} />
    </Section>
  )
}

function Sound() {
  const { muted, volume } = useGame((s) => s.game.permanent.settings)
  const update = useGame((s) => s.updateSettings)
  return (
    <Section title={t('options.sound')}>
      <Toggle label={t('options.soundOn')} checked={!muted} onChange={(on) => update({ muted: !on })} />
      <label className="flex items-center gap-3">
        {t('options.volume')}
        <input type="range" min={5} max={100} step={5} value={Math.round(volume * 100)} disabled={muted} className="w-48 max-w-full accent-[#b3261e] disabled:opacity-40" onChange={(e) => update({ volume: Number(e.target.value) / 100 })} onPointerUp={() => play('shot')} onKeyUp={() => play('shot')} />
        <span className="w-12 text-right font-bold">{Math.round(volume * 100)} %</span>
      </label>
    </Section>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-start gap-2">
      <input type="checkbox" className="mt-1" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <span className="block text-xs text-ink/70">{hint}</span>}
      </span>
    </label>
  )
}

function ExportSave() {
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState(false)

  const run = async () => {
    const value = useGame.getState().exportSave()
    setText(value)
    setSaved(false)
    // Refusé par certains navigateurs : le texte reste affiché, à copier à la main.
    setCopied(await navigator.clipboard.writeText(value).then(() => true, () => false))
    useGame.getState().backupDone()
  }

  return (
    <Section title={t('options.export')}>
      <p className="text-xs">{t('options.exportHelp')}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={BUTTON}
          onClick={() => {
            downloadSave()
            setText('')
            setSaved(true)
          }}
        >
          {t('options.downloadButton')}
        </button>
        <button type="button" className={BUTTON} onClick={() => void run()}>
          {t('options.exportButton')}
        </button>
      </div>
      {saved && <p className="text-xs font-bold text-good" role="status">{t('options.downloaded')}</p>}
      {text && (
        <>
          <textarea readOnly rows={3} value={text} aria-label={t('options.export')} className={AREA} onFocus={(e) => e.target.select()} />
          <p className="text-xs font-bold text-good" role="status">
            {t(copied ? 'options.copied' : 'options.copyByHand')}
          </p>
        </>
      )}
    </Section>
  )
}

function ImportSave() {
  const [text, setText] = useState('')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const duelling = useGame((s) => s.eventsPaused)
  const importSave = useGame((s) => s.importSave)
  const restore = useGame((s) => s.restore)
  const [shelf, setShelf] = useState(() => useGame.getState().shelf())

  const file = useRef<HTMLInputElement>(null)
  const read = (value: string) => setResult(parseExport(value, Date.now(), createRng(Date.now())))

  const edit = (value: string) => {
    setText(value)
    setResult(null)
    setMessage(null)
  }

  return (
    <Section title={t('options.import')}>
      <input
        ref={file}
        type="file"
        accept=".txt,text/plain"
        className="hidden"
        aria-label={t('options.importFile')}
        onChange={async (e) => {
          const picked = e.target.files?.[0]
          // Vidé, pour pouvoir rechoisir le même fichier.
          e.target.value = ''
          if (!picked) return
          edit('')
          read(await picked.text())
        }}
      />
      <button type="button" className={BUTTON} disabled={duelling} onClick={() => file.current?.click()}>
        {t('options.importFile')}
      </button>
      <textarea rows={3} value={text} onChange={(e) => edit(e.target.value)} placeholder={t('options.importPlaceholder')} aria-label={t('options.import')} className={AREA} spellCheck={false} />
      {!result?.ok && (
        <button type="button" className={BUTTON} disabled={!text.trim() || duelling} onClick={() => read(text)}>
          {t('options.importButton')}
        </button>
      )}
      {result && !result.ok && (
        <p className="font-bold text-alert" role="alert">
          {t(`options.importErrors.${result.error}`)}
        </p>
      )}
      {result?.ok && (
        <div className="space-y-2 ui-card rounded border-2 border-wanted bg-surface p-2">
          <p>
            {t('options.importFound', {
              town: result.state.layer1.townName,
              dollars: formatNumber(result.state.run.dollars),
              achievements: Object.keys(result.state.permanent.achievements).length,
              total: ACHIEVEMENTS.length,
              date: new Date(result.savedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }),
            })}
          </p>
          <p className="text-xs">{t('options.importWarning')}</p>
          <div className="flex gap-2">
            <button type="button" className={BUTTON} onClick={() => setResult(null)}>
              {t('options.cancel')}
            </button>
            <button
              type="button"
              disabled={duelling}
              className="ui-danger rounded bg-wanted px-3 py-1 font-bold text-paper hover:brightness-110 disabled:opacity-40"
              onClick={() => {
                if (!importSave(result)) return
                edit('')
                setShelf(useGame.getState().shelf())
                setMessage(t('options.imported'))
              }}
            >
              {t('options.importConfirm')}
            </button>
          </div>
        </div>
      )}
      {message && <p className="font-bold text-good" role="status">{message}</p>}
      {shelf.length > 0 && (
        <div className="space-y-1">
          <h4 className="font-bold">{t('options.shelf')}</h4>
          <p className="text-xs">{t('options.shelfHelp')}</p>
          <ul className="space-y-1">
            {shelf.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 rounded border border-line/40 bg-surface px-2 py-1">
                <span className="min-w-0 text-xs">
                  <b className="block text-sm">{s.town} (n° {s.towns + 1}{s.territories > 0 && t('governor.where', { number: s.territories + 1 })})</b>
                  {formatNumber(s.earned)} $, {new Date(s.savedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                </span>
                <button
                  type="button"
                  className={BUTTON}
                  disabled={duelling}
                  onClick={() => {
                    if (!window.confirm(t('options.shelfConfirm', { town: s.town }))) return
                    setMessage(t(restore(s.id) ? 'options.shelfDone' : 'options.shelfFailed'))
                    setShelf(useGame.getState().shelf())
                  }}
                >
                  {t('options.shelfTake')}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  )
}

function Shortcuts() {
  return (
    <Section title={t('options.shortcuts')}>
      <dl className="space-y-1">
        {SHORTCUTS.map((s) => (
          <div key={s.keys} className="flex justify-between gap-3">
            <dt>
              <kbd className="rounded border border-line/50 bg-surface px-1.5 font-mono text-xs">{s.keys}</kbd>
            </dt>
            <dd className="text-right">{t(s.i18nKey)}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

function Danger() {
  const resetAll = useGame((s) => s.resetAll)
  const closePanel = useUi((s) => s.closePanel)
  const linked = useSync((s) => s.link !== null)
  return (
    <Section title={t('options.danger')} danger>
      {linked && <p className="text-xs">{t('sync.resetNote')}</p>}
      <button
        type="button"
        className="ui-danger rounded bg-wanted px-3 py-1 font-bold text-paper hover:brightness-110"
        onClick={() => {
          if (window.confirm(t('options.resetConfirm1')) && window.confirm(t('options.resetConfirm2'))) {
            // Sinon la partie vide remplacerait aussi celle des autres appareils.
            useSync.getState().unlink()
            resetAll()
            closePanel()
          }
        }}
      >
        {t('options.reset')}
      </button>
    </Section>
  )
}
