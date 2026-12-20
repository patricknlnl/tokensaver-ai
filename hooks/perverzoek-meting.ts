// What one request cost before the plugin and since, from the person's own chat logs on this computer (only the usage numbers are
// read; no text is kept and nothing leaves the computer). A comparison, not proof: the kind of work can differ between the periods.
// Port of hooks/perverzoek.mjs: the same numbers, run inside the plugin with $ only (no Node.js); it writes the same JSON.
// The panel's reader is hooks/perverzoek.ts; this file only makes the measurement.
import type { EngineInterface } from 'claude-code'
import { type Bestand, bestanden, prijs, regels } from './terugkijk'
import { waarde } from './tabel'

type Vier = { in: number; schrijf: number; lees: number; uit: number }
type Leeg = { verzoeken: number; usd: number; context: number; hulp: { verzoeken: number; usd: number }; deel: Vier; tok: Vier; soort: Record<string, { verzoeken: number; usd: number }> }
type Som = { voor: Leeg; na: Leeg }

// deel: the dollars per kind of token (fresh input, cache writes, cache reads, output); tok: the tokens per kind.
const vier = (): Vier => ({ in: 0, schrijf: 0, lees: 0, uit: 0 })
const leeg = (): Leeg => ({ verzoeken: 0, usd: 0, context: 0, hulp: { verzoeken: 0, usd: 0 }, deel: vier(), tok: vier(), soort: {} })
const getal = (x: unknown): number => (typeof x === 'number' && x > 0 ? x : 0)
export const nieuweSom = (): Som => ({ voor: leeg(), na: leeg() })
export const familie = (m: string) => waarde<string>('FAMILIE', m)

/** The period of the look-back: the start of the period before, the start since the plugin, and the end (ms). */
export type Grens = { voorVan: number; sinds: number; tot: number }

/** One transcript line into the totals of the period it falls in; the same request (message id and request id) only once. */
export const telRegel = (som: Som, regel: string, { voorVan, sinds, tot }: Grens, gezien: Set<string>, isHulp = false) => {
  if (!regel.includes('"usage"')) return
  let j: any
  try { j = JSON.parse(regel) } catch { return }
  const m = j?.message, u = m?.usage, t = Date.parse(j?.timestamp)
  if (!u || typeof m.model !== 'string' || m.model.startsWith('<') || !(t >= voorVan) || t >= tot) return
  const id = `${m.id}|${j.requestId}`
  if (gezien.has(id)) return
  gezien.add(id)
  const [i, s, l, o] = [u.input_tokens, u.cache_creation_input_tokens, u.cache_read_input_tokens, u.output_tokens].map(getal)
  const p = prijs(m.model, i + s + l)
  if (!p) return
  const vak = t < sinds ? som.voor : som.na
  const deel = { in: (i * p[0]) / 1e6, schrijf: (s * p[0] * 1.25) / 1e6, lees: (l * p[1]) / 1e6, uit: (o * p[2]) / 1e6 }
  const usd = deel.in + deel.schrijf + deel.lees + deel.uit
  vak.verzoeken++
  vak.context += i + s + l
  vak.usd += usd
  for (const [k, n] of [['in', i], ['schrijf', s], ['lees', l], ['uit', o]] as const) {
    vak.deel[k] += deel[k]
    vak.tok[k] += n
  }
  // a subagent: its own file, or an old-style sidechain line in the main file
  if (isHulp || j.isSidechain === true) {
    vak.hulp.verzoeken++
    vak.hulp.usd += usd
  }
  // the same counts per kind of chat and model family, so a later comparison puts like against like
  const f = familie(m.model)
  if (f) {
    const sleutel = `${isHulp || j.isSidechain === true ? 'hulp' : 'hoofd'}|${f}`
    const s2 = (vak.soort[sleutel] ??= { verzoeken: 0, usd: 0 })
    s2.verzoeken++
    s2.usd += usd
  }
}

// --- Compacting earlier, looked back on ---
/** Fewer automatic compactions than this for a model family in the period before: its threshold is not known, its chats not counted. */
export const MIN_COMPACT = waarde<number>('MIN_COMPACT')
/** Output of a compaction's own request, on the high side (the log book shows 5,000 to 11,500), so the saving is not overstated. */
export const UIT_SAMENVATTING = waarde<number>('UIT_SAMENVATTING')
/** A compaction counts as caused by the plugin's window only well below the threshold before (near it, it would have come anyway). */
export const ONDER = waarde<number>('ONDER')

type Gebeurtenis = { c: true; t: number; trigger: string; voor: number | null; model: string } | { c: false; t: number; model: string; u: Uur }
type Uur = { i: number; l: number; s: number; e1h: number; e5m: number }
type Lus = { isHulp: boolean; model: string; ev: Gebeurtenis[]; gezien: Set<string> }
/** One loop: a chat's main thread (without old-style sidechain lines) or one subagent's own file. */
export const nieuweLus = (isHulp: boolean): Lus => ({ isHulp, model: '', ev: [], gezien: new Set() })

/**
 * One transcript line into a loop: an automatic compaction in the period before goes by model family (the model of the request
 * before it) into `voorCompact`; requests and compactions since the plugin go into the loop, in order.
 */
export const lusRegel = (lus: Lus, regel: string, { voorVan, sinds, tot }: Grens, voorCompact: Record<string, number[]>) => {
  if (!regel.includes('"usage"') && !regel.includes('compact_boundary')) return
  let j: any
  try { j = JSON.parse(regel) } catch { return }
  if (!lus.isHulp && j?.isSidechain === true) return
  const t = Date.parse(j?.timestamp)
  if (j?.type === 'system' && j.subtype === 'compact_boundary') {
    const n = j.compactMetadata?.preTokens, trigger = j.compactMetadata?.trigger, f = familie(lus.model)
    const voor = typeof n === 'number' && n > 0 ? n : null
    if (t >= voorVan && t < sinds && trigger === 'auto' && voor !== null && f) (voorCompact[f] ||= []).push(voor)
    if (t >= sinds && t < tot) lus.ev.push({ c: true, t, trigger, voor, model: lus.model })
    return
  }
  const m = j?.message, u = m?.usage
  if (!u || typeof m.model !== 'string' || m.model.startsWith('<')) return
  lus.model = m.model
  if (!(t >= sinds) || t >= tot) return
  const id = `${m.id}|${j.requestId}`
  if (lus.gezien.has(id)) return
  lus.gezien.add(id)
  const k = u.cache_creation
  lus.ev.push({ c: false, t, model: m.model, u: { i: getal(u.input_tokens), l: getal(u.cache_read_input_tokens), s: getal(u.cache_creation_input_tokens), e1h: getal(k?.ephemeral_1h_input_tokens), e5m: getal(k?.ephemeral_5m_input_tokens) } })
}

/** The engine's own threshold per model family before the plugin: the median size of its automatic compactions (at least MIN_COMPACT). */
export const drempels = (voorCompact: Record<string, number[]>): Record<string, number> =>
  Object.fromEntries(
    Object.entries(voorCompact)
      .filter(([f, a]) => f && a.length >= waarde<number>('MIN_COMPACT'))
      .map(([f, a]) => [f, [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]]),
  )

// mirrors hooks/venster.ts: a request read cold (its context mostly written again), and what a request's input cost
const isKoud = (u: Uur) => { const ctx = u.i + u.l + u.s; return ctx > waarde<number>('KOUD_CTX') && u.s > ctx / 2 && u.l < ctx / 4 }
const inKost = (u: Uur, p: number[], uur: boolean) => {
  const een = Math.min(u.s, u.e1h)
  const schrijf = een || u.e5m ? (een * 2 + (u.s - een) * 1.25) * p[0] : u.s * p[0] * (uur ? 2 : 1.25)
  return (u.i * p[0] + schrijf + u.l * p[1]) / 1e6
}

/**
 * What compacting earlier saved over these loops (API value), against the threshold per family the engine had before the plugin:
 * the shadow of hooks/venster.ts (vensterStap, vensterCompact). A compaction well below that threshold is the window's; from there
 * the shadow keeps the larger context until it reaches the threshold itself, and the window's compaction is taken off at its cost.
 */
export const vensterTerug = (lussen: { isHulp: boolean; ev: Gebeurtenis[] }[], drempel: Record<string, number>, { onder = waarde<number>('ONDER'), uitSamenvatting = waarde<number>('UIT_SAMENVATTING') } = {}) => {
  const uit = { usd: 0, compacties: 0, verzoeken: 0 }
  for (const { isHulp, ev } of lussen) {
    type Shadow = { s: number; vorige?: number; basis?: number; kost: number; na?: boolean } | null
    let sch: Shadow = null
    let laatste: number[] | null = null // the price of the loop's last request
    for (const e of ev) {
      if (e.c) {
        const T = drempel[familie(e.model)]
        const s = sch ? sch.s : e.voor
        // the real compaction near the threshold, or the shadow at it: it would have come without the window too
        if (e.trigger !== 'auto' || !T || s === null || s >= T || (e.voor ?? s) >= onder * T || !laatste) { sch = null; continue }
        const kost = ((e.voor ?? s) * laatste[1] + uitSamenvatting * laatste[2]) / 1e6
        uit.usd -= kost
        uit.compacties++
        sch = { s, kost, na: true, basis: sch?.basis }
        continue
      }
      const u = e.u, ctx = u.i + u.l + u.s
      const p = prijs(e.model, ctx)
      if (!p) continue
      laatste = p
      if (!sch) continue
      const T = drempel[familie(e.model)]
      if (!T) { sch = null; continue }
      const uurB = u.e1h || u.e5m ? u.e1h >= u.e5m : !isHulp
      const w = p[0] * (uurB ? 2 : 1.25)
      let s = sch.s + (sch.vorige === undefined ? 0 : ctx - sch.vorige)
      let basis = sch.basis
      let usd: number
      if (sch.na) { basis = ctx; usd = (s * p[1]) / 1e6 - inKost(u, p, uurB) }
      else if (s >= T) { const nieuw = Math.max(0, ctx - (sch.vorige ?? ctx)); s = (basis ?? ctx - nieuw) + nieuw; usd = sch.kost + (s * w) / 1e6 - inKost(u, p, uurB) }
      else usd = ((s - ctx) * (isKoud(u) ? w : p[1])) / 1e6
      sch = { s, vorige: ctx, basis, kost: sch.kost }
      uit.usd += usd
      uit.verzoeken++
    }
  }
  return uit
}

const isGetallen = (o: any, n: string[]) => !!o && n.every(k => typeof o[k] === 'number' && Number.isFinite(o[k]) && o[k] >= 0)
const isDrempel = (d: unknown): d is Record<string, number> =>
  !!d && typeof d === 'object' && !Array.isArray(d) && Object.entries(d as object).every(([f, n]) => familie(f) === f && Number.isFinite(n) && (n as number) > 0)

/**
 * The period before the plugin is measured once and then kept: Claude Code removes chat logs after a while (30 days unless set
 * otherwise), so a later count of the same period only gets smaller. Same start day and same period: the larger count stays, with
 * its threshold per model family (a family only the other count knows is kept too).
 */
export const houdVoor = (oud: any, nieuw: any) => {
  const v = oud?.voor
  const isZelfde = oud?.v === 1 && oud.sinds === nieuw.sinds && oud.voorVan === nieuw.voorVan
  const isOudBeter = isZelfde && isGetallen(v, ['verzoeken', 'usd', 'context']) && v.verzoeken > nieuw.voor.verzoeken
  const dOud = isZelfde && isDrempel(v?.drempel) ? v.drempel : {}
  const dNieuw = isDrempel(nieuw.voor.drempel) ? nieuw.voor.drempel : {}
  if (!isOudBeter) return { ...nieuw, voor: { ...nieuw.voor, drempel: { ...dOud, ...dNieuw } } }
  const hulp = isGetallen(v.hulp, ['verzoeken', 'usd']) ? { hulp: { verzoeken: v.hulp.verzoeken, usd: v.hulp.usd } } : {}
  // the split per kind only with the totals it belongs to: an old count without it stays without it
  const VIER = ['in', 'schrijf', 'lees', 'uit']
  const pak = (o: any) => Object.fromEntries(VIER.map(k => [k, o[k]]))
  const delen = isGetallen(v.deel, VIER) && isGetallen(v.tok, VIER) ? { deel: pak(v.deel), tok: pak(v.tok) } : {}
  // the averages per kind and model come from the logs still on disk, even when the older totals are kept
  return { ...nieuw, voor: { verzoeken: v.verzoeken, usd: v.usd, context: v.context, ...hulp, ...delen, ...(nieuw.voor.soort ? { soort: nieuw.voor.soort } : {}), drempel: { ...dNieuw, ...dOud } }, voorBewaard: oud.voorBewaard ?? oud.gemaakt }
}

/** Every chat log changed since the period before began: the totals per period, the compactions before, and the loops since. */
export async function leesAlles($: EngineInterface, bestandenLijst: Bestand[], grens: Grens, stuk?: number) {
  const som = nieuweSom(), gezien = new Set<string>(), voorCompact: Record<string, number[]> = {}, lussen: { isHulp: boolean; ev: Gebeurtenis[] }[] = []
  for (const f of bestandenLijst) {
    if (f.mtimeMs < grens.voorVan) continue
    const lus = nieuweLus(/[\\/]subagents[\\/]/.test(f.p))
    try {
      for await (const r of regels($, f.p, f.size, stuk)) {
        telRegel(som, r, grens, gezien, lus.isHulp)
        lusRegel(lus, r, grens, voorCompact)
      }
    } catch {}
    if (lus.ev.length) lussen.push({ isHulp: lus.isHulp, ev: lus.ev })
  }
  return { som, voorCompact, lussen }
}

/** The look-back of the perverzoek.mjs run: `sinds` YYYY-MM-DD (local day), `dagen` before it (21); writes `uit` and returns the JSON. */
export async function perVerzoek($: EngineInterface, { sinds: sindsDag, dagen: dagenIn, projecten, uit, stuk }: { sinds?: string; dagen?: number | string; projecten: string; uit: string; stuk?: number }) {
  const sinds = Date.parse(`${sindsDag}T00:00:00`)
  if (!Number.isFinite(sinds)) throw new Error('--sinds YYYY-MM-DD ontbreekt')
  const dagen = Number(dagenIn) || waarde<number>('DAGEN_VERGELIJK')
  const grens: Grens = { voorVan: sinds - dagen * 864e5, sinds, tot: Date.now() }
  const { som, voorCompact, lussen } = await leesAlles($, await bestanden($, projecten), grens, stuk)
  // the local day, as --sinds was given
  const dag = (t: number) => {
    const d = new Date(t)
    const p = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
  }
  let oud: any = null
  try { oud = JSON.parse(await $.fs.read(uit)) } catch {}
  const pv = houdVoor(oud, { v: 1, gemaakt: new Date().toISOString(), voorVan: dag(grens.voorVan), sinds: dag(sinds), voor: { ...som.voor, drempel: drempels(voorCompact) }, na: som.na })
  const json = JSON.stringify({ ...pv, na: { ...pv.na, venster: vensterTerug(lussen, pv.voor.drempel) } })
  try { await $.fs.write(uit, json) } catch {}
  return json
}
