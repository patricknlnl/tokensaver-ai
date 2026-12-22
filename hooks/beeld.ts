// Trial: a text file given to the model as images (beeld.py draws them). An image costs width x height / 750 tokens whatever
// is on it. Measured on 3 December 2026 (VERSLAG): the main chat's model Fable read Verdana 8 pixels 279 of 280 fields right;
// Sonnet needs 16 pixels to read without error. Off unless the file LeanMap/beeld holds 1.
import { alles, waarde } from './tabel'

export const BEELD_NAAM = 'beeld'
export const BEELD_TOOL = 'mcp__tokensaver-ai__beeld'
export const BEELD_TEKST =
  'Trial. Reads a text file (code, a log, a kept output) and returns it as images of the text, for far fewer tokens than Read. For reading to understand: ' +
  'what a file does, where something is. Not for text you will copy exactly (a number, a name, a line you will edit): a character can be misread without a sign, ' +
  'so read those lines with Read. path: absolute; offset: first line (default 1); limit: number of lines (default 400).'
export const BEELD_SCHEMA = {
  type: 'object',
  properties: { path: { type: 'string' }, offset: { type: 'number' }, limit: { type: 'number' } },
  required: ['path'],
}

// Dense letters only for a model that was measured to read them; anything else gets the large ones. A subagent gets them
// only when its own model is known to be Fable (hulpModel: the model its last request ran on), never on the main chat's.
// Sonnet gets Verdana 11 ('midden'): on 5 December 2026 (toernooi/groot) four Sonnet readers read three files of 200 kB in it 80 of 80
// right, for about 40% fewer tokens than the large letters (Verdana 8 gave Sonnet 7 real misreadings in prose, Verdana 10 four).
// Opus gets Verdana 11 too: on 17 December 2026 (toernooi/beeld5) an Opus reader read five files in it 69 of 69 exact answers right
// (one run); with the large letters an image only paid off from about 3000 characters, with these from about 1000.
export const beeldStand = (model: string, isHulp: boolean, hulpModel = ''): 'dicht' | 'midden' | 'veilig' =>
  waarde<'dicht' | 'midden' | 'veilig'>('BEELD_STAND', isHulp ? hulpModel : model)

// The table's keys that beeld.py reads (the layout and the letters): passed to it as BEELD_TABEL, from the table as it is now.
const BEELD_PY = /^(BREED|HOOG|MAX|KOLOMMEN|GOOT|OM|CIJFERNR|NUMMERS|MAX_ONTBREKEND|STAND_[A-Z0-9]+_(LETTER|PX|STRAKKER))$/
/** The environment for a beeld.py run in the letters and layout of this model: { BEELD_TABEL: JSON of those keys }. */
export const beeldEnv = (model: string): Record<string, string> => ({
  BEELD_TABEL: JSON.stringify(Object.fromEntries(Object.entries(alles(model)).filter(([k]) => BEELD_PY.test(k)))),
})

// The same path however it was written: one key for 'read as images only' and for the Read or Edit that follows.
export const padSleutel = (pad: string) => pad.replaceAll('\\', '/').replace(/\/+/g, '/').toLowerCase()
// For the log: which file it was without its name (the log holds no names or text): a short number of the path and the extension.
export const padMerk = (pad: string) => {
  let h = 5381
  for (const c of padSleutel(pad)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0
  const punt = /\.([A-Za-z0-9]{1,8})$/.exec(pad)

  return { id: h.toString(36), ext: punt ? (punt[1] as string).toLowerCase() : '' }
}
export const EERST_LEZEN = (pad: string) =>
  `You read ${pad} only as images, and a character in an image can be misread without a sign. Read the lines you are about to change with Read, then make this change again.`
// What the same characters would have cost as text. Measured on Fable on 3 December 2026 (toernooi/beeld3): Python 1.94, Dutch prose 2.04,
// a log 1.61 to 1.69 characters a token; 2.05 is the plugin's own figure from 1,498 tool results and is on the careful side of those.
// Before 0.34.1 this was 3, a guess, which counted the saving about a third too low. The image's price is the formula.
export const TEKENS_PER_TOKEN = waarde<number>('TEKENS_PER_TOKEN')

// Enforced (0.34.0, every model since 0.35.0): a Read of a whole text or code file is answered with images, in the letters
// beeldStand gives: the main chat on Fable the dense ones (about a fifth of the tokens), anything else the large ones.
// Not: a part (offset, limit, pages), a file too small to pay, the saver's own files and the instructions and memory files
// a model must take in to the letter, and a file this chat already read or changed as text.
// From what size: not a number of lines but the sum itself (loontBeeld): the images plus the line of text that comes with them
// must cost at most 70% of the text. By the formula that turns at about 650 characters in the dense letters and about 1,300
// in the large ones; under MIN_TEKENS nothing is drawn at all, so a tiny file does not cost a start of Python.
export const MIN_TEKENS = waarde<number>('MIN_TEKENS')
export const KOP_TOKENS = waarde<number>('KOP_TOKENS')
export const DWING_SOORT = /\.(?:tsx?|jsx?|mjs|cjs|py|md|txt|json|s?css|html?|java|kt|go|rs|c|h|cpp|hpp|cs|php|rb|sh|ps1|ya?ml|toml|sql|xml|log|csv|vue|svelte|swift)$/i
export const DWING_NIET = /(?:^|[\\/])(?:claude(?:\.local)?|agents|memory|skill|gemini)\.md$|[\\/]\.claude[\\/]|[\\/]memory[\\/]|[\\/]LeanMap[\\/]/i
// The memory of the chat before a compaction (geheugen.mjs) and a long pasted message (plak.ts) are made to be read as images.
// Beta (0.40.0): from this many characters the memory index goes to a file that Read gives back as images.
export const INDEX_VANAF = waarde<number>('INDEX_VANAF')
export const indexRegel = (pad: string, regels: number) =>
  `[tokensaver.ai: the memory index (${regels} lines, one line per memory) is kept in ${pad} . Read that file whole, once, before you do anything else in this chat and again after every compaction: it comes back as images of the text. Before you rely on an exact name from it, Read the memory file it points to.]`
// The memory files in a context block's text, each replaced by the line that points to its file. Left alone when the text
// does not hold a file to the letter.
export const indexUit = (tekst: string, files: readonly { kind: string; content: string }[], padVan: (n: number) => string, model = '') => {
  const schrijf: [string, string][] = []
  let uit = tekst
  const vanaf = waarde<number>('INDEX_VANAF', model)
  for (const f of files) {
    if (f.kind !== 'AutoMem' || f.content.length < vanaf || !uit.includes(f.content)) continue
    const pad = padVan(schrijf.length)
    schrijf.push([pad, f.content])
    uit = uit.replace(f.content, () => indexRegel(pad, f.content.split('\n').length))
  }
  return { tekst: uit, schrijf }
}
export const GEHEUGEN = /[\\/]LeanMap[\\/](?:geheugen|plak)[\\/][\w-]+\.txt$/i
/** LeanMap/beeld: '1' reads as images on Fable only, '2' on Fable and Opus; anything else is off. A subagent counts by its own model. */
export const beeldKeuze = (inhoud: string): '' | '1' | '2' => {
  const t = inhoud.trim()
  return t === '1' || t === '2' ? t : ''
}
// Images for this model by the program on its own: the table says so (BEELD_AUTO), and only for a model with a measured letter
// (not the safe one). The user's switch: '2' adds the models in the middle letter (Opus), '1' and '0' only the dense one (Fable).
export const beeldVoorModel = (keuze: string, model: string, isHulp: boolean, hulpModel = '') => {
  const m = isHulp ? hulpModel : model
  const stand = waarde<string>('BEELD_STAND', m)
  return waarde<boolean>('BEELD_AUTO', m) && stand !== 'veilig' && (stand === 'dicht' || keuze === '2')
}
export const magDwingen = (model: string, isHulp: boolean, i: { file_path?: unknown; offset?: unknown; limit?: unknown; pages?: unknown }) =>
  typeof model === 'string' &&
  typeof isHulp === 'boolean' &&
  typeof i.file_path === 'string' &&
  i.offset === undefined &&
  i.limit === undefined &&
  i.pages === undefined &&
  DWING_SOORT.test(i.file_path) &&
  (!DWING_NIET.test(i.file_path) || GEHEUGEN.test(i.file_path)) &&
  waarde<boolean>('BEELD_DWING', model)
// Images, with the line of text that comes with them, must cost clearly less than the text, or the text is given.
export const loontBeeld = (u: { tekens: number; tokens: number }, model = '') =>
  u.tokens + waarde<number>('KOP_TOKENS', model) <= (waarde<number>('LOONT_FACTOR', model) * u.tekens) / waarde<number>('TEKENS_PER_TOKEN', model)
export const DWING_KOP = (kop: string) =>
  `${kop} You asked for this file with Read and got it as images, which cost far fewer tokens. To change it or to copy from it exactly: Read the lines you need with offset and limit, or Read the file once more to get all of it as text.`

// Trial (0.36.0): the long output of a command, where it was not shortened, goes to the main chat on Fable as one image of the
// text. Bash and PowerShell themselves give an output that is an image (a data: address in stdout, isImage) to the model as an
// image, so the command runs as always and only what the model gets back changes. The first line in the image says where the text is.
export const UITVOER_KOP = (pad: string) => `[tokensaver.ai: this output is an image of the text; a character may be misread. The exact text: Read ${pad} with offset and limit.]`
export const magUitvoerBeeld = (model: string, isHulp: boolean, tekens: number, hulpModel = '', keuze = '') =>
  beeldVoorModel(keuze, model, isHulp, hulpModel) && tekens >= waarde<number>('MIN_TEKENS', isHulp ? hulpModel : model)

/** beeld.py's exit code when too much of the text has no glyph in its font (Chinese, emoji): it draws nothing and the text goes as text. */
export const GEEN_GLYPHS = waarde<number>('GEEN_GLYPHS')
export type BeeldUit = { paginas: string[]; regels: number; tekens: number; tokens: number; kolommen: number; volgende: number; bereik?: [number, number][][]; vervangen?: number; nummers?: number }
/** Per image, per column: the file's first and last line on it. Anything else is dropped (an older beeld.py gives none). */
const goedBereik = (x: unknown): [number, number][][] | undefined =>
  Array.isArray(x) &&
  x.every(p => Array.isArray(p) && p.every(k => Array.isArray(k) && k.length === 2 && k.every(n => Number.isInteger(n) && n > 0)))
    ? (x as [number, number][][])
    : undefined
/** Which lines are on which image, so a fact can be checked with Read on exactly its line: "image 1: 1-120 | 121-240; ...". */
export const bereikTekst = (b: [number, number][][] | undefined): string =>
  b?.length ? ` Lines on each image${b.some(p => p.length > 1) ? ', column by column' : ''}: ${b.map((p, i) => `${i + 1}: ${p.map(([v, t]) => (v === t ? `${v}` : `${v}-${t}`)).join(' | ')}`).join('; ')}.` : ''
export const leesBeeldUit = (stdout: string): BeeldUit | null => {
  try {
    const j = JSON.parse(stdout.trim().split('\n').pop() ?? '') as Partial<BeeldUit>
    if (!Array.isArray(j.paginas) || !j.paginas.length || !j.paginas.every(p => typeof p === 'string')) return null
    const g = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0)

    return { paginas: j.paginas, regels: g(j.regels), tekens: g(j.tekens), tokens: g(j.tokens), kolommen: g(j.kolommen) || 1, volgende: g(j.volgende), bereik: goedBereik(j.bereik), vervangen: g(j.vervangen), nummers: g(j.nummers) }
  } catch {
    return null
  }
}

export const beeldKop = (pad: string, eerste: number, u: BeeldUit) =>
  `${u.regels} lines of ${pad} from line ${eerste}, as ${u.paginas.length} image${u.paginas.length === 1 ? '' : 's'}` +
  (u.kolommen > 1 ? `, each ${u.kolommen} columns: read a column top to bottom, then the next one to its right` : '') +
  `. ${u.volgende ? `More: offset ${u.volgende}.` : 'That is the end of the file.'}` +
  bereikTekst(u.bereik) +
  // beeld.py writes the line number at the end of about every fifth line
  (u.nummers ? ' A blue number at the right end of a row is the number of that line in the file, not part of its text.' : '') +
  // beeld.py draws a character its font has no glyph for as its escape: said here, or the model takes the escape for the file's text
  (u.vervangen ? ` Characters the font cannot draw (${u.vervangen}) are written as escapes such as \\u2192; the file has the characters themselves.` : '') +
  ' A character may be misread: anything you will copy exactly, read with Read (offset and limit on its line).'

/** The compaction window the plugin sets: the file's number, or 200,000 when the plugin may work here (`mag`: credit) and the person set none. */
export const kiesVenster = (bestand: string | null, eigen: string | undefined, mag: boolean): string | null => {
  if (bestand !== null) {
    const n = Math.floor(Number(bestand.trim()))
    return Number.isFinite(n) && n >= waarde<number>('VENSTER_MIN') && n <= waarde<number>('VENSTER_MAX') ? String(n) : null
  }
  return mag && !eigen ? String(waarde<number>('VENSTER_STAND')) : null
}

const LINK = /https?:\/\/[^\s"'<>)\]]+/g
const EXACT = /https?:\/\/[^\s"'<>)\]]+|\b(?=[\w.:-]*\d)(?=[\w.:-]*[A-Za-z_])\w[\w.:-]*\w\b|\b\d{4,}\b/g
/** What a misread in an image would break when it is used in a next call: links, ids, element refs and long numbers, exactly as they
 * stand in the text, one line each as `<line number>: <values>`. `alleenLinks`: links only (a web page is full of numbers). */
export const exacteLijst = (tekst: string, alleenLinks = false): string =>
  tekst
    .split('\n')
    .map((r, n) => {
      const g = [...new Set(r.match(alleenLinks ? LINK : EXACT) ?? [])]
      return g.length > 0 ? `${n + 1}: ${g.join(' ')}` : ''
    })
    .filter(Boolean)
    .join('\n')

// Numbers and codes: a link, or a run of letters, digits and . , : / - _ % that has a digit in it.
const WAARDE = /https?:\/\/[^\s"'<>)\]]+|[\p{L}\p{N}_.,:\/%-]+/gu
// Characters that do not belong to a value at either end: a sentence's full stop, a comma, a colon, a slash, a dash.
const WAARDE_RAND = /^[.,:\/-]+|[.,:\/-]+$/g
const isWaarde = (w: string) => /^https?:\/\//.test(w) || /\p{Nd}/u.test(w)
// Words kept around a value on a line that has more than one (WOORDEN_VOOR, WOORDEN_NA in the table): which number belongs to what stands before and after it.
/** Numbers and codes, not words, exactly as they stand in the text, one line each as `<line number>: <values>`; `eerste` is the number
 * of the first line. The image carries the number of each of these lines (CIJFERNR in beeld.py), so list and image meet on the line.
 * With `woorden`, a line with more than one value gives each with the words around it, as they stand, and … where words were left
 * out. Measured on 18 December 2026 (swebench/METINGEN.md): from bare values readers took the wrong one of the amounts on a line
 * (1, 1, 2 and 5 wrong of 69 with Fable), also with the line's number in the image; with the words 0 and 1. On, though the words
 * cost a third of the saving on text with many amounts (35% to 57% of the price as text). */
export const cijferLijst = (tekst: string, eerste = 1, woorden = true, model = ''): string =>
  tekst
    .split('\n')
    .map((r, n) => {
      const g = [...new Set((r.match(WAARDE) ?? []).map(w => w.replace(WAARDE_RAND, '')))].filter(isWaarde)
      if (g.length === 0) return ''
      if (g.length === 1 || !woorden) return `${n + eerste}: ${g.join(' ')}`
      const w = r.split(/\s+/).filter(Boolean)
      const mee = w.map(() => false)
      const voor = waarde<number>('WOORDEN_VOOR', model)
      const na = waarde<number>('WOORDEN_NA', model)
      w.forEach((x, i) => {
        if (!(x.match(WAARDE) ?? []).some(isWaarde)) return
        for (let j = Math.max(0, i - voor); j <= Math.min(w.length - 1, i + na); j++) mee[j] = true
      })
      const uit: string[] = []
      w.forEach((x, i) => {
        if (mee[i]) uit.push(x)
        else if (i > 0 && mee[i - 1]) uit.push('…')
      })
      return `${n + eerste}: ${uit.join(' ')}`
    })
    .filter(Boolean)
    .join('\n')

// Very common function words of the languages the model knows well (a word that is in two of them counts once).
const VEEL_GEBRUIKT = new Set([
  // English
  'the', 'and', 'of', 'to', 'in', 'is', 'that', 'it', 'for', 'with', 'on', 'as', 'are', 'was', 'be', 'this', 'have', 'from', 'or', 'by', 'not', 'you', 'they', 'we', 'at',
  // Dutch
  'de', 'het', 'een', 'en', 'van', 'ik', 'je', 'dat', 'die', 'niet', 'zijn', 'op', 'te', 'met', 'voor', 'er', 'maar', 'ook', 'aan', 'dit', 'naar', 'wat', 'hij', 'wij', 'bij', 'nog',
  // German
  'der', 'und', 'das', 'ist', 'nicht', 'ich', 'sie', 'es', 'mit', 'von', 'zu', 'ein', 'eine', 'auf', 'für', 'dem', 'den', 'sich', 'auch', 'im', 'dass', 'wir', 'oder', 'aber', 'wie',
  // French
  'le', 'la', 'les', 'des', 'et', 'un', 'une', 'du', 'que', 'qui', 'est', 'pour', 'dans', 'pas', 'ce', 'il', 'sur', 'au', 'avec', 'ne', 'nous', 'vous', 'plus',
  // Spanish
  'el', 'los', 'las', 'y', 'es', 'por', 'con', 'para', 'del', 'su', 'al', 'lo', 'como', 'más', 'pero', 'sus', 'le', 'ya',
  // Italian
  'il', 'di', 'che', 'e', 'per', 'non', 'sono', 'della', 'nel', 'anche', 'come', 'più', 'questo', 'gli', 'ma', 'ci', 'si',
  // Portuguese
  'o', 'os', 'do', 'da', 'em', 'um', 'uma', 'na', 'no', 'ao', 'dos', 'é',
])
/** Images only for a language the model knows well. Code and data always pass; a text needs at least 12% of its first words to be common function words. */
export const bekendeTaal = (tekst: string, pad: string, model = ''): boolean => {
  if (!/\.(?:md|txt|html?)$/i.test(pad)) return true
  const woorden = tekst.slice(0, waarde<number>('BEKENDE_TAAL_TEKENS', model)).toLowerCase().match(/\p{L}+/gu) ?? []
  if (woorden.length < waarde<number>('BEKENDE_TAAL_WOORDEN', model)) return true

  return woorden.filter(w => VEEL_GEBRUIKT.has(w)).length >= waarde<number>('BEKENDE_TAAL_AANDEEL', model) * woorden.length
}
