// The damage meter, and which part switched itself off because of it.
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { vandaag } from './getallen'
import { kaartPad } from './keuzes'
import { map } from './map'
import { boekSchade, isSchade, leegSchade, leegVanzelf, leesVanzelf, voegSchade, zetWeerAan, zetWeg } from './schade'
import type { SchadeBoek, Vanzelf } from './schade'
import { bewaarHeel, toonBoek } from './reserve'

// Shared with other files: read and set as zelfuitStaat.<name>.
export const zelfuitStaat = {
  // The damage meter (schade.ts): how often the AI looked into what a shortening left out, and which part switched itself off.
  schade: leegSchade(),
  vanzelf: leegVanzelf(),
}

let schadeVuil = false
async function schadePad($: EngineInterface) {
  return `${await map($)}/LeanMap/schade${await eigen($)}.json`
}
const geldigSchade = (j: unknown): SchadeBoek | null => (isSchade(j) ? j : null)
// to show: a damaged or busy book shows the newest valid reserve or the last good read, not nought (reserve.ts)
export async function leesSchade($: EngineInterface): Promise<SchadeBoek> {
  return toonBoek<SchadeBoek>($, await schadePad($), geldigSchade, leegSchade)
}
export async function bewaarSchade($: EngineInterface) {
  if (!schadeVuil) return
  const erbij = zelfuitStaat.schade
  zelfuitStaat.schade = leegSchade()
  schadeVuil = false
  // not written: the booking goes back in memory and waits for the next write (reserve.ts)
  if (await bewaarHeel<SchadeBoek>($, await schadePad($), geldigSchade, leegSchade, oud => voegSchade(oud, erbij))) return
  zelfuitStaat.schade = voegSchade(erbij, zelfuitStaat.schade)
  schadeVuil = true
}
export async function telSchade($: EngineInterface, onderdeel: string, n: number, terug: number) {
  zelfuitStaat.schade = boekSchade(zelfuitStaat.schade, await vandaag($), onderdeel, n, terug)
  schadeVuil = true
}
export async function vanzelfPad($: EngineInterface) {
  return `${await map($)}/LeanMap/vanzelf.json`
}
export async function laadVanzelf($: EngineInterface) {
  zelfuitStaat.vanzelf = leesVanzelf(await $.fs.read(await vanzelfPad($)).catch(() => ''))

  return zelfuitStaat.vanzelf
}
// the warning in the pane dismissed: the part stays off, only the line goes
export async function meldingWeg($: EngineInterface, onderdeel: string) {
  zelfuitStaat.vanzelf = zetWeg(await laadVanzelf($), onderdeel)
  await $.fs.write(await vanzelfPad($), JSON.stringify(zelfuitStaat.vanzelf))
}
export async function isVanzelfUit($: EngineInterface, onderdeel: string) {
  return !!(await laadVanzelf($).catch(() => zelfuitStaat.vanzelf)).uit[onderdeel]
}
export async function weerAan($: EngineInterface, onderdeel: string) {
  const v = await laadVanzelf($)
  if (!v.uit[onderdeel]) return
  zelfuitStaat.vanzelf = zetWeerAan(v, onderdeel, await vandaag($))
  await $.fs.write(await vanzelfPad($), JSON.stringify(zelfuitStaat.vanzelf))
  if (onderdeel === 'kaart') await $.fs.write(await kaartPad($), '0')
}
