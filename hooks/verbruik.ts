// The day book of what was really used (LeanMap/verbruik.json).
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { isBoek, leegBoek, voegSamen } from './instel'
import type { Boek } from './instel'
import { map } from './map'
import { bewaarHeel, toonBoek } from './reserve'

// Shared with other files: read and set as verbruikStaat.<name>.
export const verbruikStaat = {
  // What was really used, per day: counted here from each answered request and added to LeanMap/verbruik.json (per account, see eigen), one file for all chats of that account.
  // The settings page calculates from it what a limit would have saved.
  teller: leegBoek(),
  tellerVuil: false,
}

// per account, as the other counters: the limit percentage it is calibrated against is the account's own
async function boekPad($: EngineInterface) {
  return `${await map($)}/LeanMap/verbruik${await eigen($)}.json`
}
const geldigBoek = (j: unknown): Boek | null => (isBoek(j) ? j : null)
// to show: a damaged or busy book shows the newest valid reserve or the last good read, not nought (reserve.ts)
export async function leesBoek($: EngineInterface): Promise<Boek> {
  return toonBoek<Boek>($, await boekPad($), geldigBoek, leegBoek)
}
export async function bewaarBoek($: EngineInterface) {
  if (!verbruikStaat.tellerVuil) return
  const erbij = verbruikStaat.teller
  verbruikStaat.teller = leegBoek()
  verbruikStaat.tellerVuil = false
  // not written: the booking goes back in memory and waits for the next write (reserve.ts)
  if (await bewaarHeel<Boek>($, await boekPad($), geldigBoek, leegBoek, oud => voegSamen(oud, erbij))) return
  verbruikStaat.teller = voegSamen(erbij, verbruikStaat.teller)
  verbruikStaat.tellerVuil = true
}
