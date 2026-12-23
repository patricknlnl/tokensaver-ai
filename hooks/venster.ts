// Compacting earlier: the plugin sets the compaction window (vensterkeus.ts zetVenster), so a long chat is compacted at about
// 170,000 tokens instead of at the engine's own threshold (about 367,000 on automatic, motorGrens). Every request after that reads fewer tokens.
// That is not measured but calculated, per loop, with a shadow: the context the loop would have had without the plugin's window.
// - The shadow starts at a compaction the window caused: an automatic one while the context was still under the engine's own
//   threshold, read before the plugin set its window.
// - It grows with the real context, request by request. When it reaches the engine's own threshold it is compacted itself, and goes
//   on from the size the real chat had right after the window's last compaction.
// - Per request its difference with the real context counts: at the cache-read price, at the write price when the cache had
//   expired (then both would have written it again). Below 0 where the shadow is the smaller one.
// - The window's compaction costs: its own request, and the request after it, which wrote the cache anew where the shadow would have
//   read it. The shadow's own compactions are saved, each at what the window's last compaction cost.
// - Not in it: the new tokens of the first request after the window's compaction (in both; the shadow's side is counted without
//   them, so the saving comes out lower), a cache that had expired on the shadow's side then too (the same), and files read again
//   after a compaction (a cost of compacting earlier that cannot be seen here, so the saving comes out higher).
import { isKoud, prijs } from './geld'
import type { Verbruik } from './geld'
import { waarde } from './tabel'

/** One loop's shadow. `s`: the context it would have had at the last request; `vorige`: the real context then (absent right after a
 * compaction); `basis`: the real context of the first request after the window's last compaction; `kost`: what that compaction's
 * own request cost; `na`: the next request is the first after a compaction the window caused; `verschil`: `s` minus the real context
 * at the last request. */
export type Schaduw = { s: number; vorige?: number; basis?: number; kost: number; na?: boolean; verschil: number }

const getal = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
export const isSchaduw = (x: unknown): x is Schaduw => {
  const o = x as Partial<Schaduw> | null

  return !!o && typeof o === 'object' && getal(o.s) && getal(o.kost) && getal(o.verschil) && (o.vorige === undefined || getal(o.vorige)) && (o.basis === undefined || getal(o.basis))
}

const ctxVan = (u: Verbruik) => u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens
/** What the request's input cost, in dollars: everything but its output. */
const inKost = (u: Verbruik, p: readonly [number, number, number], uur: boolean) => {
  const c = u.cache_creation_input_tokens
  const een = Math.min(c, u.ephemeral_1h_input_tokens ?? 0)
  const schrijf = een || u.ephemeral_5m_input_tokens ? (een * 2 + (c - een) * 1.25) * p[0] : c * p[0] * (uur ? 2 : 1.25)

  return (u.input_tokens * p[0] + schrijf + u.cache_read_input_tokens * p[1]) / 1e6
}

/** The loop's shadow after this step (absent: none, or it ended) and the dollars it counts: above 0 saved, below 0 cost. */
export type VensterUit = { schaduw?: Schaduw; usd: number }
/** Ends a shadow: from here on the chat is the same with and without the window. */
const EINDE: VensterUit = { usd: 0 }

/** One answered request of a loop. `uur`: its cache is written for an hour (geld.ts isUur); `drempel`: the engine's own threshold for
 * its model, null when not known. */
export const vensterStap = (sch: Schaduw | undefined, u: Verbruik, uur: boolean, drempel: number | null): VensterUit => {
  if (!sch) return EINDE
  const ctx = ctxVan(u)
  const p = prijs(u.model, ctx)
  if (!p || drempel === null) return EINDE
  const w = p[0] * (uur ? 2 : 1.25)
  let s = sch.s + (sch.vorige === undefined ? 0 : ctx - sch.vorige)
  let basis = sch.basis
  let usd: number
  if (sch.na) {
    // the first request after the window's compaction wrote the cache anew; the shadow had read its context from it
    basis = ctx
    usd = (s * p[1]) / 1e6 - inKost(u, p, uur)
  } else if (s >= drempel) {
    // the shadow reached the engine's own threshold: its compaction (its own request), then its summary and this request's new
    // tokens written anew
    const nieuw = Math.max(0, ctx - (sch.vorige ?? ctx))
    s = (basis ?? ctx - nieuw) + nieuw
    usd = sch.kost + (s * w) / 1e6 - inKost(u, p, uur)
  } else usd = ((s - ctx) * (isKoud(u) ? w : p[1])) / 1e6
  const verschil = s - ctx

  return { schaduw: { s, vorige: ctx, ...(basis !== undefined ? { basis } : {}), kost: sch.kost, verschil }, usd }
}

/** A compaction of a loop. `voor`: its context before (null when not known); `kost`: what the compaction's own request cost (null
 * when not known: the last known cost of this loop is used, and without one nothing is counted); `isAuto`: the engine compacted on its
 * own (not /compact, not a plugin); `isOns`: the plugin set the compaction window; `extra`: a summary made ahead of time that was paid
 * as well but not used: it costs once, and is no part of what the shadow's own compaction would cost. */
export const vensterCompact = (sch: Schaduw | undefined, drempel: number | null, voor: number | null, kost: number | null, isAuto: boolean, isOns: boolean, extra = 0): VensterUit => {
  const s = sch ? sch.s : voor
  // by hand, by a plugin, without the plugin's window, or where the engine's own threshold would have compacted too: both the same again
  if (!isAuto || !isOns || drempel === null || s === null || s >= drempel) return EINDE
  const k = kost ?? sch?.kost ?? null
  if (k === null || !(k >= 0)) return EINDE

  return { schaduw: { s, kost: k, na: true, verschil: sch?.verschil ?? 0, ...(sch?.basis !== undefined ? { basis: sch.basis } : {}) }, usd: -(k + extra) }
}

type MetSchaduw = { schaduw?: Record<string, unknown> }
/** The loop's shadow as the cash book holds it (geld.ts Geld), if it is one. */
export const schaduwVan = (g: MetSchaduw, draad: string): Schaduw | undefined => {
  const x = g.schaduw?.[draad]

  return isSchaduw(x) ? x : undefined
}
/** The cash book with the loop's shadow set, or taken out when there is none. */
export const metSchaduw = <G extends MetSchaduw>(g: G, draad: string, sch: Schaduw | undefined): G => {
  if (!sch && !(g.schaduw && draad in g.schaduw)) return g
  const rest = Object.fromEntries(Object.entries(g.schaduw ?? {}).filter(([k]) => k !== draad))

  return { ...g, schaduw: sch ? { ...rest, [draad]: sch } : rest }
}

/** What the plugin keeps in TOKENSAVER_VENSTER next to the window it set: the window, the engine's own threshold before it (0: not
 * known), the model family it was read for (geld.ts trap; 0: not known), and the person's own window it replaced, if any. In this process
 * and what it starts, so a reload or a new chat in it knows the window is the plugin's, and the person's choice "leave it to Claude Code"
 * can put back what was there; a window the person set has no such mark. */
export type Merk = { venster: string; drempel: number; familie: number; was?: string }
export const merkTekst = (m: Merk) => `${m.venster}|${m.drempel}|${m.familie}${m.was ? `|${m.was}` : ''}`
export const leesMerk = (s: string | undefined): Merk | null => {
  const [venster = '', d, f, was = ''] = (s ?? '').split('|')
  const drempel = Number(d)
  const familie = Number(f)
  const isGoed = /^\d+$/.test(venster) && d !== '' && Number.isFinite(drempel) && drempel >= 0 && f !== '' && Number.isInteger(familie) && familie >= 0 && /^\d*$/.test(was)

  return isGoed ? { venster, drempel, familie, ...(was ? { was } : {}) } : null
}

/** The engine's own threshold, from what it reported. At the start of a chat it does not know its automatic window yet and reports the
 * general limit of the model (967,000), and while the plugin's window stands it never loads it (measured 22 Dec 2026, 2.1.339 and
 * 2.1.353), though left alone it compacts at about 367,000. So only a threshold with a known origin counts as reported; any other is
 * held to VENSTER_MOTOR, or what compacting earlier saves would be counted too high. */
export const motorGrens = (grens: number, bron: string | undefined, model = '') =>
  bron !== undefined && ['settings', 'env', 'clientdata', 'experiment'].includes(bron) ? grens : Math.min(grens, waarde<number>('VENSTER_MOTOR', model))
/** Whether what compacting earlier saves is counted for the plugin's window: only one that compacts before the engine's own threshold. */
export const isTellend = (m: Merk) => m.familie > 0 && m.drempel > Number(m.venster)
