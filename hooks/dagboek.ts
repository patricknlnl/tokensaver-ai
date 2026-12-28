// Writes the log book: the lines of this chat, of reading as images, and why an output was shortened or not.
import type { EngineInterface } from 'claude-code'
import { vandaag } from './getallen'
import { LOG_DEEL, LOG_MAX_REGELS, isOud, laatsteDeel, logNaam, schoon, soort as logSoort, woord } from './logboek'
import { chatId, map } from './map'
import { maakRij } from './rij'

// The log book (logboek.ts): a line for every request, tool call, compaction, subagent start, turn, request of the plugin's own and
// change of a setting, in LeanMap/logboek/<day>-<chat>-<part>.jsonl. Numbers and kinds only. Kept in memory and written at the end of
// each turn of the main chat, every 10 seconds and when the session ends; `node logboek-rapport.mjs` reads it.
let logRegels: string[] = []
let logWeg = 0 // lines not kept because writing failed for too long
export const logRij = maakRij()
let logDeel: { kop: string; n: number; tekst: string } | null = null // the part last written, so writing on need not read it back
export async function logRegel($: EngineInterface, regel: Record<string, unknown>) {
  try {
    if (logRegels.length >= LOG_MAX_REGELS) {
      logWeg++

      return
    }
    logRegels.push(JSON.stringify({ t: new Date(await $.clock.now()).toISOString(), ...regel }))
  } catch {
    // the log book never stands in the way of the work
  }
}
async function logMap($: EngineInterface) {
  return `${await map($)}/LeanMap/logboek`
}
export function bewaarLog($: EngineInterface) {
  return logRij.doe(async () => {
    if (logWeg > 0 && logRegels.length < LOG_MAX_REGELS) {
      logRegels.push(JSON.stringify({ t: new Date(await $.clock.now()).toISOString(), k: 'weg', n: logWeg }))
      logWeg = 0
    }
    if (logRegels.length === 0) return
    const m = await logMap($)
    const dag = await vandaag($)
    const chat = await chatId($)
    const kop = logNaam(dag, chat, 0).slice(0, -'0.jsonl'.length)
    let d = logDeel?.kop === kop ? logDeel : null
    if (!d) {
      const namen = (await $.fs.list(m).catch(() => [])).map(x => x.name)
      const n = laatsteDeel(namen, dag, chat)
      const tekst = await $.fs.read(`${m}/${logNaam(dag, chat, n)}`).catch(() => null)
      // a part that is there but cannot be read is left as it is: the lines go in the next one
      d = tekst === null && namen.includes(logNaam(dag, chat, n)) ? { kop, n: n + 1, tekst: '' } : { kop, n, tekst: tekst ?? '' }
    }
    for (;;) {
      let tekst: string = d.tekst
      let i = 0
      while (i < logRegels.length && (tekst === '' || tekst.length + (logRegels[i] as string).length + 1 <= LOG_DEEL)) tekst += `${logRegels[i++] as string}\n`
      if (i > 0) {
        await $.fs.write(`${m}/${logNaam(dag, chat, d.n)}`, tekst)
        logRegels = logRegels.slice(i) // lines that came in while writing stay
        d = { kop, n: d.n, tekst }
        logDeel = d
      }
      if (logRegels.length === 0) return
      d = { kop, n: d.n + 1, tekst: '' } // this part is full
      logDeel = d
    }
  })
}
export async function ruimLog($: EngineInterface) {
  const m = await logMap($)
  const dag = await vandaag($)
  for (const x of await $.fs.list(m).catch(() => [])) if (x.kind === 'file' && isOud(x.name, dag)) await $.fs.remove(`${m}/${x.name}`).catch(() => undefined)
}
// Every event of reading as images, one line each in LeanMap/beeld.jsonl (numbers only; `node beeld-rapport.mjs` reads it):
// gelezen (a file given as images), fout (no image could be made), terug (read with Read after all), rem (a change held back), uit (asked while off).
// The lines wait here for the queue: the file is read and written whole, so what came in meanwhile goes in one go.
const BEELD_WACHT_MAX = 500
const beeldRij = maakRij()
let beeldWacht: Record<string, unknown>[] = []

export function beeldLog($: EngineInterface, regel: Record<string, unknown>) {
  void logRegel($, { k: 'beeld', wat: logSoort(regel.k, 20), ...schoon(regel) })
  if (beeldWacht.length < BEELD_WACHT_MAX) beeldWacht.push(regel)

  return beeldRij.doe(async () => {
    if (beeldWacht.length === 0) return
    const pad = `${await map($)}/LeanMap/beeld.jsonl`
    const oud = await $.fs.read(pad).catch(() => '')
    const kort = oud.length > 1e6 ? oud.slice(oud.indexOf('\n', oud.length - 5e5) + 1) : oud
    const vast = { t: new Date(await $.clock.now()).toISOString(), chat: (await chatId($).catch(() => '')).slice(0, 8) }
    const mee = beeldWacht
    beeldWacht = []
    await $.fs.write(pad, `${kort}${mee.map(r => `${JSON.stringify({ ...vast, ...r })}\n`).join('')}`)
  })
}

// Why an output was or was not shortened: numbers only, per chat, written at the end of a turn.
const redenen: Record<string, { n: number; tekens: number; weg: number }> = {}
export const reden = (naam: string, tekens: number, weg = 0) => {
  const r = (redenen[naam] ??= { n: 0, tekens: 0, weg: 0 })
  r.n++
  r.tekens += tekens
  r.weg += weg
}
export async function bewaarRedenen($: EngineInterface) {
  if (!Object.keys(redenen).length) return
  const pad = `${await map($)}/LeanMap/reden-${(await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)}.json`
  let t: typeof redenen = {}
  try {
    t = JSON.parse(await $.fs.read(pad)) as typeof redenen
  } catch {
    // first time
  }
  const nieuw: typeof redenen = {} // what came in since the last write: the log book gets the same as the file
  for (const [k, v] of Object.entries(redenen)) {
    const w = t[k] ?? { n: 0, tekens: 0, weg: 0 }
    t[k] = { n: w.n + v.n, tekens: w.tekens + v.tekens, weg: w.weg + v.weg }
    nieuw[woord(k)] = { ...v }
    delete redenen[k]
  }
  void logRegel($, { k: 'redenen', r: nieuw })
  await $.fs.write(pad, JSON.stringify(t))
}
