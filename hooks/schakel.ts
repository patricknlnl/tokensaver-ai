// Turns the saver on or off for the person and puts it into words.
import type { EngineInterface } from 'claude-code'
import { aanuitStaat, zetUit } from './aanuit'
import { ververs } from './balk'
import { bestand } from './map'
import { t as tr } from './taal'
import { zetVenster } from './vensterkeus'

export async function zet($: EngineInterface, nieuw: boolean) {
  await $.fs.write(await bestand($), nieuw ? '1' : '0')
  aanuitStaat.uitNu = nieuw
  await zetUit($, () => nieuw)
  await ververs($).catch(() => false)
  await zetVenster($).catch(() => undefined) // off puts back the compaction window there was without the plugin
}
export const tekst = (isUit: boolean) => (isUit ? tr('tokensaver.ai staat UIT (alle chats).', 'tokensaver.ai is OFF (all chats).') : tr('tokensaver.ai staat AAN (alle chats).', 'tokensaver.ai is ON (all chats).'))
