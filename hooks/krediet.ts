// Reads, checks and changes the credit file and the licence of this account.
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { geldend } from './licentie'
import { map } from './map'
import { nieuwsteReserve, reserveNa } from './reserve'
import { schrijfHeel } from './schrijf'
import { echtTegoed, leesEchtUit, leesTegoed } from './tegoed'
import type { Echt, Tegoed } from './tegoed'

/** Below this much credit the person is told once and the overview shows the buy button. */
export const BIJNA_OP = 0.5
// A feature the rules name as paid, on a plan that has to pay, without credit or licence: off (licentie.ts). The rules are the
// plugin's own unless a licence signed by the seller is in LeanMap/licentie.json.
export async function licentiePad($: EngineInterface) {
  return `${await map($)}/LeanMap/licentie.json`
}
export async function licentie($: EngineInterface) {
  return geldend((await echt($))?.licentie ?? null)
}
// Credit bought in advance (tegoed.ts): opens the paid features while there is any; each counted saving takes its share off.
// Per Claude account (eigen, as verbruik and abo): the balance at the server is the account's, and its proof only counts for that
// account. One file for two accounts made each chat reject the other's balance: $0 and the technique off (11 Dec, two accounts).
export async function tegoedPad($: EngineInterface) {
  return `${await map($)}/LeanMap/tegoed${await eigen($)}.json`
}
async function tekstenPad($: EngineInterface) {
  return `${await map($)}/LeanMap/teksten.json`
}
// Another chat may be writing the credit file at the very moment this one reads it: after a reload of the plugin all chats start
// together and each writes the balance it fetched. A plain write is not one step, so a reader can find the file empty or cut off
// (fs.write), and until 0.61.6 that read counted as "no credit": the paid parts closed in that chat. Now the file is written whole
// (schrijfHeel) and a read that fails or finds it empty or cut off is done again; when it stays so, the last good read of this chat
// counts, and without one the answer is marked unsure (zeker false) so it is not kept.
const heelJson = (tekst: string) => {
  try {
    JSON.parse(tekst)
    return true
  } catch {
    return false
  }
}
// read again at once: a write of this small file takes far less than one round of a read (no clock: a test's clock stands still)
const TEGOED_POGINGEN = 8
let tegoedGoed: string | null = null
async function leesTegoedTekst($: EngineInterface, pad: string): Promise<{ tekst: string; zeker: boolean }> {
  let tekst = ''
  for (let i = 0; i < TEGOED_POGINGEN; i++) {
    let gelezen: string | null = null
    try {
      gelezen = await $.fs.read(pad)
    } catch {
      // not there at all: no credit file yet, sure; there but not readable now (busy): again
      if (!(await $.fs.stat(pad).then(() => true, () => false))) return { tekst: '', zeker: true }
    }
    if (gelezen !== null) {
      tekst = gelezen
      if (tekst.trim() !== '' && heelJson(tekst)) {
        tegoedGoed = tekst
        return { tekst, zeker: true }
      }
    }
  }

  if (tegoedGoed !== null) return { tekst: tegoedGoed, zeker: true }
  // not readable in any attempt and no good read in this chat yet: the newest valid reserve of the file (reserve.ts), no rename here
  const res = await nieuwsteReserve($, pad, j => (j === null || j === undefined ? null : j))

  return res ? { tekst: res.tekst, zeker: true } : { tekst, zeker: false }
}
export async function leesTegoedRuw($: EngineInterface) {
  return leesTegoed((await leesTegoedTekst($, await tegoedPad($))).tekst)
}
// Every change of the credit file goes through here: the file is read again, changed in one step without waiting for anything, and
// written at once; the changes of this chat wait for each other. Until 0.61.1 a writer read the file, waited for other things (node,
// the subscription file, the server) and then wrote what it had worked out from the old read. A balance another chat had fetched
// meanwhile then got this chat's old "taken off here" (charged twice), or what the other chat had taken off was lost.
// Another chat is another process and there is no lock between them: it can still write between this read and this write. That
// loses at most one small share, and a balance written over comes back with the next answer of the server (it counts each n once).
let tegoedRij: Promise<unknown> = Promise.resolve()
export function opTegoed<T>($: EngineInterface, f: (ruw: Tegoed, tekst: string) => { nieuw: Tegoed | null; uit: T }): Promise<T> {
  const stap = tegoedRij.then(async () => {
    const pad = await tegoedPad($)
    const { tekst } = await leesTegoedTekst($, pad)
    const r = f(leesTegoed(tekst), tekst)
    if (r.nieuw) {
      const { verlopen: _weg, ...opslag } = r.nieuw
      const nieuw = JSON.stringify(opslag)
      await schrijfHeel($, pad, nieuw)
      tegoedGoed = nieuw
      // the reserve copy is not awaited: a failing copy never delays the credit (reserve.ts)
      void reserveNa($, pad, nieuw)
    }

    return r.uit
  })
  tegoedRij = stap.catch(() => undefined)

  return stap
}
/** Changes the credit file: `f` gets the file as it is now and gives what to write, or null to leave it as it is. */
export function wijzigTegoed($: EngineInterface, f: (ruw: Tegoed) => Tegoed | null) {
  return opTegoed<null>($, ruw => ({ nieuw: f(ruw), uit: null }))
}
// What is signed for this computer (codes with the server's proof, a licence), checked by node (tegoed.mjs) only when one of the two
// files changed. When node cannot be run: no codes and no licence, not cached, so the next call tries again. `tekst`: the credit
// file as it was read for the check; what node found counts for that text only.
let echtNu: { sleutel: string; echt: Echt; tekst: string } | null = null

// Shared with other files: read and set as kredietStaat.<name>.
export const kredietStaat = {
  /** False while the last read of the credit file found it unreadable and this chat had no good read before: then what is open is not kept. */
  tegoedZeker: true,
}

/** Node reads the credit file itself, a moment after `tekst` was read: whether it checked the same balance. */
const isZelfdeStand = (tekst: string, e: Echt) => {
  const t = leesTegoed(tekst)

  return t.v !== 2 || !t.stand || !e.stand || e.stand.n === t.stand.n
}
/**
 * Another chat can write a new balance while node checks (about half a second). The numbers then differ, and until 0.61.31 that
 * counted as no credit: "credit used up" with $8 left, and the paid parts closed (22 Dec). Now the file is read again and, when that
 * is not what node checked either, checked again; after three times the last good check of this chat counts.
 */
export async function echtVan($: EngineInterface, poging = 1): Promise<{ echt: Echt | null; tekst: string }> {
  const [tp, lp] = [await tegoedPad($), await licentiePad($)]
  const { tekst, zeker } = await leesTegoedTekst($, tp)
  kredietStaat.tegoedZeker = zeker
  // teksten.json (the server's signed texts) sits beside tegoed.json; node reads it itself, but a changed file must not be served from the cache
  const rest = `\u0000${await $.fs.read(lp).catch(() => '')}\u0000${await $.fs.read(await tekstenPad($)).catch(() => '')}`
  const sleutel = `${tekst}${rest}`
  if (sleutel === '\u0000\u0000') return { echt: { codes: [], licentie: null }, tekst }
  if (echtNu?.sleutel === sleutel) return { echt: echtNu.echt, tekst }
  const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'alles', tp, lp], { timeoutMs: 20_000 }).catch(() => null)
  const e = r && r.exitCode === 0 ? leesEchtUit(r.stdout) : null
  if (e && !isZelfdeStand(tekst, e)) {
    const na = await leesTegoedTekst($, tp)
    if (na.zeker && leesTegoed(na.tekst).stand && isZelfdeStand(na.tekst, e)) {
      echtNu = { sleutel: `${na.tekst}${rest}`, echt: e, tekst: na.tekst }
      return { echt: e, tekst: na.tekst }
    }
    if (poging < 3) return echtVan($, poging + 1)
    if (echtNu) return { echt: echtNu.echt, tekst: echtNu.tekst }
    kredietStaat.tegoedZeker = false
    return { echt: e, tekst }
  }
  if (e) echtNu = { sleutel, echt: e, tekst }
  // node could not be run or answered nothing (many chats starting at once): not "no credit" for long; the last check of the same files counts
  else if (echtNu) return { echt: echtNu.echt, tekst }
  else kredietStaat.tegoedZeker = false

  return { echt: e, tekst }
}
export async function echt($: EngineInterface): Promise<Echt | null> {
  return (await echtVan($)).echt
}
/** The server's texts as they count now: the ones node found signed and not yet expired; null otherwise. Never throws. */
export async function tekstenHier($: EngineInterface): Promise<Record<string, string> | null> {
  try {
    const t = (await echtVan($)).echt?.teksten
    if (!t || !(Date.parse(t.tot) > (await $.clock.now()))) return null

    return t.teksten
  } catch {
    return null
  }
}
/** The credit as it counts here: only codes with a good proof, of the file as node checked it. */
export async function leesTegoedHier($: EngineInterface) {
  const { echt: e, tekst } = await echtVan($)

  return echtTegoed(leesTegoed(tekst), e ?? { codes: [], licentie: null }, await $.clock.now())
}
