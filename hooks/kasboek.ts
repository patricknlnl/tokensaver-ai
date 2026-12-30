// The cash book: the dollars and counters of this chat, and the sum of all chats.
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { logRegel } from './dagboek'
import { isGeld, kapOpen, leegGeld } from './geld'
import type { Geld } from './geld'
import { dagVan } from './getallen'
import { woord } from './logboek'
import { chatId, map } from './map'
import { bewaarHeel, toonBoek } from './reserve'
import { maakRij } from './rij'
import { TELLERS, isDeel, leegDeel } from './spaar'
import type { Deel } from './spaar'

// Saved = without the saver minus with it; both scripts keep the numbers (estimates) per chat and in total.
async function winst($: EngineInterface, pad: string) {
  try {
    const t = JSON.parse(await $.fs.read(pad)) as Record<string, unknown>
    const g = (k: string) => (Number.isFinite(t[k]) ? (t[k] as number) : 0)
    return { in: g('inZ') - g('inG'), uit: g('uitZ') - g('uitG'), beeld: g('inB') }
  } catch {
    return { in: 0, uit: 0, beeld: 0 }
  }
}
export async function van($: EngineInterface, staart: string) {
  const m = await map($)
  const l = await Promise.all(TELLERS.map(([, x]) => x).map(x => winst($, `${m}/${x}${staart}.json`)))
  return { in: l.reduce((n, x) => n + x.in, 0), uit: l.reduce((n, x) => n + x.uit, 0), beeld: l.reduce((n, x) => n + x.beeld, 0) }
}

// Shared with other files: read and set as kasboekStaat.<name>.
export const kasboekStaat = {
  // The dollars: per chat a file with the rows the amount is made of (geld.ts), and one file with the sum of all chats.
  kas: null as Geld | null,
  inTotaal: 0, // dollars of this chat that the sum of all chats already holds
  vuil: false,
  // What was really saved, per day and per part: LeanMap/bespaard.json, one file for all chats. Each part's counter is followed apart,
  // with the same sum the cash book makes of all of them together.
  delen: null as Record<string, Deel> | null,
}

// Everything that changes the cash book or the counters goes through this queue, one after another, so no count is lost within this chat.
export const kasRij = maakRij()

export async function laadKas($: EngineInterface): Promise<Geld> {
  if (kasboekStaat.kas) return kasboekStaat.kas
  try {
    const o: unknown = JSON.parse(await $.fs.read(`${await map($)}/LeanMap/geld-${await chatId($)}.json`))
    if (isGeld(o)) {
      kasboekStaat.inTotaal = o.usd
      // never more open than the day book's parts hold: what they lack would be booked as saved again with every request (G08)
      kasboekStaat.kas = kapOpen(o, await beginDelen($))

      return kasboekStaat.kas
    }
  } catch {
    // first time
  }
  // A chat that began before the dollars were counted: only what is saved from now on counts.
  const oud = await $.session.turns().then(n => n > 0, () => true)
  const nu = oud ? await van($, `-${await chatId($)}`) : { in: 0, uit: 0 }
  kasboekStaat.inTotaal = 0
  kasboekStaat.kas = leegGeld(dagVan(await $.clock.now()), nu.in, nu.uit)

  return kasboekStaat.kas
}
// The sum of all chats (LeanMap/geld<account>.json): usd and the day it counts from.
type Totaal = { usd: number; sinds: string }
const geldigTotaal = (j: unknown): Totaal | null => {
  const o = j as { usd?: unknown; sinds?: unknown } | null

  return o && typeof o === 'object' && Number.isFinite(o.usd) && typeof o.sinds === 'string' ? { usd: o.usd as number, sinds: o.sinds } : null
}
async function totaalPad($: EngineInterface) {
  return `${await map($)}/LeanMap/geld${await eigen($)}.json`
}
// to show: a damaged or busy total shows the newest valid reserve or the last good read; a missing one is null, as before (reserve.ts)
export async function leesTotaal($: EngineInterface): Promise<Totaal | null> {
  return toonBoek<Totaal | null>($, await totaalPad($), geldigTotaal, () => null)
}
export function tel($: EngineInterface, voor: number, na: number, soort: 'kort' | 'start' | 'beeld-tel' = 'kort', actie = '') {
  void logRegel($, { k: 'bespaard', wat: soort, ...(actie ? { actie: woord(actie) } : {}), voor, na })

  return kasRij.doe(async () => {
    const m = await map($)
    const id = (await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)
    for (const pad of [`${m}/LeanMap/${soort}-${id}.json`, `${m}/LeanMap/${soort}${soort === 'beeld-tel' ? await eigen($) : ''}.json`]) {
      let t = { n: 0, inG: 0, inZ: 0 }
      try {
        const o = JSON.parse(await $.fs.read(pad)) as typeof t
        if ([o.n, o.inG, o.inZ].every(Number.isFinite)) t = o
      } catch {
        // first count
      }
      await $.fs.write(pad, JSON.stringify({ n: t.n + 1, inG: t.inG + Math.ceil(na / 2.05), inZ: t.inZ + Math.ceil(voor / 2.05) }))
    }
  })
}
export async function tellers($: EngineInterface) {
  const m = await map($)
  const c = await chatId($)
  const uit: Record<string, { in: number; uit: number }> = {}
  for (const [naam, pad] of TELLERS) uit[naam] = await winst($, `${m}/${pad}-${c}.json`)

  return uit
}
// A chat seen for the first time starts at its counters now: only what is saved from here on is booked.
// After a restart of the plugin the chat goes on where it was (LeanMap/delen-<chat>.json): before 6 Dec 2026 it began again at nought,
// and what was already left out of the chat stopped counting in the day book while the chat's own total went on counting it.
async function delenPad($: EngineInterface) {
  return `${await map($)}/LeanMap/delen-${await chatId($)}.json`
}
export async function beginDelen($: EngineInterface) {
  if (kasboekStaat.delen) return kasboekStaat.delen
  const t = await tellers($)
  let oud: Record<string, unknown> = {}
  try {
    const j: unknown = JSON.parse(await $.fs.read(await delenPad($)))
    if (j && typeof j === 'object' && !Array.isArray(j)) oud = j as Record<string, unknown>
  } catch {
    // first time in this chat
  }
  kasboekStaat.delen = Object.fromEntries(Object.entries(t).map(([n, w]) => {
    const d = oud[n]

    return [n, isDeel(d) ? d : leegDeel(w.in, w.uit)]
  }))

  return kasboekStaat.delen
}
export function bewaarKas($: EngineInterface) {
  return kasRij.doe(async () => {
    if (!kasboekStaat.kas || !kasboekStaat.vuil) return
    kasboekStaat.vuil = false
    const g = kasboekStaat.kas
    const m = await map($)
    await $.fs.write(`${m}/LeanMap/geld-${await chatId($)}.json`, JSON.stringify(g))
    if (kasboekStaat.delen) await $.fs.write(await delenPad($), JSON.stringify(kasboekStaat.delen))
    // every chat writes the total; a busy or bad one is not started over: the amount not yet added stays in g.usd - inTotaal and goes in
    // with the next write (reserve.ts)
    const ok = await bewaarHeel<Totaal>($, await totaalPad($), geldigTotaal, () => ({ usd: 0, sinds: g.sinds }), oud => ({ usd: oud.usd + g.usd - kasboekStaat.inTotaal, sinds: oud.sinds }))
    if (!ok) {
      kasboekStaat.vuil = true // tried again on the next round

      return
    }
    kasboekStaat.inTotaal = g.usd
  })
}
