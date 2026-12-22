import { describe, expect, it } from 'vitest'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import { exportSave, parseExport } from './codec'

const rng = createRng(1)
function sample() {
  const state = createInitialState(0, rng)
  state.run.dollars = new Decimal('3.3e16')
  state.layer1.townName = 'Poussière-les-Bains'
  state.permanent.settings.numberStyle = 'short'
  return state
}

describe('export et import', () => {
  it('aller-retour sans perte, accents compris', () => {
    const state = sample()
    const result = parseExport(exportSave(state, 5000), 9000, rng)
    expect(result).toEqual({ ok: true, state, savedAt: 5000 })
  })

  it('tolère les espaces et retours à la ligne ajoutés par une messagerie', () => {
    const text = exportSave(sample(), 1).replace(/(.{60})/g, '$1\n  ')
    expect(parseExport(`  ${text}\n`, 2, rng).ok).toBe(true)
  })

  it('refuse proprement ce qui n’est pas une sauvegarde intacte', () => {
    const text = exportSave(sample(), 1)
    const error = (value: string) => {
      const result = parseExport(value, 2, rng)
      return result.ok ? null : result.error
    }
    expect(error('   ')).toBe('empty')
    expect(error('coucou')).toBe('format')
    expect(error(text.slice(0, -20))).toBe('damaged')
    expect(error(text.slice(0, 40) + 'A' + text.slice(41))).toBe('damaged')
    expect(error(`${text}.x`)).toBe('damaged')
  })

  it('refuse une partie venant d’une version plus récente du jeu', () => {
    // Même encodage que l'export, avec une version inconnue.
    const body = btoa(JSON.stringify({ version: 999, savedAt: 1, state: {} }))
    let hash = 0x811c9dc5
    for (let i = 0; i < body.length; i++) hash = Math.imul(hash ^ body.charCodeAt(i), 0x01000193)
    const text = `DD1.${body}.${(hash >>> 0).toString(16).padStart(8, '0')}`
    expect(parseExport(text, 2, rng)).toEqual({ ok: false, error: 'tooRecent' })
  })
})
