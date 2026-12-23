// The weekly look: switches off a part that costs more than it saves, and says once a week what was counted.
import type { EngineInterface } from 'claude-code'
import { lees } from './aanuit'
import { leesAbo } from './abonnement'
import { vandaag } from './getallen'
import { beeld, voegSamen } from './instel'
import { kaartPad } from './keuzes'
import { map } from './map'
import { modelZin, moetWeek, weekZin } from './moment'
import { moetUit, schadeBeeld, uitTekst, voegSchade, zetUit } from './schade'
import { spaarBeeld, voegSpaar } from './spaar'
import { spaarboekStaat, toonSpaar } from './spaarboek'
import { t as tr } from './taal'
import { leesBoek, verbruikStaat } from './verbruik'
import { stopWarm } from './warmhoud'
import { laadVanzelf, leesSchade, vanzelfPad, zelfuitStaat } from './zelfuit'

// Looks at the week of each part that can go off; at most once per ten minutes, and never while the saver is off.
let vanzelfGekeken = -Infinity
export async function kijkVanzelf($: EngineInterface) {
  const nu = await $.clock.now()
  if (nu - vanzelfGekeken < 600_000 || (await lees($))) return
  vanzelfGekeken = nu
  const dag = await vandaag($)
  let v = await laadVanzelf($)
  for (const x of moetUit(voegSpaar(await toonSpaar($), spaarboekStaat.spaar), voegSchade(await leesSchade($), zelfuitStaat.schade), v, dag)) {
    v = zetUit(v, dag, x)
    await $.fs.write(await vanzelfPad($), JSON.stringify(v))
    if (x.onderdeel === 'kaart') await $.fs.write(await kaartPad($), '1')
    const zin = `tokensaver.ai: ${uitTekst(x.onderdeel, x)} ${tr('Weer aanzetten kan in /tokensaver instellingen.', 'You can turn it back on in /tokensaver settings.')}`
    $.ui.toast(zin)
    $.ui.log(zin)
  }
  zelfuitStaat.vanzelf = v
  if (v.uit.warm) stopWarm()
}
// One sentence per seven days with what was counted (moment.ts); LeanMap/weekzin holds the day of the last one.
let weekGekeken = -Infinity
export async function weekMelding($: EngineInterface) {
  const nu = await $.clock.now()
  if (nu - weekGekeken < 3_600_000 || (await lees($))) return
  weekGekeken = nu
  const dag = await vandaag($)
  const pad = `${await map($)}/LeanMap/weekzin`
  const sb = spaarBeeld(voegSpaar(await toonSpaar($), spaarboekStaat.spaar), dag)
  if (!moetWeek((await $.fs.read(pad).catch(() => '')).trim(), sb.sinds, dag)) return
  await $.fs.write(pad, dag)
  const zin = weekZin(sb.week, await leesAbo($), schadeBeeld(voegSchade(await leesSchade($), zelfuitStaat.schade), dag).week.kort) + modelZin(beeld(voegSamen(await leesBoek($), verbruikStaat.teller), dag))
  $.ui.toast(zin)
  $.ui.log(zin)
}
