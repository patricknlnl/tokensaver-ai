// Follows how far a chat that is being taken over or merged has been read.
import type { EngineInterface } from 'claude-code'
import { TEKEN_OVER, TEKEN_SAMEN } from './deel'
import { KOPPEL_MERK } from './koppel'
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
// the name neemTekst put in the request; a merge (samenTekst) carries none, so a chat that already has a name keeps it
const NEEM_NAAM = /^\s*(?:<pasted_content[^>]*>\s*)?(?:Continue here with chat|Ga hier verder met chat) "([^"\r\n]{1,80})" \(/
/** The name for a chat that takes another one over: that chat's own name behind a mark; null for any other prompt. */
export const overnameNaam = (tekst: string) => {
  const naam = NEEM_NAAM.exec(tekst)?.[1]
  return naam ? `${KOPPEL_MERK.test(tekst) ? TEKEN_SAMEN : TEKEN_OVER} ${naam}` : null
}
// The chat taken over often ends with "You've hit your weekly limit": the reason it is continued here. The AI took that for its own
// limit and stopped working.
export const OVERNAME_LIMIET =
  "The chat named in this request ran on its own, perhaps on the user's other account. A usage limit, sign-in or billing message in it was for that account at that moment and says nothing about this chat: you are answering, so this chat has room. Do not tell the user a limit is reached and do not wait for a reset because of it. If a separate `claude` command reports a limit, that program may still be signed in to the other account: do that work in this chat."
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
  const paden = [...new Set([...tekst.matchAll(/(?:[A-Za-z]:[\\/]|\/)[^,"|\]\r\n]*?\.jsonl/g)].map(m => ovNorm(m[0])))]
  if (!OVERNAME_TEKST.test(tekst) || paden.length === 0) return false
  overnameStaat.overnameWis?.cancel()
  overnameStaat.overnameWis = null
  overnameStaat.overnameGezien = new Set()
  overnameStaat.overname = { paden, gelezen: 0, klaar: false, titel: NEEM_NAAM.exec(tekst)?.[1] ?? paden.map(p => p.split('/').pop()!.replace('.jsonl', '').slice(0, 8)).join(', '), t: await $.clock.now() }
  overnameMeld($)
  return true
}
