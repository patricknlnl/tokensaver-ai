// Search in the old conversation after a compaction (on: KS_STAND). The summary gets short (KS_WOORDEN); the whole conversation goes to a file of
// blocks per chat, and the model searches it by words (BM25) with a tool of the plugin. Measured 22 Dec 2026 on 12 real conversations (toernooi/venster/
// aanvulproef.py, 120 questions): the engine's own summary (17,000 characters) 108 right, 700 words 110, 700 words with search 120, 350 with search 118,
// 150 with search 113. The numbers (KS_*) live in hooks/tabel-data.ts.
import { waarde } from './tabel'

export const ZOEK_NAAM = 'search_earlier'
export const ZOEK_TOOL = 'mcp__tokensaver-ai__search_earlier'
export const ZOEK_TEKST =
  'Searches the part of this conversation that was summarized: everything the person and you said, every command with its output. Use it when the summary lacks something you need: ' +
  'an exact value, a name, a path, what was tried and why, what the person asked or decided. Search before you ask the person again, guess, or redo work. ' +
  'query: the words that would stand in that passage (names, file names, numbers, in the language of the conversation), not a question. chat: only when the summary names one.'
export const ZOEK_SCHEMA = {
  type: 'object',
  properties: { query: { type: 'string' }, chat: { type: 'string' } },
  required: ['query'],
} as const

/** LeanMap/kortsamen: 1 on, 0 off; without a choice of the person the table decides. */
export const leesKortSamen = (s: string): boolean => (/^[01]$/.test(s.trim()) ? s.trim() === '1' : waarde<number>('KS_STAND') === 1)

/** What the summarizer hears on top of its own instructions; what the person asked for with /compact stays first. It writes the line about searching
 * (verwijzing) itself: a summary the plugin changes loses the engine's handle, and the person then sees it as a message of their own. */
export const kortInstructie = (chat: string, eigen?: string): string =>
  `${eigen?.trim() ? `${eigen.trim()}\n\n` : ''}Keep this summary short: at most ${waarde<number>('KS_WOORDEN')} words in all, whatever length or list of sections was asked for above. ` +
  'The whole conversation stays searchable afterwards, so leave out quotes, code, lists of every message and the story of how things went. Keep what is needed to carry on: ' +
  'the goal, what the person asked and decided (their standing rules too), what is done, what was found, what is left and the very next step, and the names of files, ids and exact values that matter. Dense, no introduction. ' +
  'Three things get lost easily and are not counted in that limit; give each its own short list, and take over what an earlier summary listed there until it is really settled: ' +
  '(1) questions and remarks of the person that have no answer yet, in their own words; (2) what was found, changed or went wrong that the person has not been told yet, and what they still have to say yes to; ' +
  '(3) the task list, if there is one: every step as it was last worded, with its status. ' +
  'Write the summary in the language the person writes in in this conversation, headings too, also when an earlier summary was in another language; leave names, paths, commands, exact values and tags as they are. ' +
  `Required, and not counted in that limit: inside your <summary>, right after its text, copy this line once, character for character: ${verwijzing(chat)}`

const MERK = 'tokensaver.ai: this summary is short on purpose.'
/** The line behind the summary that says the rest can be searched, and in which file (chat): a forked chat has another id than the one that wrote it. */
export const verwijzing = (chat: string): string =>
  `[${MERK} Everything said, run and returned before it can be searched: ${ZOEK_TOOL} with query "<words>" and chat "${chat}". Search there before you ask the person again, guess, or redo work.]`

type Samen = { role: string; text: string; toolResults?: readonly unknown[] }
/** Did the summarizer copy the line for this chat itself? Then the summary stays the engine's own, and hidden. */
export const heeftVerwijzing = (tekst: string, chat: string): boolean => tekst.replace(/\s+/g, ' ').includes(verwijzing(chat))

/** The compacted messages with that line behind the summary (the person's first message with text), once: untouched when the summarizer wrote it.
 * Null when there is no summary to put it behind. */
export const metVerwijzing = <T extends Samen>(rij: readonly T[], chat: string): (T | { role: string; text: string; toolUses: [] })[] | null => {
  const i = rij.findIndex(b => b.role === 'user' && b.text.trim() !== '' && !b.toolResults?.length)
  if (i < 0) return null
  if (heeftVerwijzing((rij[i] as T).text, chat)) return [...rij]

  return rij.map((b, j) => (j === i ? { role: b.role, text: `${b.text}\n\n${verwijzing(chat)}`, toolUses: [] as [] } : b))
}

/** The chat whose file an earlier summary in these messages points at; '' when none does. */
export const bronChat = (rij: readonly { text: string }[]): string => {
  for (const b of rij) {
    const i = b.text.lastIndexOf(MERK)
    const m = i < 0 ? null : /and chat "([\w-]{1,40})"/.exec(b.text.slice(i))
    if (m) return m[1] as string
  }

  return ''
}

export type Bericht = { role: string; text: string; toolUses?: readonly { tool_use_id?: string; tool?: string; input?: unknown }[]; toolResults?: readonly { tool_use_id?: string; text?: string }[] }

export const SCHEIDING = '\n\u241e\n'

/** Removes the system reminders and the outer spaces. */
const schoon = (s: string): string => s.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim()

/** Start and end stay, the middle becomes a note with the number of characters left out. */
const kniptMidden = (s: string, max: number): string => {
  if (s.length <= max) return s
  const kop = Math.ceil(max / 2)
  const staart = max - kop

  return `${s.slice(0, kop)} […${s.length - max} characters left out…] ${s.slice(s.length - staart)}`
}

/** One block per non-empty text, tool use and tool result, in order. */
export const gesprekBlokken = (m: readonly Bericht[]): string[] => {
  const uit: string[] = []
  const eigen = new Set<string | undefined>() // what this search itself gave back is in the file already
  for (const b of m) {
    const tekst = schoon(b.text ?? '')
    if (tekst) uit.push(`${b.role === 'user' ? 'PERSON' : 'CLAUDE'}: ${tekst}`)
    for (const u of b.toolUses ?? []) {
      if (u.tool === ZOEK_TOOL) {
        eigen.add(u.tool_use_id)
        continue
      }
      const json = JSON.stringify(u.input) ?? 'null'
      uit.push(`CALL ${u.tool ?? '?'}: ${kniptMidden(json, waarde<number>('KS_OPDRACHT_MAX'))}`)
    }
    for (const r of b.toolResults ?? []) {
      if (r.tool_use_id !== undefined && eigen.has(r.tool_use_id)) continue
      const uitslag = schoon(r.text ?? '')
      if (uitslag) uit.push(`RESULT: ${kniptMidden(uitslag, waarde<number>('KS_UITSLAG_MAX'))}`)
    }
  }

  return uit
}

/** The old file text plus the blocks it does not hold yet; whole blocks go from the start when the file is too big. */
export const voegErbij = (oud: string, blokken: readonly string[]): string => {
  const bestaand = oud === '' ? [] : oud.split(SCHEIDING)
  const kent = new Set(bestaand)
  const nieuw: string[] = []
  for (const b of blokken) {
    const schone = b.split(SCHEIDING).join('\n')
    if (schone === '' || kent.has(schone)) continue
    kent.add(schone)
    nieuw.push(schone)
  }
  const alles = [...bestaand, ...nieuw]
  const max = waarde<number>('KS_BESTAND_MAX')
  let lengte = alles.reduce((n, s) => n + s.length, 0) + SCHEIDING.length * Math.max(0, alles.length - 1)
  let eerste = 0
  while (lengte > max && eerste < alles.length) {
    lengte -= alles[eerste]!.length + (eerste < alles.length - 1 ? SCHEIDING.length : 0)
    eerste++
  }

  return alles.slice(eerste).join(SCHEIDING)
}

const woord = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) ?? []

/** The label of a block ("PERSON", "CLAUDE", "CALL Bash", "RESULT"), used for the start of later pieces. */
const label = (b: string): string => {
  const i = b.indexOf(': ')

  return i > 0 && !b.slice(0, i).includes('\n') ? b.slice(0, i) : ''
}

/** Pieces of one block, at most KS_STUK characters each; a cut prefers a line end in the last third. */
const knip = (b: string): string[] => {
  const max = waarde<number>('KS_STUK')
  const naam = label(b)
  const uit: string[] = []
  let van = 0
  while (van < b.length) {
    const pre = uit.length === 0 ? '' : `${naam} (cont.): `
    const m = max - pre.length
    let eind = b.length - van <= m ? b.length : van + m
    if (eind < b.length) {
      const nl = b.lastIndexOf('\n', eind - 1)
      if (nl >= van + Math.floor((2 * m) / 3)) eind = nl + 1
    }
    uit.push(pre + b.slice(van, eind))
    van = eind
  }

  return uit
}

/** The best pieces for the words of the question (BM25), best first; nr is the place, van the number of pieces in the file. */
export const zoekStukken = (tekst: string, vraag: string): { nr: number; van: number; stuk: string }[] => {
  const stukken = tekst.split(SCHEIDING).flatMap(knip)
  const n = stukken.length
  const vragen = [...new Set(woord(vraag))]
  if (n === 0 || vragen.length === 0) return []
  const k1 = 1.2
  const b = 0.75
  const woorden = stukken.map(woord)
  const gemiddeld = woorden.reduce((t, w) => t + w.length, 0) / n || 1
  const tellingen = woorden.map(w => {
    const m = new Map<string, number>()
    for (const x of w) if (vragen.includes(x)) m.set(x, (m.get(x) ?? 0) + 1)

    return m
  })
  const scores = new Map<number, number>()
  for (const q of vragen) {
    const df = tellingen.reduce((t, m) => t + (m.has(q) ? 1 : 0), 0)
    if (df === 0) continue
    const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5))
    tellingen.forEach((m, idx) => {
      const tf = m.get(q)
      if (!tf) return
      const noemer = tf + k1 * (1 - b + (b * (woorden[idx] as string[]).length) / gemiddeld)
      scores.set(idx, (scores.get(idx) ?? 0) + (idf * tf * (k1 + 1)) / noemer)
    })
  }
  const top = waarde<number>('KS_TOP')

  return [...scores]
    .filter(([, score]) => score > 0)
    .sort(([ia, sa], [ib, sb]) => sb - sa || ib - ia)
    .slice(0, top)
    .map(([idx], i) => ({ nr: i + 1, van: n, stuk: stukken[idx] as string }))
}

/** The answer of the search tool. */
export const zoekTekst = (tekst: string, vraag: string): string => {
  const gevonden = zoekStukken(tekst, vraag)
  if (gevonden.length === 0) return 'Nothing in the earlier conversation holds these words. Try other words (names, file names, numbers, the language the person writes in).'

  return gevonden.map(g => `[piece ${g.nr} of ${g.van}]\n${g.stuk}`).join('\n---\n')
}
