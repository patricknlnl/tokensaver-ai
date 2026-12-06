// Is there a newer tokensaver.ai? The website keeps one small file with the newest version (VERSIE in adres.ts); the plugin reads it
// at most once a day, sends nothing along, and only says so: updating stays the person's own step (third-party marketplaces do not
// update by themselves unless the person turns that on).

/** The commands that update it, in a terminal; a restart of Claude Code applies it. */
import { t } from './taal'

export const BIJWERK = 'claude plugin marketplace update tokensaver-ai && claude plugin update tokensaver-ai@tokensaver-ai'
export type VersieStand = { dag: string; nieuwste: string; gemeld: string }

const delen = (v: string) => (/^\d+(\.\d+){0,2}$/.test(v) ? v.split('.').map(Number) : null)
/** True when a is a higher version than b (plain numbers like 0.49.0; anything else is never newer). */
export const nieuwer = (a: string, b: string) => {
  const x = delen(a)
  const y = delen(b)
  if (!x || !y) return false
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0)

  return false
}
/** The version in the website's file ({"versie": "0.50.0"}), or '' when it is not one. */
export const leesNieuwste = (tekst: string) => {
  try {
    const o = JSON.parse(tekst) as { versie?: unknown; version?: unknown } | null
    const v = o?.versie ?? o?.version

    return typeof v === 'string' && delen(v.trim()) ? v.trim() : ''
  } catch {
    return ''
  }
}
export const leesStand = (tekst: string): VersieStand => {
  try {
    const o = JSON.parse(tekst) as Partial<VersieStand> | null
    const s = (x: unknown) => (typeof x === 'string' ? x : '')

    return { dag: s(o?.dag), nieuwste: s(o?.nieuwste), gemeld: s(o?.gemeld) }
  } catch {
    return { dag: '', nieuwste: '', gemeld: '' }
  }
}
/** The line for the panel, or null when this one is the newest. */
export const versieTekst = (eigen: string, nieuwste: string) => (nieuwer(nieuwste, eigen) ? t(`Nieuwe versie ${nieuwste} staat klaar (jij hebt ${eigen}).`, `New version ${nieuwste} is ready (you have ${eigen}).`) : null)

