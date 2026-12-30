// The day book of what was saved, per part (LeanMap/bespaard.json): reading it.
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { map } from './map'
import { toonBoek } from './reserve'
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
// to show: the book as it counts now (reserve.ts): a busy or damaged book shows the last good read or the newest valid reserve, never nought
export async function toonSpaar($: EngineInterface): Promise<SpaarBoek> {
  return toonBoek<SpaarBoek>($, await spaarPad($), schoonSpaar, leegSpaar)
}
