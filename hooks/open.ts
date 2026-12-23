// Which features are open here, by credit or licence.
import type { EngineInterface } from 'claude-code'
import { lees } from './aanuit'
import { abonnementStaat, leesBron } from './abonnement'
import { eigen } from './account'
import { logRegel } from './dagboek'
import { vandaag } from './getallen'
import { echtVan, kredietStaat, leesTegoedHier, licentie } from './krediet'
import { FUNCTIES, openNu, planVoor } from './licentie'
import type { Functie } from './licentie'
import { map } from './map'
import { echtTegoed, leesTegoed, saldo } from './tegoed'

// Shared with other files: read and set as openStaat.<name>.
export const openStaat = {
  // Which features are open here, worked out at most every 30 seconds (it is asked for every tool description) and again at once
  // after the credit or licence changed (openWeg). Also written to LeanMap/open.json: kaart-hook.mjs and the kaart and lean-browser
  // scripts run outside the engine and read it there; without that file they keep the technique off.
  openCache: null as { t: number; open: ReadonlySet<string> } | null,
  openGeschreven: '',
}

let openGemeld = false
let onzeker = 0
/** Once per start, in the day log: what the credit stood at when the open features were first worked out (numbers only). */
async function logTegoed($: EngineInterface, open: number, zeker: boolean) {
  try {
    const { echt: e, tekst } = await echtVan($)
    const ruw = leesTegoed(tekst)
    const t = echtTegoed(ruw, e ?? { codes: [], licentie: null }, await $.clock.now())
    await logRegel($, { k: 'tegoed', open, zeker: zeker ? 1 : 0, v: ruw.v, saldo: Math.round(saldo(t) * 100) / 100, codes: ruw.v === 1 ? ruw.codes.length : 0, licentie: e?.licentie ? 1 : 0, node: e ? 1 : 0 })
  } catch {
    // the log is not worth a failure
  }
}
export const openWeg = () => {
  openStaat.openCache = null
}
export async function openHier($: EngineInterface): Promise<ReadonlySet<string>> {
  const nu = await $.clock.now()
  if (openStaat.openCache && nu - openStaat.openCache.t < 30_000) return openStaat.openCache.open
  const l = await licentie($)
  const lijst: string[] = l.betaald.length === 0 ? FUNCTIES.map(([f]) => f) : openNu(l, planVoor(await leesBron($).catch(() => ''), abonnementStaat.planNu), await vandaag($), saldo(await leesTegoedHier($)))
  // an unsure read (see leesTegoedTekst) is asked again within two seconds and not written for the scripts outside the engine
  // at most five times in a row: a file that stays broken, or node that cannot run here at all, then counts as it is read
  const zeker = kredietStaat.tegoedZeker || l.betaald.length === 0 || onzeker >= 5
  onzeker = zeker ? 0 : onzeker + 1
  openStaat.openCache = { t: zeker ? nu : nu - 28_000, open: new Set(lijst) }
  // only where something is paid: with everything free the credit changes nothing
  if (!openGemeld && l.betaald.length > 0) {
    openGemeld = true
    void logTegoed($, lijst.length, zeker)
  }
  const tekst = JSON.stringify({ open: lijst })
  if (zeker && tekst !== openStaat.openGeschreven) {
    openStaat.openGeschreven = tekst
    await $.fs.write(`${await map($)}/LeanMap/open${await eigen($)}.json`, tekst).catch(() => undefined)
  }

  return openStaat.openCache.open
}
export async function magHier($: EngineInterface, f: Functie) {
  try {
    return (await openHier($)).has(f)
  } catch {
    return true
  }
}
/** Off for this feature: the whole saver switched off, or the feature not open (no credit, no licence). */
export async function uitVoor($: EngineInterface, f: Functie) {
  return (await lees($)) || !(await magHier($, f))
}
