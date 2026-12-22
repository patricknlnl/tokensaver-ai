// The log book: every request, tool call, compaction, subagent start, turn and setting, one JSON line each in
// LeanMap/logboek/<day>-<chat>-<part>.jsonl. Numbers and kinds only: never a path, a file name, a prompt, an answer or a command.
// `node logboek-rapport.mjs` reads it.
// Measured: the token counts the API reports, durations, the sizes of tool results in characters.
// Calculated: dollars at list prices from those counts, and the saving per part of a request (the same sums the day book keeps).
// Estimated, and named so where they are read: Claude Code's own breakdown of the context, and the parts the day book keeps apart
// as estimates (denk, zelf, fable).
import type { Verbruik } from './geld'

export const LOG_DAGEN = 30 // days a log book is kept, by the date in its name
export const LOG_DEEL = 512 * 1024 // characters per part file; then the next part begins, so no write grows past this
export const LOG_MAX_REGELS = 20_000 // lines waiting in memory at most, should writing fail for a while

/** The loop of an event: 'h' for the main chat, else the subagent's id (letters, digits, - and _ only). */
export const draadNaam = (agentId: string | undefined) => (agentId === undefined || agentId === '' ? 'h' : agentId.replace(/[^\w-]/g, '').slice(0, 24) || 'a')

/** A kind as a log line may hold it: a tool's or a subagent type's name, a model, a setting; anything else becomes 'anders'. */
export const soort = (x: unknown, max = 80) => (typeof x === 'string' && x.length > 0 && x.length <= max && /^[\w.:@/+-]+$/.test(x) ? x : 'anders')

/** A label of the plugin's own (a reason, an action) as a log line may hold it: letters, digits and . > + -; the rest becomes _. */
export const woord = (x: unknown, max = 40) => (typeof x === 'string' ? x.replace(/[^\w.>+-]+/g, '_').slice(0, max) : '') || 'anders'

/** A line of LeanMap/beeld.jsonl as the log book may hold it: numbers, yes or no (1 or 0) and short kinds. Never the file's mark or a message. */
export const schoon = (regel: Record<string, unknown>) => {
  const o: Record<string, number | string> = {}
  for (const [k, v] of Object.entries(regel)) {
    if (['k', 't', 'chat', 'id', 'melding'].includes(k)) continue
    if (typeof v === 'number' && Number.isFinite(v)) o[woord(k, 20)] = v
    else if (typeof v === 'boolean') o[woord(k, 20)] = v ? 1 : 0
    else if (typeof v === 'string') o[woord(k, 20)] = /^[\w.@+-]{0,30}$/.test(v) ? v : 'anders'
  }

  return o
}

/** A text the plugin gives the model (a rule, a tip, a refusal, a prompt of its own): which, for which loop, and how long. Never the text itself. */
export const promptRegel = (agentId: string | undefined, wat: string, tekens: number) => ({ k: 'prompt', d: draadNaam(agentId), wat: woord(wat), tekens })

export const logNaam = (dag: string, chat: string, deel: number) => `${dag}-${chat.replace(/[^\w-]/g, '').slice(0, 8) || 'chat'}-${deel}.jsonl`

/** The part to write on: the highest of this day and chat that is there, else 1. */
export const laatsteDeel = (namen: readonly string[], dag: string, chat: string) => {
  const kop = logNaam(dag, chat, 0).slice(0, -'0.jsonl'.length)
  let n = 1
  for (const x of namen) {
    if (!x.startsWith(kop)) continue
    const m = /^(\d{1,6})\.jsonl$/.exec(x.slice(kop.length))
    if (m) n = Math.max(n, Number(m[1]))
  }

  return n
}

/** A log book from more than `dagen` days before `dag`, by the date in its name; anything else in the folder is left alone. */
export const isOud = (naam: string, dag: string, dagen = LOG_DAGEN) => {
  const m = /^(\d{4}-\d{2}-\d{2})-[\w-]+\.jsonl$/.exec(naam)
  if (!m) return false
  const a = Date.parse(`${m[1]}T00:00:00Z`)
  const b = Date.parse(`${dag}T00:00:00Z`)

  return Number.isFinite(a) && Number.isFinite(b) && b - a > dagen * 864e5
}

/** Dollars to six decimals: a line stays short and its sums still add up to the cent. */
export const r6 = (n: number) => Math.round(n * 1e6) / 1e6

/** Saved in one request, per part: [dollars, tokens], calculated as the day book books it. */
export type Deel = Record<string, [number, number]>
export const deelErbij = (d: Deel | undefined, naam: string, usd: number, tokens: number) => {
  if (!d || !Number.isFinite(usd) || !Number.isFinite(tokens) || (usd === 0 && tokens === 0)) return
  const w = d[naam] ?? [0, 0]
  d[naam] = [w[0] + usd, w[1] + tokens]
}

/** What a request adds to the log: the counts as the API reported them, its price, and what each part saved in it. */
export type VerzoekIn = {
  draad: string
  u: Verbruik
  usd: number | null
  ms: number
  n: number
  deel: Deel
  kas: number
  effort?: unknown
  lager?: boolean
  stop?: unknown
  tools?: number
}
export const verzoekRegel = (x: VerzoekIn) => {
  const b: Record<string, number> = {}
  const bt: Record<string, number> = {}
  for (const [k, [usd, tok]] of Object.entries(x.deel)) {
    if (r6(usd) !== 0) b[k] = r6(usd)
    if (Math.round(tok) !== 0) bt[k] = Math.round(tok)
  }
  const { u } = x

  return {
    k: 'verzoek',
    d: x.draad,
    m: soort(u.model),
    n: x.n,
    in: u.input_tokens,
    cr: u.cache_read_input_tokens,
    cw: u.cache_creation_input_tokens,
    ...(u.ephemeral_1h_input_tokens ? { cw1: u.ephemeral_1h_input_tokens } : {}),
    uit: u.output_tokens,
    usd: x.usd === null ? null : r6(x.usd),
    ms: x.ms,
    ...(Object.keys(b).length ? { b } : {}),
    ...(Object.keys(bt).length ? { bt } : {}),
    ...(r6(x.kas) !== 0 ? { kas: r6(x.kas) } : {}),
    ...(typeof x.effort === 'string' ? { e: soort(x.effort, 12) } : typeof x.effort === 'number' && Number.isFinite(x.effort) ? { e: x.effort } : {}),
    ...(x.lager ? { lager: 1 } : {}),
    ...(typeof x.stop === 'string' ? { stop: soort(x.stop, 30) } : {}),
    ...(x.tools ? { tools: x.tools } : {}),
  }
}

/** What the model reads of a tool's result: characters of text, images, and characters of the context lines after it. From the
 * blocks a hook gave, else the text core set, else the output fields of the result; `ruw` when only the result's JSON was left to count. */
export const toolMaat = (ran: { text?: unknown; content?: unknown; result?: unknown; context?: unknown }) => {
  let tekens = 0
  let beelden = 0
  let ruw = false
  if (Array.isArray(ran.content))
    for (const b of ran.content as { type?: unknown; text?: unknown }[]) {
      if (b?.type === 'image') beelden++
      else if (typeof b?.text === 'string') tekens += b.text.length
    }
  else if (typeof ran.text === 'string') tekens = ran.text.length
  else if (typeof ran.result === 'string') tekens = ran.result.length
  else if (ran.result !== undefined && ran.result !== null && typeof ran.result === 'object') {
    const o = ran.result as { stdout?: unknown; stderr?: unknown; isImage?: unknown }
    const err = typeof o.stderr === 'string' ? o.stderr.length : 0
    // a shell result that is a picture (the output given as an image): the base64 is not text the model reads
    if (typeof o.stdout === 'string' && (o.isImage === true || /^data:image\/[a-z+.-]+;base64,/.test(o.stdout))) {
      beelden = 1
      tekens = err
    } else if (typeof o.stdout === 'string') tekens = o.stdout.length + err
    else {
      try {
        tekens = JSON.stringify(ran.result)?.length ?? 0
      } catch {
        tekens = 0
      }
      ruw = true
    }
  }
  const ctx = Array.isArray(ran.context) ? (ran.context as unknown[]).reduce<number>((n, x) => n + (typeof x === 'string' ? x.length : 0), 0) : 0

  return { tekens, beelden, ctx, ruw }
}

/** The tool's input as the model wrote it, in characters (its JSON, so a little more than the text itself). */
export const invoerMaat = (e: object) => {
  const { tool: _t, tool_use_id: _i, consent: _c, agentId: _a, requestMeta: _r, ...rest } = e as Record<string, unknown>
  try {
    return JSON.stringify(rest)?.length ?? 0
  } catch {
    return 0
  }
}

export const toolRegel = (x: { draad: string; tool: string; ms: number; invoer: number; ran: { text?: unknown; content?: unknown; result?: unknown; context?: unknown; deny?: unknown; isError?: unknown } }) => {
  const m = toolMaat(x.ran)

  return {
    k: 'tool',
    d: x.draad,
    tool: soort(x.tool),
    ms: x.ms,
    in: x.invoer,
    uit: m.tekens,
    ...(m.beelden ? { beelden: m.beelden } : {}),
    ...(m.ctx ? { ctx: m.ctx } : {}),
    ...(m.ruw ? { ruw: 1 } : {}),
    ...(x.ran.deny !== undefined ? { deny: 1 } : {}),
    ...(x.ran.isError ? { fout: 1 } : {}),
  }
}

type Categorie = { id?: string; tokens: number }
type Berichten = { toolCallTokens: number; toolResultTokens: number; attachmentTokens: number; assistantMessageTokens: number; userMessageTokens: number; redirectedContextTokens: number; unattributedTokens: number; toolCallsByType: readonly { name: string; tokens?: number; callTokens: number; resultTokens: number }[] }
export type Opbouw = { totalTokens: number; rawMaxTokens?: number; autoCompactThreshold?: number; categories: readonly Categorie[]; messageBreakdown?: Berichten }

/** A turn of the main chat: how long it took, how many requests, and what its context is made of as Claude Code estimates it
 * (session.usage with breakdown 'summary': counted on this computer, no request). */
export const beurtRegel = (x: { draad?: string; ms: number; reden: string; verzoeken: number; b?: Opbouw | null }) => {
  const b = x.b
  const cat: Record<string, number> = {}
  for (const c of b?.categories ?? []) if (c.id && c.tokens > 0 && !/free_space|buffer/.test(c.id)) cat[soort(c.id, 40)] = Math.round(c.tokens)
  const mb = b?.messageBreakdown
  const tools: Record<string, [number, number]> = {}
  for (const t of [...(mb?.toolCallsByType ?? [])].sort((p, q) => q.callTokens + q.resultTokens - (p.callTokens + p.resultTokens)).slice(0, 15)) tools[soort(t.name)] = [Math.round(t.callTokens), Math.round(t.resultTokens)]

  return {
    k: 'beurt',
    d: x.draad ?? 'h',
    ms: x.ms,
    reden: soort(x.reden, 30),
    verzoeken: x.verzoeken,
    ...(b
      ? {
          ctx: Number.isFinite(b.totalTokens) ? Math.round(b.totalTokens) : null,
          ...(b.rawMaxTokens ? { venster: b.rawMaxTokens } : {}),
          ...(b.autoCompactThreshold ? { drempel: b.autoCompactThreshold } : {}),
          cat,
          ...(mb
            ? {
                msg: {
                  toolCall: mb.toolCallTokens,
                  toolResult: mb.toolResultTokens,
                  bijlage: mb.attachmentTokens,
                  assistent: mb.assistantMessageTokens,
                  gebruiker: mb.userMessageTokens,
                  omgeleid: mb.redirectedContextTokens,
                  overig: mb.unattributedTokens,
                },
                tools,
              }
            : {}),
        }
      : {}),
  }
}

/** The settings as files in LeanMap: kept as they are when short and plain, else only that something is there. */
export const INSTELLINGEN = ['off', 'beeld', 'indexbeeld', 'compactvenster', 'geheugenuit', 'kaartuit', 'hulpmodel', 'hulpdenken', 'uitbesteden', 'eencontrole', 'toernooizin', 'warmhouden', 'denkweg', 'taal', 'nasamen', 'pauzesamen', 'kortsamen', 'lessenlijst'] as const
export const instelWaarde = (ruw: string | null) => {
  if (ruw === null) return null
  const x = ruw.trim()

  return /^[\w.,-]{0,20}$/.test(x) ? x : '?'
}

/** The four counts of a request the plugin or core made apart from the chat's own (a compaction, keeping the cache warm, advice). */
export const tokensVan = (u: { input_tokens: number; output_tokens: number; cache_read_input_tokens: number; cache_creation_input_tokens: number } | null | undefined) =>
  u ? { in: u.input_tokens, cr: u.cache_read_input_tokens, cw: u.cache_creation_input_tokens, uit: u.output_tokens } : {}
