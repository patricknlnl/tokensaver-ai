// Follows how far a chat that is being taken over or merged has been read.
import type { EngineInterface } from 'claude-code'
import { t as tr } from './taal'

// Shared with other files: read and set as overnameStaat.<name>.
export const overnameStaat = {
  // A chat being taken over or merged (the prompt text of neemTekst / samenTekst): the .jsonl paths it names, how many the AI has read,
  // and when it is done. Shown above the prompt and in the terminal; cleared 8 s after the turn ends.
  overname: null as { paden: string[]; gelezen: number; klaar: boolean; titel: string; t: number } | null,
  overnameGezien: new Set<string>(),
  overnameWis: null as { cancel: () => void } | null,
}

const OVERNAME_TEKST = /Continue here with chat|Ga hier verder met chat|Merge the chats|Voeg de chats/
export const ovNorm = (s: string) => s.replaceAll('\\\\', '/').replaceAll('\\', '/')
export function overnameMeld($: EngineInterface) {
  const o = overnameStaat.overname
  if (!o) return
  const n = o.paden.length
  if (o.klaar) $.ui.status(tr(`tokensaver.ai: chat overnemen — klaar: chat overgenomen`, `tokensaver.ai: taking over chat — done: chat taken over`))
  else $.ui.status(tr(`tokensaver.ai: chat overnemen — ${o.gelezen} van ${n} gelezen`, `tokensaver.ai: taking over chat — ${o.gelezen} of ${n} read`))
  $.ui.invalidate('ui.render')
}
export async function overnameZet($: EngineInterface, tekst: string) {
  const paden = [...new Set([...tekst.matchAll(/[^\s,"]+\.jsonl/g)].map(m => ovNorm(m[0])))]
  if (!OVERNAME_TEKST.test(tekst) || paden.length === 0) return
  overnameStaat.overnameWis?.cancel()
  overnameStaat.overnameWis = null
  overnameStaat.overnameGezien = new Set()
  overnameStaat.overname = { paden, gelezen: 0, klaar: false, titel: paden.map(p => p.split('/').pop()!.replace('.jsonl', '').slice(0, 8)).join(', '), t: await $.clock.now() }
  overnameMeld($)
}
