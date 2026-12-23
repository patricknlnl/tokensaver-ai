// The log and the measurement of the chain (keten.jsonl).
import type { EngineInterface } from 'claude-code'
import { logRegel } from './dagboek'
import { schoon, soort as logSoort } from './logboek'
import { chatId, map, meldVeilig } from './map'
import { schrijfAls, versieVan } from './schrijf'
import { waarde } from './tabel'

// De keten (bèta): elke keer een regel in LeanMap/keten.jsonl (gelezen, fout, uitslag, terug) en in het logboek. Alleen om achteraf te zien wat
// het opleverde. Only the image part of a read counts as a saving, like beeld (counter beeld-tel, action 'keten'); cheaper writers never count.
// One file for every chat, read whole and written back with the line added. While many chats wrote at once (9 Dec 2026: 12 of 196 lines
// left) lines were lost in two ways: a write over what another chat had just added, and a read that failed while the file was there,
// after which the one new line replaced all of it. So the line is written on the version the file stood at before it was read, and tried
// again when that missed. Only the stat says that the file is not there (what a failed read says is not documented): it is then made,
// and only while it is still absent. A file that is there and cannot be read now is never written over; one that is empty or ends
// halfway a line (another chat is writing it) is left for this try. Where no version can be had, only the last try writes without one,
// as it always was, and only behind a file that was read whole. No pause between the tries: a test's clock does not move by itself.
// False: the line did not land in this file; it is in the log book all the same.
const KETEN_POGINGEN = waarde<number>('KETEN_POGINGEN')
async function ketenErbij($: EngineInterface, pad: string, regel: string) {
  let doel = '' // what a write of ours that failed may have left a part of
  for (let rest = KETEN_POGINGEN - 1; rest >= 0; rest--) {
    const v = await versieVan($, pad)
    if (v === null && rest > 0) continue // cannot be said now: asked again
    let nu = ''
    if (v !== 0) {
      try {
        nu = await $.fs.read(pad)
      } catch {
        continue // there, and not to be read now
      }
    }
    if (doel && nu.startsWith(doel)) return true // the write that failed has landed after all
    // a part of what the failed write left, or nothing changed since: the same text again; else the line goes behind what is there now
    if (!doel || !doel.startsWith(nu)) {
      const isHeel = v === 0 || nu.endsWith('\n')
      if (!isHeel && (rest > 0 || v === null)) continue
      const basis = isHeel || nu === '' ? nu : `${nu}\n`
      doel = `${basis.length > 1e6 ? basis.slice(basis.indexOf('\n', basis.length - 5e5) + 1) : basis}${regel}\n`
    }
    const isGezet = await schrijfAls($, pad, v, doel).catch(() => null)
    if (isGezet) return true
    if (isGezet === false) doel = '' // the version missed and nothing was written: the next try starts from what is there then
  }

  return false
}
let ketenRij: Promise<unknown> = Promise.resolve()
export function ketenLog($: EngineInterface, regel: Record<string, unknown>) {
  void logRegel($, { k: 'keten', wat: logSoort(regel.k, 20), ...schoon(regel) })
  ketenRij = ketenRij
    .then(async () => {
      const pad = `${await map($)}/LeanMap/keten.jsonl`
      const tekst = JSON.stringify({ t: new Date(await $.clock.now()).toISOString(), chat: (await chatId($).catch(() => '')).slice(0, 8), ...regel })
      if (!(await ketenErbij($, pad, tekst))) await logRegel($, { k: 'ketenmis', wat: logSoort(regel.k, 20) })
    })
    .catch(() => undefined)

  return ketenRij
}
// Test phase of the chain: what keten-rapport.mjs needs to say whether it worked in a chat: the start (threshold, version, loaded from the
// source folder or from an installed copy), the instruction put in the prompt, each subagent started and done. Numbers and kinds only, no
// content and no paths; nothing here counts as a saving. Nothing here throws.
const ketenZinGelogd = new Set<string>()
// subagent -> the turn of the main chat (ketenBeurtNr) in which it started; removed once it is done, so what is left is still running
export const ketenHulp = new Map<string, number>()
export async function ketenStart($: EngineInterface, drempel: string) {
  try {
    const root = String($.plugin.root ?? '').replace(/\\/g, '/')
    const versie = await $.fs
      .read(`${root}/.claude-plugin/plugin.json`)
      .then(t => String((JSON.parse(t) as { version?: unknown }).version ?? ''), () => '')
    await ketenLog($, { k: 'start', drempel, versie: logSoort(versie, 20), bron: /\/(?:plugins\/cache|\.claude\/tokensaver\.ai)(?:\/|$)/.test(root) ? 'uitgave' : 'map' })
  } catch (x) {
    meldVeilig($, 'fout', 'keten', String((x as Error)?.name || 'stil'), String((x as Error)?.message ?? ''))
    // the log never stands in the way of the session
  }
}
/** A local trial addition to the chain instruction, to test a new wording on this computer before the server sends it:
 *  LeanMap/keten-proef.txt, at most 4000 characters, put behind the server's signed instruction; '' when the file is absent.
 *  It only works with the signed instruction (so with credit), and the log says how long it was. */
export async function leesKetenProef($: EngineInterface): Promise<string> {
  return String((await $.fs.read(`${await map($)}/LeanMap/keten-proef.txt`).catch(() => '')) ?? '')
    .trim()
    .slice(0, waarde<number>('KETEN_PROEF_MAX'))
}
export async function ketenZinLog($: EngineInterface, drempel: string, tekens: number, proef = 0) {
  try {
    const sleutel = `${await chatId($).catch(() => '')}|${drempel}`
    if (ketenZinGelogd.has(sleutel)) return
    ketenZinGelogd.add(sleutel)
    // which surfaces the session draws on at this moment (empty in a plain -p run): measured first, so that the chain can later
    // stay off where nobody wakes the model after a background subagent; kinds only
    const vlakken = await $.session.surfaces().then(v => v.map(x => logSoort(String(x), 12)).sort().join('+'), () => 'fout')
    await ketenLog($, { k: 'zin', drempel, tekens, ...(proef ? { proef } : {}), vlakken: vlakken || 'geen' })
  } catch {
    // the log never stands in the way of the prompt
  }
}
// The chain's own measurement: output tokens and dollars per chat or subagent since its turn began ('' = the main chat), and what
// happened with the chain in the main chat's turn. Numbers only; written to keten.jsonl at 'hulpklaar' and as one 'beurt' line.
export const ketenSom = new Map<string, { n: number; uit: number; usd: number }>()
export const ketenBeurtLeeg = () => ({ hulp: 0, hulpVerzoeken: 0, hulpUit: 0, hulpUsd: 0, hulpMs: 0, hulpFout: 0, gelezen: 0, leesFout: 0 })

// Shared with other files: read and set as ketenlogStaat.<name>.
export const ketenlogStaat = {
  ketenBeurt: ketenBeurtLeeg(),
  // the number of the main chat's current turn: 1 for the first, one higher after each turn end (also without chain work), so that a
  // subagent that finishes later is still counted in the turn that started it
  ketenBeurtNr: 1,
}

export const ketenOpen = (nr: number) => {
  let n = 0
  for (const v of ketenHulp.values()) if (v === nr) n++

  return n
}
export const ketenTel = (agent: string, uit: number, usd: number | null) => {
  const s = ketenSom.get(agent) ?? { n: 0, uit: 0, usd: 0 }
  ketenSom.set(agent, { n: s.n + 1, uit: s.uit + uit, usd: s.usd + (usd ?? 0) })
}
// What the chain's image counted, per solution file or folder it stood for (and per keten text file): a whole Read of it by the same
// loop takes that part back. draad: the loop of the keten read; isMap: the solution was a folder (a git diff), so a file inside it counts.
export const ketenBron: { draad: string; pad: string; isMap: boolean; sleutel: string }[] = []
