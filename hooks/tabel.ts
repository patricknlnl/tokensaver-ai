// One table for every tunable, per program and per model (the content in hooks/tabel-data.ts): the numbers, switches and choices live there, not in the code.
// Order, later wins: the setting's standaard, the shipped rules, then the user's own rules in the same order. Within a layer:
// (*,*), then (program,*), then (*,model), then (program,model); with several matching model parts the longest one wins.
// The user's rules are a text ({"versie":1,"regels":[...]}) that the caller reads from and writes to LeanMap/tabel.json (register.tsx does the disk I/O).
import { TABEL } from './tabel-data'

export type Soort = 'getal' | 'aan' | 'keuze' | 'tekst'
export type Waarde = number | boolean | string
export type Instelling = { groep: string; soort: Soort; keuzes?: string[]; uitleg: string; uitlegNl?: string; standaard: Waarde }
export type Regel = { programma: string; model: string; waarden: Record<string, Waarde> }
type Tabel = { versie: number; instellingen: Record<string, Instelling>; regels: Regel[] }

const tabel = TABEL as unknown as Tabel
const PROGRAMMAS = ['*', 'claude-code', 'codex']
/** The rules that ship with the plugin: the layer under the user's own rules. */
export const regelsIngebouwd: Regel[] = tabel.regels

/** The program this runs in: the value of TOKENSAVER_PROGRAMMA (the caller reads it), else claude-code. */
export const programma = (env?: string): string => env?.trim() || 'claude-code'

// The user's own rules and the program, as the caller set them with zetLagen; waarde and alles use them by default.
let eigenRegels: Regel[] = []
let programmaNu = programma()
/** Sets the user's own rules (the text of LeanMap/tabel.json, '' for none) and the program (TOKENSAVER_PROGRAMMA). From now on waarde and alles use them. */
export const zetLagen = (eigenTekst: string, prog?: string): void => {
  eigenRegels = leesEigen(eigenTekst)
  programmaNu = programma(prog)
}

const heeftSleutel = (sleutel: string) => Object.prototype.hasOwnProperty.call(tabel.instellingen, sleutel)
const instelling = (sleutel: string): Instelling => {
  if (!heeftSleutel(sleutel)) throw new Error(`tabel: unknown key ${sleutel}`)
  return tabel.instellingen[sleutel] as Instelling
}
/** Does a value have the type its setting says (a keuze must be one of its keuzes)? */
const past = (s: Instelling, v: unknown): boolean =>
  s.soort === 'getal' ? typeof v === 'number' && Number.isFinite(v)
    : s.soort === 'aan' ? typeof v === 'boolean'
    : s.soort === 'keuze' ? typeof v === 'string' && (s.keuzes ?? []).includes(v)
    : typeof v === 'string'

/** Why a rule is not usable, or null when it is. */
const fout = (r: Regel): string | null => {
  if (!r || typeof r !== 'object') return 'not an object'
  if (!PROGRAMMAS.includes(r.programma)) return `programma must be *, claude-code or codex, not ${r.programma}`
  if (typeof r.model !== 'string' || r.model.trim() === '') return 'model must be * or a text'
  if (!r.waarden || typeof r.waarden !== 'object') return 'waarden must be an object'
  for (const [k, v] of Object.entries(r.waarden)) {
    if (!heeftSleutel(k)) return `unknown key ${k}`
    if (!past(instelling(k), v)) return `wrong value for ${k}`
  }
  return null
}

const lengte = (r: Regel) => (r.model === '*' ? 0 : r.model.length)
/** 0: (*,*), 1: (program,*), 2: (*,model), 3: (program,model). */
const rang = (r: Regel) => (r.programma === '*' ? 0 : 1) + (r.model === '*' ? 0 : 2)
const passend = (r: Regel, prog: string, model: string) =>
  (r.programma === '*' || r.programma === prog) && (r.model === '*' || model.includes(r.model))

/** The value of one setting for a model in a program, from the given layers of rules (shipped first, then the user's). No layers: the shipped rules only. */
export const berekenMet = (sleutel: string, model = '', prog = programma(), lagen: Regel[][] = [regelsIngebouwd]): unknown => {
  const s = instelling(sleutel)
  const m = model.toLowerCase()
  let v: unknown = s.standaard
  for (const lijst of lagen) {
    const gevonden = lijst.filter(r => fout(r) === null && passend(r, prog, m)).sort((a, b) => rang(a) - rang(b) || lengte(a) - lengte(b))
    for (const r of gevonden) if (heeftSleutel(sleutel) && Object.prototype.hasOwnProperty.call(r.waarden, sleutel) && past(s, r.waarden[sleutel])) v = r.waarden[sleutel]
  }
  return v
}

/** One setting's value for a model (default: none) in a program (default: zetLagen's, else claude-code), shipped rules and the user's own. Unknown key throws. */
export const waarde = <T>(sleutel: string, model = '', prog = programmaNu): T => berekenMet(sleutel, model, prog, [regelsIngebouwd, eigenRegels]) as T

/** Every setting's value for a model in a program, from the given layers of rules (default: shipped rules and the user's own). */
export const alles = (model = '', prog = programmaNu, lagen: Regel[][] = [regelsIngebouwd, eigenRegels]): Record<string, unknown> =>
  Object.fromEntries(Object.keys(tabel.instellingen).map(k => [k, berekenMet(k, model, prog, lagen)]))

/** The definitions, for a settings page. */
export const instellingen = (): Record<string, Instelling> => tabel.instellingen

/** The user's own rules from the text of LeanMap/tabel.json; a missing or broken text (pass '') gives none, and a rule that is not usable is left out. */
export const leesEigen = (tekst: string): Regel[] => {
  try {
    const j = JSON.parse(tekst)
    const lijst: unknown[] = Array.isArray(j?.regels) ? j.regels : []
    return lijst.filter((r): r is Regel => fout(r as Regel) === null)
  } catch {
    return []
  }
}

/** The new text of LeanMap/tabel.json with an own rule added, replacing an own rule for the same program and model. Throws when the rule is not usable. */
export const zetEigen = (regel: Regel, tekst: string): string => {
  const f = fout(regel)
  if (f) throw new Error(`tabel: ${f}`)
  const nieuw: Regel = { programma: regel.programma, model: regel.model.toLowerCase(), waarden: regel.waarden }
  const lijst = leesEigen(tekst).filter(r => !(r.programma === nieuw.programma && r.model === nieuw.model))
  lijst.push(nieuw)
  return JSON.stringify({ versie: 1, regels: lijst }, null, 2)
}

/** Why a value may not be written for a setting (not its soort, or a number at or below 0 where the default is above 0), or null when it may. */
export const waardeFout = (sleutel: string, v: unknown): string | null => {
  if (!heeftSleutel(sleutel)) return `unknown key ${sleutel}`
  const s = instelling(sleutel)
  if (!past(s, v)) return `wrong value for ${sleutel}`
  if (s.soort === 'getal' && (v as number) <= 0 && (s.standaard as number) > 0) return `${sleutel} must be above 0`
  return null
}

/** The new text of LeanMap/tabel.json without the own rule's value for one setting, for this program and model (the rule goes when nothing is left in it). The text as it was when there is nothing to remove. */
export const wisEigen = (sleutel: string, prog: string, model: string, tekst: string): string => {
  const m = model.toLowerCase()
  const lijst = leesEigen(tekst)
  const eigen = lijst.find(r => r.programma === prog && r.model === m)
  if (!eigen || !Object.prototype.hasOwnProperty.call(eigen.waarden, sleutel)) return tekst
  const { [sleutel]: _weg, ...rest } = eigen.waarden
  const regels = lijst.flatMap(r => (r !== eigen ? [r] : Object.keys(rest).length > 0 ? [{ ...r, waarden: rest }] : []))
  return JSON.stringify({ versie: 1, regels }, null, 2)
}
