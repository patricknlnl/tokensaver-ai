// What one request cost before the plugin and since (made by hooks/perverzoek.mjs from the person's own chat logs). A comparison for
// information: the kind of work can differ between the periods, so it is never added to the savings and never counts for the share
// taken off the credit (that is only what the saver itself left out, tegoed.ts).

import { t } from './taal'

export type Vak = { verzoeken: number; usd: number; context: number }
export type PerVerzoek = { v: 1; gemaakt: string; voorVan: string; sinds: string; voor: Vak; na: Vak }
/** Fewer requests than this in either period: too few to compare. */
export const MIN_VERZOEKEN = 300
const isVak = (x: unknown): x is Vak => {
  const o = x as Partial<Vak> | null
  return !!o && [o.verzoeken, o.usd, o.context].every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0)
}
export const leesPerVerzoek = (tekst: string): PerVerzoek | null => {
  try {
    const o = JSON.parse(tekst) as Partial<PerVerzoek> | null
    if (!o || o.v !== 1 || typeof o.gemaakt !== 'string' || typeof o.sinds !== 'string' || typeof o.voorVan !== 'string' || !isVak(o.voor) || !isVak(o.na)) return null

    return o as PerVerzoek
  } catch {
    return null
  }
}
const bedrag = (n: number) => `$${n.toFixed(3).replace('.', ',')}`
/** The two parts for the overview ('42% goedkoper', '$0,118 → $0,068'), or null when there is nothing fair to compare yet. */
export const perVerzoekDelen = (p: PerVerzoek | null): { kop: string; van: string } | null => {
  if (!p || p.voor.verzoeken < MIN_VERZOEKEN || p.na.verzoeken < MIN_VERZOEKEN) return null
  const voor = p.voor.usd / p.voor.verzoeken
  const na = p.na.usd / p.na.verzoeken
  if (!(voor > 0)) return null
  const minder = Math.round((1 - na / voor) * 100)

  return { kop: minder >= 0 ? t(`${minder}% goedkoper`, `${minder}% cheaper`) : t(`${-minder}% duurder`, `${-minder}% more expensive`), van: `${bedrag(voor)} → ${bedrag(na)}` }
}
/** What the requests since the plugin would have cost more at the old price per request (API value), or 0 when not comparable. */
export const perVerzoekVerschil = (p: PerVerzoek | null) =>
  !perVerzoekDelen(p) || !p ? 0 : Math.max(0, p.na.verzoeken * (p.voor.usd / p.voor.verzoeken - p.na.usd / p.na.verzoeken))
/** The one line for the overview, or null when there is nothing fair to compare yet. */
export const perVerzoekTekst = (p: PerVerzoek | null): string | null => {
  const d = perVerzoekDelen(p)

  return d ? t(`${d.kop} dan vóór de plugin (${d.van})`, `${d.kop} than before the plugin (${d.van})`) : null
}
/** Remade at most once a day. */
export const moetPerVerzoek = (p: PerVerzoek | null, nu: number, sinds: string) => sinds !== '' && (!p || p.sinds !== sinds || !(nu - Date.parse(p.gemaakt) < 864e5))
