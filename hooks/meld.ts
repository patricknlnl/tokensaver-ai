// Reports of errors and actions to the tokensaver server, so a problem shows up without waiting for a support ticket.
// Only counts: one number per day and kind of event, with a short cleaned text of the place or the message. Never a
// person's name, a path, an address or the content of a chat. Kept in LeanMap/meld.json; sent at most once an hour.
// One random number per installation, made once, kept in LeanMap/meld-id and sent with each report as `i`; the server
// keeps only a short hash of it. It is never in meld.json and never derived from an account or other data.
// `LeanMap/meld-uit` (any content) turns all of it off: meld and stuur then do nothing.
import type { EngineInterface } from 'claude-code'

const SERVER_MELD = 'https://api.tokensaver.ai/meld'
const UUR = 3_600_000
const MAX_SLEUTELS = 500
const MAX_REGEL = 200
const PATROON_ID = /^[A-Za-z0-9_-]{16,32}$/

export type Item = { dag: string; t: 'fout' | 'actie'; plek: string; soort: string; regel?: string; n: number }
type Staat = { laatst?: number; tellers: Record<string, Item> }
export type Kop = { v: unknown; cc: unknown; s: unknown; os: unknown; node: unknown; py: unknown }

const pad = (lm: string) => `${lm}/meld.json`

/** Every change to meld.json goes one after the other, so two events in the same moment never lose a count. */
let rij: Promise<unknown> = Promise.resolve()
const eenByEen = <T>(fn: () => Promise<T>): Promise<T> => {
  const r = rij.then(fn)
  rij = r.catch(() => undefined)

  return r
}

async function uit($: EngineInterface, lm: string) {
  return $.fs.exists(`${lm}/meld-uit`).catch(() => false)
}

async function leesStaat($: EngineInterface, lm: string): Promise<Staat> {
  try {
    const o = JSON.parse(await $.fs.read(pad(lm))) as Partial<Staat>
    if (typeof o === 'object' && o !== null && typeof o.tellers === 'object' && o.tellers !== null) return o as Staat
  } catch {
    // no file yet, or one that does not read: start again
  }

  return { tellers: {} }
}

function schrijf(lm: string, $: EngineInterface, s: Staat) {
  return $.fs.write(pad(lm), JSON.stringify(s)).catch(() => undefined)
}

/**
 * The installation number: made once, from 16 random bytes, kept in `${lm}/meld-id`. An existing value is used when it
 * matches the pattern. Never throws: undefined when it cannot be read, made or kept.
 */
export async function installatieNummer($: EngineInterface, lm: string): Promise<string | undefined> {
  try {
    const bestaand = (await $.fs.read(`${lm}/meld-id`).catch(() => '')).trim()
    if (PATROON_ID.test(bestaand)) return bestaand

    const bytes = crypto.getRandomValues(new Uint8Array(16))
    const nieuw = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    try {
      await $.fs.write(`${lm}/meld-id`, nieuw)
    } catch {
      return undefined
    }
    const terug = (await $.fs.read(`${lm}/meld-id`).catch(() => '')).trim()

    return PATROON_ID.test(terug) ? terug : undefined
  } catch {
    return undefined
  }
}

/**
 * The text a report may carry: no file path (Windows or Unix, the home folder too), no e-mail address, no hex string of 16
 * or more characters (an id or a key), no text in double quotes or long text in single quotes (an error may quote the start
 * of a file, as JSON.parse does), one line, at most 200 characters.
 */
export const schoon = (regel: string): string => {
  const t = regel
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '<mail>')
    // a folder name can hold spaces (a person's name): everything up to the last slash belongs to the path
    .replace(/\b[A-Za-z]:[\\/](?:[^"'<>|:\r\n]*[\\/])?[^\s"'<>|]*/g, '<pad>')
    .replace(/(^|[\s"'(=])(?:~|\/)(?:[^\s"'<>|]*\/)+[^\s"'<>|]*/g, '$1<pad>')
    .replace(/(?<![0-9a-fA-F])[0-9a-fA-F]{16,}(?![0-9a-fA-F])/g, '<hex>')
    .replace(/"[^"]*"/g, '"..."')
    .replace(/'[^']{25,}'/g, "'...'")

  return t.replace(/\s+/g, ' ').trim().slice(0, MAX_REGEL)
}

/** What a failed program says in a report: the last line of its error, with everything between quotes left out, so nothing of a file goes along. */
export const laatsteRegel = (stderr: string): string =>
  (stderr.trim().split('\n').at(-1) ?? '').replace(/'[^']*'|"[^"]*"/g, '…').replace(/(?:\b[A-Za-z]:[\\/]|[~/]).*?(?=: |$)/g, '<pad>').trim().slice(0, 120) || 'geen tekst'

/** Counts one event today under (dag, t, plek, soort, regel). A new key past 500 is dropped. */
export async function meld($: EngineInterface, lm: string, t: 'fout' | 'actie', plek: string, soort: string, regel?: string): Promise<void> {
  try {
    if (await uit($, lm)) return
    const nu = await $.clock.now()
    const dag = new Date(nu).toISOString().slice(0, 10)
    // an action is a name and a count, never a text
    const r = t === 'actie' || regel === undefined ? undefined : schoon(regel)
    const sleutel = JSON.stringify([dag, t, plek, soort, r ?? null])
    await eenByEen(async () => {
      const s = await leesStaat($, lm)
      const bestaand = s.tellers[sleutel]
      if (bestaand) bestaand.n += 1
      else if (Object.keys(s.tellers).length < MAX_SLEUTELS) {
        s.tellers[sleutel] = { dag, t, plek, soort, ...(r === undefined ? {} : { regel: r }), n: 1 }
      } else return
      await schrijf(lm, $, s)
    })
  } catch {
    // a report never costs the person anything
  }
}

/**
 * Sends the counted items to the server: at most once an hour unless `forceer` (the end of a session). The time of the send
 * is kept before it goes, so a failing server is not hammered. On a 2xx answer the sent counts are taken away; otherwise
 * they stay for the next time. Never throws, never shows anything.
 */
export async function stuur($: EngineInterface, lm: string, kop: Kop, forceer = false): Promise<void> {
  try {
    if (await uit($, lm)) return
    const nu = await $.clock.now()
    const verstuurd = await eenByEen(async () => {
      const s = await leesStaat($, lm)
      if (!forceer && s.laatst !== undefined && nu - s.laatst < UUR) return null
      const items = Object.values(s.tellers).map(i => ({ ...i }))
      if (items.length === 0) return null
      s.laatst = nu
      await schrijf(lm, $, s)

      return items
    })
    if (!verstuurd) return

    // the installation number goes along only when there is something to send; without it the items still go
    const nummer = await installatieNummer($, lm)

    // the server (verkoop/server/teller.mjs, leesMeldItems) reads the day as `d` and drops an item without it
    const body = JSON.stringify({ ...kop, ...(nummer === undefined ? {} : { i: nummer }), items: verstuurd.map(i => ({ d: i.dag, t: i.t, plek: i.plek, soort: i.soort, ...(i.regel === undefined ? {} : { regel: i.regel }), n: i.n })) })
    const antwoord = await $.http
      .fetch(SERVER_MELD, { method: 'POST', headers: { 'content-type': 'application/json' }, body, timeoutMs: 10_000 })
      .catch(() => null)
    if (!antwoord || antwoord.status < 200 || antwoord.status > 299) return

    await eenByEen(async () => {
      const s = await leesStaat($, lm)
      for (const i of verstuurd) {
        const sleutel = JSON.stringify([i.dag, i.t, i.plek, i.soort, i.regel ?? null])
        const teller = s.tellers[sleutel]
        if (!teller) continue
        teller.n -= i.n
        if (teller.n <= 0) delete s.tellers[sleutel]
      }
      await schrijf(lm, $, s)
    })
  } catch {
    // no send, no error shown: the counts stay in meld.json
  }
}
