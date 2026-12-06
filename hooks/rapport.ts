// The look-back report: what the saver would have saved in the person's own chats of the last days, calculated by hooks/terugkijk.mjs
// from the logs Claude Code keeps (LeanMap/terugkijk.json). A calculation, never a measurement: what the AI would have done otherwise is not known.
import { t as tt } from './taal'

export type Terugkijk = { v: 1; gemaakt: string; van: string; tot: string; dagen: number; chats: number; kort: { n: number; tokens: number; usd: number }; warm: { n: number; verloren: number; usd: number }; model: { n: number; usd: number }; alIngekort: number }
export const leesTerugkijk = (tekst: string): Terugkijk | null => {
  try {
    const o = JSON.parse(tekst) as Partial<Terugkijk> | null
    if (o && o.v === 1 && typeof o.van === 'string' && typeof o.tot === 'string' && [o.dagen, o.chats, o.kort?.n, o.kort?.usd, o.warm?.n, o.warm?.verloren, o.warm?.usd, o.model?.n, o.model?.usd].every(Number.isFinite))
      return { ...(o as Terugkijk), alIngekort: Number.isFinite(o.alIngekort) ? (o.alIngekort as number) : 0 }
  } catch {
    // no file or a broken one
  }

  return null
}
const dag = (s: string) => s.replace(/^\d{4}-0?(\d+)-0?(\d+)$/, '$2-$1')
const usd = (n: number) => (n < 0 ? `-$${(-n).toFixed(2)}` : `$${n.toFixed(2)}`)
/** What the saver itself would have left out: the two parts that are counted as its own saving once it runs. */
export const terugEigen = (t: Terugkijk) => t.kort.usd + t.warm.usd
export const terugKop = (t: Terugkijk) =>
  tt(
    `Teruggerekend uit je eigen chats van ${dag(t.van)} t/m ${dag(t.tot)} (${t.chats} chats): ${usd(terugEigen(t))} had tokensaver gescheeld`,
    `Calculated back from your own chats of ${dag(t.van)} to ${dag(t.tot)} (${t.chats} chats): tokensaver would have saved ${usd(terugEigen(t))}`,
  )
export const terugRegels = (t: Terugkijk): (readonly [string, string])[] => [
  [tt('Lange uitvoer inkorten', 'Shortening long output'), tt(`${usd(t.kort.usd)} (${t.kort.n} keer)`, `${usd(t.kort.usd)} (${t.kort.n} times)`)],
  [tt('Cache warmhouden', 'Keeping the cache warm'), tt(`${usd(t.warm.usd)} (${t.warm.n} pauzes gered, ${t.warm.verloren} keer voor niets gelezen)`, `${usd(t.warm.usd)} (${t.warm.n} pauses saved, ${t.warm.verloren} reads for nothing)`)],
  [tt('Hulpagents op Sonnet', 'Subagents on Sonnet'), tt(`${usd(t.model.usd)} (je eigen keuze, niet meegeteld: een ander model doet ander werk)`, `${usd(t.model.usd)} (your own choice, not counted: another model does different work)`)],
]
export const terugVoorbehoud = (t: Terugkijk) =>
  tt(
    `Berekend, niet gemeten, tegen API-prijzen: wat de AI zonder die tokens anders had gedaan is niet te weten. De kaart bij lange bestanden en de zuinige browser zijn niet terug te rekenen.${
      t.alIngekort > 0 ? ` ${t.alIngekort} uitvoeren waren al ingekort door tokensaver en tellen hier niet mee.` : ''
    }`,
    `Calculated, not measured, at API prices: what the AI would have done otherwise without those tokens cannot be known. The map of long files and the lean browser cannot be calculated back.${
      t.alIngekort > 0 ? ` ${t.alIngekort} outputs were already shortened by tokensaver and do not count here.` : ''
    }`,
  )

