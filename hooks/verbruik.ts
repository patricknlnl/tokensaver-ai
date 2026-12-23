// The day book of what was really used (LeanMap/verbruik.json).
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { isBoek, leegBoek, voegSamen } from './instel'
import type { Boek } from './instel'
import { map } from './map'
import { schrijfAls, versieVan } from './schrijf'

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
export async function leesBoek($: EngineInterface): Promise<Boek> {
  try {
    const j: unknown = JSON.parse(await $.fs.read(await boekPad($)))

    return isBoek(j) ? j : leegBoek()
  } catch {
    return leegBoek()
  }
}
export async function bewaarBoek($: EngineInterface) {
  if (!verbruikStaat.tellerVuil) return
  const erbij = verbruikStaat.teller
  verbruikStaat.teller = leegBoek()
  verbruikStaat.tellerVuil = false
  const pad = await boekPad($)
  const v = await versieVan($, pad)
  if (await schrijfAls($, pad, v, JSON.stringify(voegSamen(await leesBoek($), erbij)))) return
  verbruikStaat.teller = voegSamen(erbij, verbruikStaat.teller)
  verbruikStaat.tellerVuil = true
}
