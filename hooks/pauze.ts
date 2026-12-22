// Compacting the main chat just before a long pause. Its cache lives for its lifetime (an hour, or five minutes on the plugin's 5m cache)
// after its last use; when it lapses the next request writes the whole chat again. A summary written just before that makes the write the
// short one. Only where the lifetime is known, never once it has lapsed, and only when keeping the cache warm has no read left in this pause.
import { prijs } from './geld'
import { duur, MARGE5_MS, MARGE_MS, TTL_MS } from './warm'
import type { Laatste } from './warm'
import { waarde } from './tabel'

/** Under this many tokens the chat is too small for a summary before a pause to pay. */
export const PAUZE_MIN = waarde<number>('PAUZE_MIN')
/** LeanMap/pauzesamen: the trial switch; only a 1 turns the compaction on. */
export const leesPauzeSamen = (t: string) => t.trim() === '1'
/** Why no compaction may go out now, '' when one may: for the log book. */
export type PauzeNiet = '' | 'uit' | 'bezig' | 'gedaan' | 'warm' | 'kort' | 'geen-verzoek' | 'geen-uur' | 'klein' | 'te-laat' | 'te-vroeg'
/** `aan`: the trial, the saver and the warm-keeping feature are on; `warmNog`: keeping warm still has a read to make in this pause;
 * `gedaan`: this pause already had its compaction; `eigen5`: the plugin set the 5m cache. Timing and the too-late rule are those of warm.ts:
 * a timer that fires late finds the lifetime over, and then nothing is compacted. `gelezen`: keep-warm reads made in this pause. On the
 * five-minute cache at least one is needed: without them every pause of five minutes would have the chat summarised. */
export const waaromPauze = (l: Laatste | null, nu: number, o: { aan: boolean; bezig: boolean; warmNog: boolean; gedaan: boolean; eigen5?: boolean; gelezen?: number }): PauzeNiet => {
  if (!o.aan) return 'uit'
  if (o.bezig) return 'bezig'
  if (o.gedaan) return 'gedaan'
  if (o.warmNog) return 'warm'
  if (!l) return 'geen-verzoek'
  const d = duur(l, o.eigen5 ?? false)
  if (d === null) return 'geen-uur'
  if (d !== TTL_MS && !((o.gelezen ?? 0) > 0)) return 'kort'
  if (l.ctx < PAUZE_MIN) return 'klein'
  const laat = d === TTL_MS ? waarde<number>('LAAT_UUR_MS') : waarde<number>('LAAT_5M_MS')
  if (nu - l.at >= d - laat) return 'te-laat'
  const vroeg = d === TTL_MS ? 2 * MARGE_MS : 2 * MARGE5_MS

  return nu - l.at < d - vroeg ? 'te-vroeg' : ''
}
/** What the compaction answered: a skip (nothing changed) or the sizes before and after. Without a size after, no gain is counted. */
export const uitslagPauze = (r: { skip?: string; tokensBefore?: number; tokensAfter?: number }, voor: number): { ok: false; niet: string } | { ok: true; voor: number; na: number | null } => {
  if (r.skip !== undefined) return { ok: false, niet: `overgeslagen: ${r.skip}`.slice(0, 120) }

  return { ok: true, voor: typeof r.tokensBefore === 'number' ? r.tokensBefore : voor, na: typeof r.tokensAfter === 'number' ? r.tokensAfter : null }
}
/** Dollars the chat's writing again would have cost more than writing the summary: the cut tokens written at the write price of the
 * cache's lifetime `d`: twice the input price for an hour, 1.25 times for five minutes. */
export const winstWaarde = (model: string, voor: number, na: number, d: number) => {
  const p = prijs(model, voor)

  return p && voor > na ? (p[0] * (d === TTL_MS ? 2 : 1.25) * (voor - na)) / 1e6 : 0
}
/** The gain waits for the first real request after the compaction (`at`: the last use of the cache BEFORE it, from which it would have lapsed); `d` is that lifetime. */
export type Wacht = { at: number; usd: number; d: number }
/** The gain is counted only when that request comes later than the lifetime after the last cache use; within it the gain is 0. */
export const winstNu = (w: Wacht, verstuurd: number) => (verstuurd - w.at > w.d ? w.usd : 0)
