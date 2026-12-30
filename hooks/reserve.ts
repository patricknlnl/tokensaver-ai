// Keeps a reserve copy beside each shared book, and repairs a book that a power cut or a half write left unreadable. A book is only set
// aside after three bad rounds in a row, so one bad read never wipes the history of the book.
import type { EngineInterface } from 'claude-code'
import { meldVeilig } from './map'
import { schrijfAls, schrijfHeel, versieVan } from './schrijf'

const UUR = 3_600_000
const MAX_RONDES = 3
// another chat has the file open right now: not now, never an empty book instead
const BEZET = /EBUSY|EPERM|EACCES|EAGAIN|locked|in use/i
const NIET_DA = /ENOENT/

type Uitslag<T> = { soort: 'goed'; waarde: T } | { soort: 'nieuw' } | { soort: 'bezet' } | { soort: 'kapot' }

// The last book read whole, per file: shown while the file is busy or bad.
const laatst = new Map<string, unknown>()
// Write rounds in a row that found the file bad, per file.
const slechteRondes = new Map<string, number>()

/** Reads a book whole and checks it with `geldig`, which gives the book as it counts or null when it is not valid. */
async function leesUit<T>($: EngineInterface, pad: string, geldig: (j: unknown) => T | null): Promise<Uitslag<T>> {
  let tekst: string
  try {
    tekst = await $.fs.read(pad)
  } catch (e) {
    // busy, or a failure not known here on a file that is there: not now, so nothing is replaced. Not there: a new book.
    if (BEZET.test(String(e))) return { soort: 'bezet' }
    const isDaar = NIET_DA.test(String(e)) ? false : await $.fs.stat(pad).then(() => true, f => BEZET.test(String(f)))

    return { soort: isDaar ? 'bezet' : 'nieuw' }
  }
  let j: unknown
  try {
    j = JSON.parse(tekst)
  } catch {
    // power cut: NUL bytes or a cut-off text
    return { soort: 'kapot' }
  }
  const waarde = geldig(j)

  return waarde === null ? { soort: 'kapot' } : { soort: 'goed', waarde }
}

/** One reserve file with its modification time: a missing one is the oldest (-Infinity); null when it cannot be looked at now. */
async function reserveStand($: EngineInterface, pad: string, i: number): Promise<{ p: string; t: number | null }> {
  const p = `${pad}.reserve${i}`

  return $.fs.stat(p).then(
    (s): { p: string; t: number | null } => ({ p, t: (s as { mtimeMs?: number }).mtimeMs ?? 0 }),
    (e): { p: string; t: number | null } => ({ p, t: NIET_DA.test(String(e)) ? -Infinity : null }),
  )
}

/** Keeps a copy of a book that was written well: at most once an hour, into the reserve file that is missing or the oldest.
 * Never throws and is not awaited by the booking, so a failing copy never delays or breaks it. */
export async function reserveNa($: EngineInterface, pad: string, tekst: string): Promise<void> {
  try {
    const [r0, r1] = await Promise.all([reserveStand($, pad, 0), reserveStand($, pad, 1)])
    // a reserve that cannot be looked at now: not written over either
    if (r0.t === null || r1.t === null) return
    // the mtimes decide, not memory: many chats share these files
    const nu = await $.clock.now()
    if (Math.abs(nu - Math.max(r0.t, r1.t)) < UUR) return
    await schrijfHeel($, r0.t <= r1.t ? r0.p : r1.p, tekst)
  } catch {
    // the copy is only a copy: the book itself is already written
  }
}

/** The newest reserve that reads and checks: its text and what it counts as; null when there is none. */
export async function nieuwsteReserve<T>($: EngineInterface, pad: string, geldig: (j: unknown) => T | null): Promise<{ tekst: string; waarde: T } | null> {
  const stand = await Promise.all([0, 1].map(i => reserveStand($, pad, i)))
  const kandidaten = stand
    .filter((x): x is { p: string; t: number } => x.t !== null && x.t !== -Infinity)
    .sort((a, b) => b.t - a.t)
  for (const k of kandidaten) {
    try {
      const tekst = await $.fs.read(k.p)
      const waarde = geldig(JSON.parse(tekst))
      if (waarde !== null) return { tekst, waarde }
    } catch {
      // not readable or not valid: the next one
    }
  }

  return null
}

/** For showing: the book as it counts now. Not there: empty. Busy: the last one read whole. Bad: the newest valid reserve, else the last one read whole. */
export async function toonBoek<T>($: EngineInterface, pad: string, geldig: (j: unknown) => T | null, leeg: () => T): Promise<T> {
  const r = await leesUit($, pad, geldig)
  if (r.soort === 'goed') {
    laatst.set(pad, r.waarde)

    return r.waarde
  }
  if (r.soort === 'nieuw') return leeg()
  if (r.soort === 'kapot') {
    const res = await nieuwsteReserve($, pad, geldig)
    if (res) return res.waarde
  }

  return (laatst.get(pad) as T | undefined) ?? leeg()
}

async function stempelVan($: EngineInterface) {
  const d = new Date(await $.clock.now())
  const z = (n: number) => String(n).padStart(2, '0')

  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`
}

/** The base the booking goes into, and the version it is written on (null: a plain write). null: not now, the booking stays in memory. */
async function basisSchrijf<T>($: EngineInterface, pad: string, geldig: (j: unknown) => T | null, leeg: () => T): Promise<{ oud: T; versie: number | null } | null> {
  const v = await versieVan($, pad)
  const r = await leesUit($, pad, geldig)
  if (r.soort === 'goed') {
    slechteRondes.delete(pad)
    laatst.set(pad, r.waarde)

    return { oud: r.waarde, versie: v }
  }
  if (r.soort === 'bezet') return null
  if (r.soort === 'nieuw') {
    slechteRondes.delete(pad)
    // a new book starts from the newest valid reserve, when there is one
    return { oud: (await nieuwsteReserve($, pad, geldig))?.waarde ?? leeg(), versie: v }
  }

  // bad: left alone, the booking waits in memory. Only the third round in a row goes on.
  const n = (slechteRondes.get(pad) ?? 0) + 1
  slechteRondes.set(pad, n)
  if (n < MAX_RONDES) return null

  // one more read first: another chat may have repaired it meanwhile
  const v2 = await versieVan($, pad)
  const r2 = await leesUit($, pad, geldig)
  if (r2.soort === 'goed') {
    slechteRondes.delete(pad)
    laatst.set(pad, r2.waarde)

    return { oud: r2.waarde, versie: v2 }
  }
  if (r2.soort === 'bezet') return null
  if (r2.soort === 'nieuw') {
    slechteRondes.delete(pad)

    return { oud: (await nieuwsteReserve($, pad, geldig))?.waarde ?? leeg(), versie: v2 }
  }

  // still bad: set aside under its own name. Without a rename nothing is lost, and the next round tries again.
  try {
    await $.fs.rename(pad, `${pad}.kapot-${await stempelVan($)}`)
  } catch {
    return null
  }
  slechteRondes.delete(pad)
  meldVeilig($, 'fout', 'boek', 'hersteld', pad.split(/[\\/]/).pop() ?? pad)

  // the book is gone now: version 0 means only a chat that finds it missing writes, so one chat wins
  return { oud: (await nieuwsteReserve($, pad, geldig))?.waarde ?? leeg(), versie: 0 }
}

/** Writes a book with the booking in it. True when it landed. False (busy, bad, or a write that threw): the caller keeps the booking. */
export async function bewaarHeel<T>($: EngineInterface, pad: string, geldig: (j: unknown) => T | null, leeg: () => T, voeg: (oud: T) => T): Promise<boolean> {
  try {
    const basis = await basisSchrijf($, pad, geldig, leeg)
    if (!basis) return false
    const tekst = JSON.stringify(voeg(basis.oud))
    if (!(await schrijfAls($, pad, basis.versie, tekst))) return false
    void reserveNa($, pad, tekst)

    return true
  } catch {
    return false
  }
}
