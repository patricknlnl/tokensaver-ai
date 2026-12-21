// What the saved tokens are worth in dollars, per answered request, so the amount can be checked afterwards.
import { taal } from './taal'
import { waarde } from './tabel'

// Official price list platform.claude.com/docs/en/about-claude/pricing (1 Dec 2026), dollars per million tokens: input, cache read, output.
const PRIJS: Record<string, readonly [number, number, number]> = {
  'claude-fable-5-2': [8, 0.2, 40],
  'claude-mythos-5-2': [8, 0.2, 40],
  'claude-fable-5-1': [10, 0.25, 50],
  'claude-mythos-5-1': [10, 0.25, 50],
  'claude-fable-5': [10, 1, 50],
  'claude-mythos-5': [10, 1, 50],
  'claude-opus-5-5': [4, 0.2, 20],
  'claude-opus-5-6': [4, 0.2, 20],
  'claude-opus-5': [5, 0.5, 25],
  'claude-opus-4-8': [5, 0.5, 25],
  'claude-opus-4-7': [5, 0.5, 25],
  'claude-opus-4-6': [5, 0.5, 25],
  'claude-opus-4-5': [5, 0.5, 25],
  // Opus 4, 4.0 and 4.1 (also claude-opus-4-20250514) are three times dearer than Opus 4.5 and later
  'claude-opus-4': [15, 1.5, 75],
  'claude-sonnet-5-5': [2, 0.1, 10],
  'claude-sonnet-5-6': [2, 0.1, 10],
  'claude-sonnet-5': [2, 0.2, 10],
  'claude-sonnet-4': [3, 0.3, 15],
  'claude-haiku-4-5': [1, 0.1, 5],
}
export const PRIJSDATUM = '7-12-2026'
// The longest name that fits wins; null for a model that is not on the list.
export const prijs = (model: string, context: number): readonly [number, number, number] | null => {
  if (model.startsWith('claude-haiku-5-5')) return context > 100_000 ? [0.5, 0.05, 2.5] : [0.1, 0.01, 0.5]
  const k = Object.keys(PRIJS)
    .filter(x => model.startsWith(x))
    .sort((a, b) => b.length - a.length)[0]

  return k ? (PRIJS[k] as readonly [number, number, number]) : null
}

// Per model: requests, tokens kept out of a cache write (5 minutes and 1 hour; on a cold request also those left out before),
// tokens kept out of a cache read (counted once per request they would have been read again), output tokens, and the dollars those make.
export type Regel = { verzoeken: number; nieuw5: number; nieuw1: number; mee: number; uit: number; usd: number }
export type Geld = {
  v: 1
  sinds: string
  usd: number
  /** Saved tokens that are not in the context now, per loop ('' is the main chat). */
  open: Record<string, number>
  vorigeIn: number
  vorigeUit: number
  /** Saved tokens on a model without a known price: counted, not paid. */
  onbekend: number
  model: Record<string, Regel>
  /** Dollars of `usd` that come from subagents running on a cheaper model than was asked, and over how many requests. */
  modelUsd?: number
  modelVerzoeken?: number
  /** Dollars of `usd` that come from the shorter tool list of each loop (spaar.ts lijstStap); like `modelUsd`, not in the rows. */
  lijstUsd?: number
  /** Dollars of `usd` from compacting earlier (venster.ts), calculated; like `modelUsd`, not in the rows. Below 0 where it cost more. */
  vensterUsd?: number
  /** Dollars of `usd` that extra requests the saver caused cost (below 0); like `lijstUsd`, not in the rows. */
  rondeUsd?: number
  /** Per loop the context it would have had without the plugin's compaction window (venster.ts). */
  schaduw?: Record<string, unknown>
}
export const leegGeld = (sinds: string, vorigeIn = 0, vorigeUit = 0): Geld => ({ v: 1, sinds, usd: 0, open: {}, vorigeIn, vorigeUit, onbekend: 0, model: {} })
export const isGeld = (o: unknown): o is Geld => {
  const g = o as Partial<Geld> | null

  return !!g && g.v === 1 && [g.usd, g.vorigeIn, g.vorigeUit, g.onbekend].every(Number.isFinite) && typeof g.open === 'object' && g.open !== null && typeof g.model === 'object' && g.model !== null
}

export type Verbruik = {
  model: string
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens: number
  cache_creation_input_tokens: number
  ephemeral_5m_input_tokens?: number
  ephemeral_1h_input_tokens?: number
}

// Whether a request wrote the cache for an hour: from the counts the API gives, else the main chat does and a subagent does not.
export const isUur = (u: Verbruik, draad: string) =>
  u.ephemeral_1h_input_tokens || u.ephemeral_5m_input_tokens ? (u.ephemeral_1h_input_tokens ?? 0) >= (u.ephemeral_5m_input_tokens ?? 0) : draad === ''

// A request that wrote its context to the cache anew (the cache had expired, or was new): little of it was read from the cache and
// most was written. What the saver left out before would then have been written again too, at the write price.
export const isKoud = (u: Verbruik) => {
  const ctx = u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens

  return ctx > waarde<number>('KOUD_CTX') && u.cache_creation_input_tokens > ctx / 2 && u.cache_read_input_tokens < ctx / 4
}

// One answered request of one loop. `nuIn` and `nuUit` are this chat's counters now (without the saver minus with it).
// What was saved since the previous request would have been written to the cache in this one; what was saved before
// and is still left out would have been read from the cache again, or written again when the cache was cold (isKoud).
export const stap = (g: Geld, draad: string, u: Verbruik, nuIn: number, nuUit: number): Geld => {
  const dIn = nuIn - g.vorigeIn
  const dUit = nuUit - g.vorigeUit
  const stond = g.open[draad] ?? 0
  const uur = isUur(u, draad)
  const p = prijs(u.model, u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens)
  const open = { ...g.open, [draad]: stond + dIn }
  if (!p) return { ...g, open, vorigeIn: nuIn, vorigeUit: nuUit, onbekend: g.onbekend + dIn }
  const koud = isKoud(u)
  const nieuw = dIn + (koud ? stond : 0)
  const mee = koud ? 0 : stond
  const usd = (nieuw * p[0] * (uur ? 2 : 1.25) + mee * p[1] + dUit * p[2]) / 1e6
  const rij = rijNaam(u.model, u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens)
  const r = g.model[rij] ?? { verzoeken: 0, nieuw5: 0, nieuw1: 0, mee: 0, uit: 0, usd: 0 }
  const regel = { verzoeken: r.verzoeken + 1, nieuw5: r.nieuw5 + (uur ? 0 : nieuw), nieuw1: r.nieuw1 + (uur ? nieuw : 0), mee: r.mee + mee, uit: r.uit + dUit, usd: r.usd + usd }

  return { ...g, usd: g.usd + usd, open, vorigeIn: nuIn, vorigeUit: nuUit, model: { ...g.model, [rij]: regel } }
}

// A model whose price depends on the size of the request (Haiku 5.5 above 100,000 tokens) keeps a row per price, so the rows alone give the amount.
export const GROOT = ' >100k'
export const rijNaam = (model: string, context: number) => (model.startsWith('claude-haiku-5-5') && context > 100_000 ? `${model}${GROOT}` : model)
/** The price of a row of `model` in the cash book. */
export const rijPrijs = (rij: string) => (rij.endsWith(GROOT) ? prijs(rij.slice(0, -GROOT.length), 100_001) : prijs(rij, 0))

// After a summary the loop's context is new: what was left out before is not read again.
export const samengevat = (g: Geld, draad: string): Geld => ({ ...g, open: { ...g.open, [draad]: 0 } })

// Dollars counted apart from the rows: what each loop's shorter tool list saved in one request (below 0 when it cost more).
export const erbij = (g: Geld, usd: number): Geld => (Number.isFinite(usd) && usd !== 0 ? { ...g, usd: g.usd + usd, lijstUsd: (g.lijstUsd ?? 0) + usd } : g)
// Dollars counted apart from the rows: what compacting earlier saved or cost (venster.ts).
export const vensterErbij = (g: Geld, usd: number): Geld => (Number.isFinite(usd) && usd !== 0 ? { ...g, usd: g.usd + usd, vensterUsd: (g.vensterUsd ?? 0) + usd } : g)

// Dollars counted apart from the rows: an extra request the saver caused (the Read of a pasted message or of the memory file), below 0.
export const kostErbij = (g: Geld, usd: number): Geld => (Number.isFinite(usd) && usd !== 0 ? { ...g, usd: g.usd + usd, rondeUsd: (g.rondeUsd ?? 0) + usd } : g)

// The same sum from the rows alone: what a check of the amount does.
export const narekenen = (g: Geld): number =>
  Object.entries(g.model).reduce((som, [model, r]) => {
    const p = rijPrijs(model)

    return p ? som + (r.nieuw5 * p[0] * 1.25 + r.nieuw1 * p[0] * 2 + r.mee * p[1] + r.uit * p[2]) / 1e6 : som
  }, 0)

// How dear a model is, by its name or alias: 4 Fable and Mythos, 3 Opus, 2 Sonnet, 1 Haiku; 0 when unknown.
export const trap = (model: string) => waarde<number>('RANG', model)
const ALIAS: Record<string, string> = { fable: 'claude-fable-5-2', opus: 'claude-opus-5-6', sonnet: 'claude-sonnet-5-6', haiku: 'claude-haiku-5-5' }
export const volNaam = (model: string) => (model.startsWith('claude-') ? model : (ALIAS[model] ?? `claude-${model}`))

// What one request costs on a model, from the counts the API reports; null without a price.
export const kosten = (model: string, u: Verbruik): number | null => {
  const p = prijs(model, u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens)
  if (!p) return null
  const uur = u.ephemeral_1h_input_tokens ?? 0

  return (u.input_tokens * p[0] + (u.cache_creation_input_tokens - uur) * p[0] * 1.25 + uur * p[0] * 2 + u.cache_read_input_tokens * p[1] + u.output_tokens * p[2]) / 1e6
}

// A subagent that was asked on `gevraagd` and ran on a cheaper model: the same tokens at both prices.
// A cheaper model may need more requests for the same work; those are in its own cost, so they lower the saving.
export const modelWinst = (g: Geld, gevraagd: string, u: Verbruik): Geld => {
  const duur = kosten(volNaam(gevraagd), u)
  const echt = kosten(u.model, u)
  if (duur === null || echt === null || duur <= echt) return g

  return { ...g, usd: g.usd + duur - echt, modelUsd: (g.modelUsd ?? 0) + duur - echt, modelVerzoeken: (g.modelVerzoeken ?? 0) + 1 }
}

/** An amount in dollars as the chosen language writes it: '$1,234.50' in English, '$1.234,50' in Dutch; a minus before the sign. */
export const dollar = (n: number, cijfers = 2) => {
  const isEn = taal() === 'en'
  const vast = Math.abs(n).toFixed(cijfers)
  const [heel = '0', deel = ''] = vast.split('.')

  // no minus before an amount that rounds to nought (-$0.00)
  return `${n < 0 && Number(vast) !== 0 ? '-' : ''}$${heel.replace(/\B(?=(\d{3})+$)/g, isEn ? ',' : '.')}${deel ? `${isEn ? '.' : ','}${deel}` : ''}`
}
/** A cash book read back caps what it holds open per thread at what the day book's parts (delen-<chat>.json) hold open there
 * together: a chat from before 0.44.2, or one whose parts file is gone or unreadable, would otherwise book the same tokens left out
 * again with each request as saved, while the day book does not (G08). The careful side: never more, a cost (below 0) stays. */
export const kapOpen = (g: Geld, delen: Record<string, { open: Record<string, number> }> | null): Geld => {
  const som: Record<string, number> = {}
  for (const d of Object.values(delen ?? {})) for (const [k, n] of Object.entries(d.open)) som[k] = (som[k] ?? 0) + n
  let isAnders = false
  const open = Object.fromEntries(
    Object.entries(g.open).map(([k, n]) => {
      const m = Math.min(n, Math.max(0, som[k] ?? 0))
      if (m !== n) isAnders = true

      return [k, m]
    }),
  )

  return isAnders ? { ...g, open } : g
}
