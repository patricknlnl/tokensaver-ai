// What one request cost before the plugin and since (made by hooks/perverzoek.mjs from the person's own chat logs). A comparison for
// information: the kind of work can differ between the periods, so it is never added to the savings and never counts for the share
// taken off the credit (that is only what the saver itself left out, tegoed.ts). The same goes for compacting earlier looked back on.

import { dollar, prijs } from './geld'
import { t } from './taal'
import { waarde } from './tabel'

/** Per kind of token: fresh input, cache writes, cache reads, output. */
export type Vier = { in: number; schrijf: number; lees: number; uit: number }
// deel: the dollars per kind; tok: the tokens per kind (both measured, together or not at all)
// soort: per model and kind ('hoofd|opus', 'hulp|haiku'), so the same kind of work is compared
export type Vak = { verzoeken: number; usd: number; context: number; hulp?: { verzoeken: number; usd: number }; deel?: Vier; tok?: Vier; soort?: Record<string, { verzoeken: number; usd: number }> }
/** Compacting earlier, looked back on over the chats since the plugin (perverzoek.mjs vensterTerug), API value; calculated. */
export type VensterTerug = { usd: number; compacties: number; verzoeken: number }
export type PerVerzoek = {
  v: 1
  gemaakt: string
  voorVan: string
  sinds: string
  // drempel: the size per model family at which the engine compacted on its own before the plugin (measured, the median)
  voor: Vak & { drempel?: Record<string, number> }
  na: Vak & { venster?: VensterTerug }
}
/** Fewer requests than this in either period: too few to compare. */
export const MIN_VERZOEKEN = waarde<number>('MIN_VERZOEKEN')
/** Fewer requests of one kind before the plugin: too few to compare that kind. */
export const MIN_SOORT = waarde<number>('MIN_SOORT')
const isGetal = (n: unknown, min = 0) => typeof n === 'number' && Number.isFinite(n) && n >= min
const isSoort = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x) && Object.values(x).every(s => !!s && isGetal(s.verzoeken) && isGetal(s.usd))
const isVak = (x: unknown): x is Vak => {
  const o = x as Partial<Vak> | null
  return !!o && [o.verzoeken, o.usd, o.context].every(n => isGetal(n)) && (o.soort === undefined || isSoort(o.soort))
}
const isHulp = (x: unknown) => {
  const o = x as Vak['hulp'] | null
  return !!o && isGetal(o.verzoeken) && isGetal(o.usd)
}
const isVenster = (x: unknown): x is VensterTerug => {
  const o = x as Partial<VensterTerug> | null
  return !!o && isGetal(o.usd, -Infinity) && isGetal(o.compacties) && isGetal(o.verzoeken)
}
const isDrempel = (x: unknown): x is Record<string, number> => !!x && typeof x === 'object' && !Array.isArray(x) && Object.values(x).every(n => isGetal(n, 1))
const isVier = (x: unknown): x is Vier => {
  const o = x as Partial<Vier> | null
  return !!o && [o.in, o.schrijf, o.lees, o.uit].every(n => isGetal(n))
}
const vierUit = (o: Vier): Vier => ({ in: o.in, schrijf: o.schrijf, lees: o.lees, uit: o.uit })
/** The split per kind, only when both halves are sound. */
const delenVan = (deel: unknown, tok: unknown) => (isVier(deel) && isVier(tok) ? { deel: vierUit(deel), tok: vierUit(tok) } : {})
export const leesPerVerzoek = (tekst: string): PerVerzoek | null => {
  try {
    const o = JSON.parse(tekst) as Partial<PerVerzoek> | null
    if (!o || o.v !== 1 || typeof o.gemaakt !== 'string' || typeof o.sinds !== 'string' || typeof o.voorVan !== 'string' || !isVak(o.voor) || !isVak(o.na)) return null
    // the parts added later are optional: a broken one is left out, the rest stays
    const { hulp: vh, drempel, deel: vd, tok: vt, ...voor } = o.voor
    const { hulp: nh, venster, deel: nd, tok: nt, ...na } = o.na

    return {
      ...(o as PerVerzoek),
      voor: { ...voor, ...(isHulp(vh) ? { hulp: vh } : {}), ...delenVan(vd, vt), ...(isDrempel(drempel) ? { drempel } : {}) },
      na: { ...na, ...(isHulp(nh) ? { hulp: nh } : {}), ...delenVan(nd, nt), ...(isVenster(venster) ? { venster } : {}) },
    }
  } catch {
    return null
  }
}
const bedrag = (n: number) => dollar(n, 3)
/** Per kind of work (same model and kind) what the requests since would have cost more at the old price; null when either side has no soort. */
export const soortVerschil = (p: PerVerzoek | null): number | null => {
  if (!p?.voor.soort || !p.na.soort) return null
  const vs = p.voor.soort
  let som = 0
  for (const [k, na] of Object.entries(p.na.soort)) {
    const voor = vs[k]
    // too few before, or none since: left out
    if (!voor || voor.verzoeken < waarde<number>('MIN_SOORT') || !(na.verzoeken > 0)) continue
    som += na.verzoeken * (voor.usd / voor.verzoeken - na.usd / na.verzoeken)
  }

  return som
}
/** The two parts for the overview ('42% goedkoper', '$0,118 → $0,068'), or null when there is nothing fair to compare yet. */
export const perVerzoekDelen = (p: PerVerzoek | null): { kop: string; van: string } | null => {
  const min = waarde<number>('MIN_VERZOEKEN')
  if (!p || p.voor.verzoeken < min || p.na.verzoeken < min) return null
  const voor = p.voor.usd / p.voor.verzoeken
  const na = p.na.usd / p.na.verzoeken
  if (!(voor > 0)) return null
  const v = soortVerschil(p)
  // with soort: the share of what the same work would have cost at the old price
  const minder = v === null ? Math.round((1 - na / voor) * 100) : p.na.usd + v > 0 ? Math.round((100 * v) / (p.na.usd + v)) : 0

  return {
    kop: minder >= 0 ? t(`${minder}% goedkoper`, `${minder}% cheaper`) : t(`${-minder}% duurder`, `${-minder}% more expensive`),
    van: v === null ? `${bedrag(voor)} → ${bedrag(na)}` : t('zelfde model en soort vergeleken', 'same model and kind compared'),
  }
}
/** What the requests since the plugin would have cost more at the old price per request (API value), or 0 when not comparable. */
export const perVerzoekVerschil = (p: PerVerzoek | null) => {
  if (!perVerzoekDelen(p) || !p) return 0
  const v = soortVerschil(p)
  if (v !== null) return Math.max(0, v)

  return Math.max(0, p.na.verzoeken * (p.voor.usd / p.voor.verzoeken - p.na.usd / p.na.verzoeken))
}
/** One entry of the day book (instel.ts Post) with its model: the requests, their API value, the tokens written for one hour. */
export type DagPost = { model: string; n: number; usd: number; s1?: number; t1?: number }
/**
 * What some requests from the day book (today, the last 7 days) would have cost more at the price per request before the plugin: the
 * same measure as the big amount, API value, measured. The look-back prices every cache write at 1.25 times, so the live count's
 * surcharge on one-hour writes is taken off again, at the model's base input price. An entry without a price is left out, as the
 * look-back leaves such a model out. Null when there is nothing fair to compare; below 0 when they cost more per request than before.
 */
export const verschilVan = (p: PerVerzoek | null, posten: readonly DagPost[]): number | null => {
  if (!perVerzoekDelen(p) || !p) return null
  const oud = p.voor.usd / p.voor.verzoeken
  let som = 0
  for (const x of posten) {
    const pr = prijs(x.model, 0)
    if (!pr || !(x.usd > 0) || !(x.n > 0)) continue
    // t1: the surcharge in dollars at each request's own price (Haiku 5.5 is dearer above 100,000 tokens); older posts have only s1
    som += x.n * oud - (x.usd - (x.t1 ?? ((x.s1 ?? 0) * pr[0] * 0.75) / 1e6))
  }

  return som
}
/** The one line for the overview, or null when there is nothing fair to compare yet. */
export const perVerzoekTekst = (p: PerVerzoek | null): string | null => {
  const d = perVerzoekDelen(p)

  return d ? t(`${d.kop} dan vóór de plugin (${d.van})`, `${d.kop} than before the plugin (${d.van})`) : null
}
/** Compacting earlier, looked back on since `sinds` (API value, calculated); 0 when not made for that start day or not known. */
export const vensterTerugUsd = (p: PerVerzoek | null, sinds: string) => (p && p.sinds === sinds && p.na.venster ? Math.max(0, p.na.venster.usd) : 0)
const NAAM: Record<string, string> = { opus: 'Opus', fable: 'Fable', sonnet: 'Sonnet', haiku: 'Haiku' }
/** The thresholds measured before the plugin, for the explanation ('Opus 268k, Fable 269k'); '' when none is known. */
export const drempelTekst = (p: PerVerzoek | null) =>
  Object.entries(p?.voor.drempel ?? {})
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([f, n]) => `${NAAM[f] ?? f} ${Math.round(n / 1000)}k`)
    .join(', ')
/** The subagents' share of the requests before the plugin and since (whole percent), or null when not known or not comparable. */
export const hulpDeel = (p: PerVerzoek | null): { voor: number; na: number } | null =>
  !perVerzoekDelen(p) || !p?.voor.hulp || !p.na.hulp ? null : { voor: Math.round((p.voor.hulp.verzoeken / p.voor.verzoeken) * 100), na: Math.round((p.na.hulp.verzoeken / p.na.verzoeken) * 100) }
export type Waar = { k: 'nieuw' | 'uit' | 'lees'; usd: number; voor: number; na: number }
/**
 * Where the difference per request lies, measured: per kind of token what the requests since would have cost more at the old rate
 * (they add up to the whole difference), with the tokens per request before and since. Null when not comparable or not split.
 * nieuw: new in the context (cache writes and fresh input); uit: what the AI writes, thinking included; lees: the context read back.
 */
export const verschilWaar = (p: PerVerzoek | null): Waar[] | null => {
  if (!perVerzoekDelen(p) || !p) return null
  const { voor, na } = p
  if (!voor.deel || !voor.tok || !na.deel || !na.tok) return null
  const [vd, vt, nd, nt] = [voor.deel, voor.tok, na.deel, na.tok]
  const rij = (k: Waar['k'], d: (v: Vier) => number) => ({ k, usd: na.verzoeken * (d(vd) / voor.verzoeken - d(nd) / na.verzoeken), voor: d(vt) / voor.verzoeken, na: d(nt) / na.verzoeken })

  return [rij('nieuw', v => v.schrijf + v.in), rij('uit', v => v.uit), rij('lees', v => v.lees)]
}
/** Remade at most once an hour, and at once when the file is from before the look-back on compacting earlier. */
export const moetPerVerzoek = (p: PerVerzoek | null, nu: number, sinds: string) => sinds !== '' && (!p || p.sinds !== sinds || !p.na.venster || !(nu - Date.parse(p.gemaakt) < 36e5))
