// Logs the settings again whenever one changed.
import type { EngineInterface } from 'claude-code'
import { spaarBron } from './abonnement'
import { logRegel } from './dagboek'
import { doorTot } from './doorduw'
import { INSTELLINGEN, instelWaarde, soort as logSoort } from './logboek'
import { map } from './map'
import { eigenVersie } from './nieuw'
import { openHier } from './open'
import { zelfuitStaat } from './zelfuit'

// The settings, logged again whenever one changed: the files in LeanMap, what is open (licence, credit), what switched itself off and
// why, the compaction window as this process has it, and the version of the plugin.
let instelGelogd = ''
let versieNu = ''
export async function logInstelling($: EngineInterface) {
  const m = await map($)
  const w: Record<string, string | null> = {}
  const ruw = await Promise.all(INSTELLINGEN.map(n => $.fs.read(`${m}/LeanMap/${n}`).catch(() => null))) // together: a turn waits for one read, not thirteen
  INSTELLINGEN.forEach((n, i) => {
    w[n] = instelWaarde(ruw[i] ?? null)
  })
  if (versieNu === '') versieNu = logSoort(await eigenVersie($), 20)
  const merk = (await $.env.get('TOKENSAVER_VENSTER').catch(() => undefined)) ?? ''
  const o = {
    versie: versieNu,
    ...w,
    open: [...(await openHier($).catch(() => new Set<string>()))].sort(),
    vanzelf: Object.fromEntries(Object.entries(zelfuitStaat.vanzelf.uit).map(([k, v]) => [logSoort(k, 20), logSoort(v?.reden, 12)])),
    venster: instelWaarde((await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW').catch(() => undefined)) ?? null),
    doorwerk: (await doorTot($).catch(() => 0)) > 0 ? 1 : 0,
    bron: await spaarBron($).catch(() => ''),
    ...(/^[\d|]{1,40}$/.test(merk) ? { merk } : {}),
  }
  const tekst = JSON.stringify(o)
  if (tekst === instelGelogd) return
  instelGelogd = tekst
  await logRegel($, { k: 'instelling', ...o })
}
