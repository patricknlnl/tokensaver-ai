// Beta, off unless LeanMap/keten holds zuinig, gewoon, altijd or 1: "de keten". The expensive main model lets cheap Haiku subagents do the writing and reads
// their work back as one dense image (beeld.py, stand 'dicht'), far fewer tokens than text, to approve it or to pick the best.
// One writer: one subagent builds, the main model checks the diff or the file. Tournament: 2-4 subagents, each in its own folder and
// with its own angle, build the same; all solutions come in one image and the main model picks or mixes.
// Money: only the image part of a chain read counts as a saving, like beeld (counter beeld-tel, action 'keten'). The text, the subagents
// and the cheaper writer models never count (decision of the owner: a cheaper model is no gain of the plugin).
// LeanMap/keten.jsonl and the log book get a line per step as well; audit/besparing-controles.mjs (B60) keeps the counting to the image part.
import { waarde } from './tabel'

export const KETEN_NAAM = 'keten'
export const KETEN_TOOL = 'mcp__tokensaver-ai__keten'
export const UITSLAG_NAAM = 'keten_uitslag'
export const UITSLAG_TOOL = 'mcp__tokensaver-ai__keten_uitslag'

/** The threshold: how heavy work must be before the chain is used. Set on the settings page, kept in LeanMap/keten. */
export type Drempel = 'zuinig' | 'gewoon' | 'altijd' | 'auto'
/** LeanMap/keten: zuinig, gewoon, altijd or auto (no fixed threshold: the model weighs per job whether the chain pays); 1 (the old "on") is gewoon. No file, or anything else, is off (''). */
export const ketenDrempel = (tekst: string): Drempel | '' => {
  const t = tekst.trim()

  return t === '1' ? 'gewoon' : t === 'zuinig' || t === 'gewoon' || t === 'altijd' || t === 'auto' ? t : ''
}
export const ketenGekozen = (tekst: string) => ketenDrempel(tekst) !== ''

export const KETEN_ID = 'tokensaver-ai:keten'
// The chain instruction itself comes signed from the server (verkoop/server/teksten.mjs): a template with one {wanneer} and
// one text per threshold under `keten.<drempel>`. Nothing of it is in this file.
/** The chain instruction for one threshold, from the server's texts; '' when a piece is missing (then nothing is said). */
export const ketenZin = (drempel: Drempel, teksten: Readonly<Record<string, string>> | null | undefined): string => {
  const sjabloon = teksten?.keten
  const w = teksten?.[`keten.${drempel}`]
  if (typeof sjabloon !== 'string' || !sjabloon.includes('{wanneer}') || typeof w !== 'string') return ''

  return sjabloon.replace('{wanneer}', () => w)
}

type Sectie = { id: string; text: string; scope: 'shared' | 'session' }
/** The sections with the chain instruction as the last one, on the session side; never twice. */
export const metKetenZin = (secties: readonly Sectie[], tekst: string): Sectie[] => [
  ...secties.filter(s => s.id !== KETEN_ID),
  { id: KETEN_ID, text: tekst, scope: 'session' },
]

export const KETEN_TEKST =
  'Beta. Reads the work of one or more writers (subagents) as one dense image, for far fewer tokens than text, to approve it or pick the best. ' +
  'oplossingen: list of { naam, pad }; pad is a file, or a folder with git (then its diff against HEAD and its new files). ' +
  'toetsen: true when tests check the work; false gives with the image an exact list, per line, of numbers, short strings and operators, as text. ' +
  'Afterwards report the outcome with keten_uitslag.'
export const KETEN_SCHEMA = {
  type: 'object',
  properties: {
    oplossingen: { type: 'array', items: { type: 'object', properties: { naam: { type: 'string' }, pad: { type: 'string' } }, required: ['pad'] } },
    toetsen: { type: 'boolean' },
  },
  required: ['oplossingen'],
}
export const UITSLAG_TEKST =
  'Beta. Reports the outcome of a keten read: gekozen (number of the chosen solution, 1 for one writer, 0 for mixed or none), ' +
  'uitslag: akkoord (taken as it was), verbeterd (fixed by you) or afgekeurd (rejected); reden: a few words.'
export const UITSLAG_SCHEMA = {
  type: 'object',
  properties: { gekozen: { type: 'number' }, uitslag: { type: 'string', enum: ['akkoord', 'verbeterd', 'afgekeurd'] }, reden: { type: 'string' } },
  required: ['uitslag'],
}
export const UITSLAGEN = new Set(['akkoord', 'verbeterd', 'afgekeurd'])

export type Oplossing = { naam: string; pad: string }
/** The solutions from the tool's input: at most 12, each with a path; a missing name becomes its number. */
export const leesOplossingen = (x: unknown): Oplossing[] =>
  (Array.isArray(x) ? x : [])
    .filter((o): o is { naam?: unknown; pad: string } => !!o && typeof (o as { pad?: unknown }).pad === 'string' && (o as { pad: string }).pad.trim() !== '')
    .slice(0, waarde<number>('KETEN_OPLOSSINGEN'))
    .map((o, i) => ({ naam: typeof o.naam === 'string' && o.naam.trim() ? o.naam.trim().slice(0, 60) : String(i + 1), pad: o.pad.trim() }))

export const kop = (n: number, naam: string) => `===== OPLOSSING ${n}: ${naam} =====`

export type Deel = { naam: string; tekst: string; n?: number; gelijk?: number[] }
/** All solutions in one text, each under its own header; a solution that stands for equal ones names their numbers. */
export const ketenTekst = (delen: readonly Deel[]) =>
  delen.map((d, i) => `${kop(d.n ?? i + 1, d.gelijk?.length ? `${d.naam} (${d.gelijk.length + 1}x, same as ${d.gelijk.join(', ')})` : d.naam)}\n${d.tekst.replace(/\s+$/, '')}\n`).join('\n')

// What makes two solutions the same: in a diff the file names and the added and removed lines, else the whole text; spaces do not count.
const sleutel = (tekst: string) => {
  const r = tekst.split('\n')
  const diff = r.some(x => /^(?:diff --git |@@ )/.test(x))

  return (diff ? r.filter(x => /^(?:[+-]|diff --git )/.test(x) && !/^--- /.test(x)) : r)
    .map(x => x.replace(/\s+/g, ''))
    .filter(x => x !== '' && x !== '+' && x !== '-')
    .join('\n')
}
/** Equal solutions once: the first keeps its number and names the numbers of the ones that are the same. */
export const ontdubbel = (delen: readonly { naam: string; tekst: string }[]): Required<Deel>[] => {
  const gezien = new Map<string, Required<Deel>>()
  const uit: Required<Deel>[] = []
  delen.forEach((d, i) => {
    const k = sleutel(d.tekst)
    const eerder = gezien.get(k)
    if (eerder) return void eerder.gelijk.push(i + 1)
    const nieuw = { naam: d.naam, tekst: d.tekst, n: i + 1, gelijk: [] as number[] }
    gezien.set(k, nieuw)
    uit.push(nieuw)
  })

  return uit
}

// The exact characters a misread in an image would hurt: numbers, short strings, comparisons and arithmetic signs.
// Works on any text (no parser): per line of the combined text, so the numbers match the image. In a diff only the added and removed lines.
const TEKENS = /0x[0-9a-fA-F]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?|"(?:[^"\\\n]|\\.){0,20}"|'(?:[^'\\\n]|\\.){0,20}'|`[^`\n]{0,20}`|===|!==|==|!=|<=|>=|=>|->|<<|>>|\*\*|\/\/|&&|\|\||[<>+\-*/%]|\b(?:and|or|not)\b/g
export const letterlijk = (tekst: string): string => {
  const uit: string[] = []
  tekst.split('\n').forEach((regel, i) => {
    if (/^===== OPLOSSING \d+: /.test(regel)) return void uit.push(regel)
    if (/^(?:diff --git|index |@@|\+\+\+ |--- )/.test(regel)) return
    const r = /^[+-]/.test(regel) ? regel.slice(1) : regel
    if (/^\s*(?:\/\/|#)/.test(r)) return // a comment line: no exact values that run
    const gevonden = r.match(TEKENS)?.filter(t => t !== '=>' && t !== '->') ?? []
    if (gevonden.length) uit.push(`${i + 1}: ${gevonden.join(' ')}`)
  })

  return uit.join('\n')
}

/** For the log: the kind of run. */
export const stand = (n: number) => (n > 1 ? 'toernooi' : 'een')

/**
 * The saving of one chain read, per unique solution, in characters: `voor` is the solution's own text as the image shows it (text as
 * tokens), `na` its share of the whole image cost (the header, the exact list and the image tokens). Nothing when the image holds only
 * a part of the text, or there is no text or no token count.
 */
export const ketenTelling = (uniek: readonly { tekst: string }[], tokens: number, kopTekens: number, lijstTekens: number, volgende = 0, model = ''): { voor: number; na: number }[] => {
  const t = uniek.map(u => u.tekst.replace(/\s+$/, '').length)
  const som = t.reduce((a, b) => a + b, 0)
  if (volgende !== 0 || som === 0 || !(tokens > 0)) return []
  const per = waarde<number>('TEKENS_PER_TOKEN', model)
  const na = tokens * per + Math.max(waarde<number>('KOP_TOKENS', model) * per, kopTekens) + lijstTekens

  return t.map(x => ({ voor: x, na: (na * x) / som }))
}
