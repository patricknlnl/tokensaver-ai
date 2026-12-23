// The reports made afterwards from the person's own chat logs: the look-back and the cost per request.
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { leesTotaal } from './kasboek'
import { huisVan, map } from './map'
import { isNodeWeg } from './node'
import { leesPerVerzoek, moetPerVerzoek } from './perverzoek'
import { perVerzoek } from './perverzoek-meting'
import { leesTerugkijk, terugKop } from './rapport'
import { spaarBeeld } from './spaar'
import { toonSpaar } from './spaarboek'
import { t as tr } from './taal'
import { terugkijk } from './terugkijk'

// The look-back report (rapport.ts): a script reads the person's own chat logs of the last seven days; it can take half a minute.
async function terugPad($: EngineInterface) {
  return `${await map($)}/LeanMap/terugkijk${await eigen($)}.json`
}
export async function leesTerug($: EngineInterface) {
  return leesTerugkijk(await $.fs.read(await terugPad($)).catch(() => ''))
}

// Shared with other files: read and set as achterafStaat.<name>.
export const achterafStaat = {
  terugBezig: false,
}

export async function rekenTerug($: EngineInterface) {
  if (achterafStaat.terugBezig) return null
  achterafStaat.terugBezig = true
  try {
    // Without Node.js the module counts the same (terugkijk.ts); with node the script does it outside the plugin's own process.
    if (await isNodeWeg($)) await terugkijk($, { days: 7, projecten: `${await huisVan($)}/.claude/projects`, uit: await terugPad($) })
    else await $.process.run(['node', `${$.plugin.root}/hooks/terugkijk.mjs`, '7', '--uit', await terugPad($)], { timeoutMs: 300_000 })

    return await leesTerug($)
  } catch {
    return null
  } finally {
    achterafStaat.terugBezig = false
  }
}
// What one request cost before the plugin and since (perverzoek.mjs over the person's own chat logs, at most once an hour, in the background).
// Information only: never added to the savings and never part of the share taken off the credit.
async function perVerzoekPad($: EngineInterface) {
  return `${await map($)}/LeanMap/perverzoek${await eigen($)}.json`
}
export async function leesPV($: EngineInterface) {
  return leesPerVerzoek(await $.fs.read(await perVerzoekPad($)).catch(() => ''))
}
// Reading files as images (beeld), counted since the start: how often, and the image tokens against the same text as tokens (calculated).
export async function leesBeeldTel($: EngineInterface) {
  try {
    const o = JSON.parse(await $.fs.read(`${await map($)}/LeanMap/beeld-tel${await eigen($)}.json`)) as { n?: unknown; inG?: unknown; inZ?: unknown }
    const [n, inG, inZ] = [o.n, o.inG, o.inZ]

    return typeof n === 'number' && typeof inG === 'number' && typeof inZ === 'number' && [n, inG, inZ].every(x => Number.isFinite(x) && x >= 0) && n > 0 ? { n, inG, inZ } : null
  } catch {
    return null
  }
}
// A single command (`claude -p`): nobody sees the reports there, and Claude Code waits at the end until a script the plugin started is done.
// The reports are then made by the first ordinary chat. The app and the SDK say isInteractive false as well, so only this name tells them apart.
async function isLosseOpdracht($: EngineInterface) {
  return (await $.env.get('CLAUDE_CODE_ENTRYPOINT').catch(() => undefined)) === 'sdk-cli'
}
let pvBezig = false
export async function perVerzoekBij($: EngineInterface) {
  if (pvBezig || (await isLosseOpdracht($))) return
  const sinds = spaarBeeld(await toonSpaar($), '9999-12-31').sinds
  if (!moetPerVerzoek(await leesPV($), await $.clock.now(), sinds)) return
  pvBezig = true
  try {
    // Without Node.js the module counts the same (perverzoek-meting.ts).
    if (await isNodeWeg($)) await perVerzoek($, { sinds, projecten: `${await huisVan($)}/.claude/projects`, uit: await perVerzoekPad($) })
    else await $.process.run(['node', `${$.plugin.root}/hooks/perverzoek.mjs`, '--sinds', sinds, '--uit', await perVerzoekPad($)], { timeoutMs: 600_000 })
  } finally {
    pvBezig = false
  }
}
// The very first start on this computer (no cash book and no report yet): the report is made once, in the background, and shown in one line.
export async function eersteStart($: EngineInterface) {
  if (await isLosseOpdracht($)) return
  if ((await leesTotaal($)) !== null || (await $.fs.read(await terugPad($)).then(() => true, () => false))) return
  const t = await rekenTerug($)
  if (!t || t.chats === 0) return
  const zin = `tokensaver.ai: ${terugKop(t)} ${tr('(berekend). Meer in /tokensaver instellingen.', '(calculated). More in /tokensaver settings.')}`
  $.ui.toast(zin)
  $.ui.log(zin)
}
