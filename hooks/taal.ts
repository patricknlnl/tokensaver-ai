// The language the person sees: Dutch or English. Chosen in the panel (LeanMap/taal holds "nl" or "en"); without a choice it follows
// Claude Code's own `language` setting (~/.claude/settings.json): Dutch when that names Dutch, English for anything else. Nothing known:
// English. The runtime's locale says nothing here (it always reports en-US).

export type Taal = 'nl' | 'en'
/** The file under LeanMap that keeps the choice. */
export const TAAL_BESTAND = 'taal'
const NL = /^(nl([-_].*)?|dutch|nederlands)$/i
/** The stored choice, or null when the file holds nothing usable. */
export const leesKeuze = (tekst: string | null | undefined): Taal | null => {
  const s = (tekst ?? '').trim().toLowerCase()

  return s === 'nl' || s === 'en' ? s : null
}
/** Pure: stored choice first, then Claude Code's `language` key, then English. */
export const kiesTaal = (opgeslagen: string | null | undefined, instellingen: string | null | undefined): Taal => {
  const k = leesKeuze(opgeslagen)
  if (k) return k
  try {
    const o = JSON.parse(instellingen ?? '') as { language?: unknown } | null
    const l = o && typeof o === 'object' && typeof o.language === 'string' ? o.language.trim() : ''
    if (l) return NL.test(l) ? 'nl' : 'en'
  } catch {
    // no settings or not JSON
  }

  return 'en'
}

let nu: Taal = 'en'
export const taal = () => nu
export const zetTaal = (x: Taal) => {
  nu = x
}
/** The text in the language now chosen. */
export const t = (nl: string, en: string) => (nu === 'en' ? en : nl)

/** English names of the parts in the savings list (spaar.ts ONDERDELEN keeps the Dutch). */
export const ONDERDEEL_EN: Record<string, string> = {
  kaart: 'Map of long files',
  browser: 'Lean browser',
  kort: 'Long output shortened',
  start: 'Shorter start of chat and subagent',
  beeld: 'File read as image (trial)',
  begin: "tokensaver's own instructions (cost)",
  model: 'Cheaper model for subagents',
  warm: 'Cache kept warm through a pause',
  pauze: 'Summarised just before a long pause',
  venster: 'Compacted earlier (calculated)',
  eerder: 'Saved earlier, not per part',
}
