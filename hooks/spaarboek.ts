// The day book of what was saved, per part (LeanMap/bespaard.json): reading it.
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { map } from './map'
import { leegSpaar, schoonSpaar } from './spaar'
import type { SpaarBoek } from './spaar'

// Shared with other files: read and set as spaarboekStaat.<name>.
export const spaarboekStaat = {
  spaar: leegSpaar(),
  spaarVuil: false,
}

export async function spaarPad($: EngineInterface) {
  return `${await map($)}/LeanMap/bespaard${await eigen($)}.json`
}
// null: the book is there but could not be read whole (another chat was writing it). Then nothing is written: on 6 Dec 2026 such a read
// came back empty and the whole book was written over with one booking. A book that is not there counts as new; one that is busy three times running too.
let spaarMis = 0
let spaarLaatst: SpaarBoek = leegSpaar()
// to show: the last book read whole, so a read during another chat's write does not show nought
export async function toonSpaar($: EngineInterface) {
  return (await leesSpaar($)) ?? spaarLaatst
}
export async function leesSpaar($: EngineInterface): Promise<SpaarBoek | null> {
  let t: string
  try {
    t = await $.fs.read(await spaarPad($))
  } catch (e) {
    return !/EBUSY|EPERM|EACCES|EAGAIN|locked|in use/i.test(String(e)) || ++spaarMis >= 3 ? leegSpaar() : null // busy: another chat has it open
  }
  spaarMis = 0
  try {
    const j: unknown = JSON.parse(t)

    const b = schoonSpaar(j)
    if (!b) return null
    spaarLaatst = b

    return b
  } catch {
    return null
  }
}
