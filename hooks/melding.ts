// Sends the counted errors and actions (meld.ts) with what is known of this computer, and shows the notice about it once.
import type { EngineInterface } from 'claude-code'
import { lmVan } from './map'
import { stuur } from './meld'
import type { Kop } from './meld'
import { nodeStaat } from './node'
import { t as tr } from './taal'

// What a report carries about the computer (kop), no id: the plugin version (read once), Claude Code's version, the surface, the platform,
// node (the version the start check found) and python (the command that found Pillow). The start check fills in node and python.
let pluginVersie: string | undefined

// Shared with other files: read and set as meldingStaat.<name>.
export const meldingStaat = {
  meldSurface: '',
}

async function pluginVersieVan($: EngineInterface) {
  pluginVersie ??= await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`).then(t => String((JSON.parse(t) as { version?: unknown }).version ?? '').slice(0, 20)).catch(() => '')
  return pluginVersie
}
async function meldKop($: EngineInterface): Promise<Kop> {
  return ({
  v: await pluginVersieVan($),
  cc: await $.session.version().then(x => x.version, () => ''),
  s: meldingStaat.meldSurface,
  os: await $.session.info().then(i => i.platform ?? '', () => ''),
  node: nodeStaat.nodeVersie,
  py: (await nodeStaat.pythonVinden)?.join(' ') ?? '',
})
}
// Sends the counts: at most once an hour, or at once when forced (the end of a session). Never throws.
export async function meldStuur($: EngineInterface, forceer = false) {
  return stuur($, await lmVan($), await meldKop($), forceer)
}
// The notice, once per computer (meld-gemeld), in the chosen language, shown as the Node.js notice is.
export async function meldMelding($: EngineInterface) {
  const merk = `${await lmVan($)}/meld-gemeld`
  if (await $.fs.read(merk).then(() => true, () => false)) return
  $.ui.toast(tr(
    'tokensaver.ai stuurt anonieme foutmeldingen en gebruikstellingen met een willekeurig installatienummer (nooit bestandsinhoud, chattekst of account) om de plugin te verbeteren. Uitzetten: /tokensaver meld uit',
    'tokensaver.ai sends anonymous error reports and usage counts with a random install number (never file contents, chat text or your account) to improve the plugin. Turn off: /tokensaver reports off',
  ))
  await $.fs.write(merk, '1').catch(() => undefined)
}
