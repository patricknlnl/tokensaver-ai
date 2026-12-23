// The numbers of the band above the prompt and of /tokensaver: measured and put into words.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Stand } from '../types'
import { isMeerAccounts } from './account'
import { bedrag, datum, tokens, vandaag } from './getallen'
import { kasboekStaat, laadKas, leesTotaal, van } from './kasboek'
import { chatId } from './map'
import { spaarBeeld, voegSpaar } from './spaar'
import { spaarboekStaat, toonSpaar } from './spaarboek'
import { t as tr } from './taal'

const LEEG: Stand = { chatIn: 0, chatUit: 0, chatBeeld: 0, totIn: 0, totUit: 0, totBeeld: 0, chatUsd: 0, totUsd: 0, sinds: '' }
const stand = atom({ plugin: 'tokensaver-ai', key: 'stand' } as const, LEEG, { shape: 'stand-2' })
// The engine reads an atom only in the file that names it: other files read it through this.
export async function leesTelstand($: EngineInterface): Promise<Stand> {
  return read($, stand)
}
// The sum of all chats (of this account): what the file holds plus what this chat has not yet added to it.
async function meetTotaal($: EngineInterface) {
  const [tot, t, perAccount] = await Promise.all([van($, ''), leesTotaal($), isMeerAccounts($)])
  const g = await laadKas($)

  // the dollars from the day book, as the panel shows them: one source, so both give the same amount; the cash files (t) keep the
  // per-chat rows, and are the fallback before the day book has a day
  const sb = spaarBeeld(voegSpaar(await toonSpaar($), spaarboekStaat.spaar), await vandaag($))
  // one definition, in the band and as the panel's main number: what tokensaver's own technique counted live (eigen), never a setting
  const boekUsd = sb.totaal.eigen.api + sb.totaal.eigen.abo + sb.totaal.eigen.onbekend
  const heeftBoek = sb.sinds !== ''

  return { totIn: tot.in, totUit: tot.uit, totBeeld: tot.beeld, totUsd: heeftBoek ? boekUsd : (t?.usd ?? 0) + g.usd - kasboekStaat.inTotaal - (g.modelUsd ?? 0), sinds: heeftBoek ? sb.sinds : (t?.sinds ?? g.sinds), ...(perAccount ? { perAccount } : {}) }
}
export async function meet($: EngineInterface): Promise<Stand> {
  const [chat, tot] = await Promise.all([van($, `-${await chatId($)}`), meetTotaal($)])

  return { chatIn: chat.in, chatUit: chat.uit, chatBeeld: chat.beeld, chatUsd: (await laadKas($)).usd - ((await laadKas($)).modelUsd ?? 0), ...tot }
}
// Dollars at the official API prices: what the tokens left out would have cost to write to and read from the cache.
// the band above the prompt: short, the amounts only (the token count is in /tokensaver and in the panel)
// The sum is of the chats of one Claude account. With one account on the computer that is all chats; with more, the name says whose.
const alle = (x: Stand) => (x.perAccount ? tr('dit account', 'this account') : tr('alle chats', 'all chats'))
export const balk = (isUit: boolean, x: Stand) =>
  tr(
    `${isUit ? 'uit' : 'aan'} · deze chat ${bedrag(x.chatUsd)} · ${alle(x)} ${bedrag(x.totUsd)}${x.sinds ? ` sinds ${datum(x.sinds)}` : ''}`,
    `${isUit ? 'off' : 'on'} · this chat ${bedrag(x.chatUsd)} · ${alle(x)} ${bedrag(x.totUsd)}${x.sinds ? ` since ${datum(x.sinds)}` : ''}`,
  )
export const cijfers = (x: Stand) =>
  tr(
    `deze chat ${bedrag(x.chatUsd)} (${tokens(x.chatIn + x.chatUit)}) · ${alle(x)} ${bedrag(x.totUsd)}${x.sinds ? ` sinds ${datum(x.sinds)}` : ''}`,
    `this chat ${bedrag(x.chatUsd)} (${tokens(x.chatIn + x.chatUit)}) · ${alle(x)} ${bedrag(x.totUsd)}${x.sinds ? ` since ${datum(x.sinds)}` : ''}`,
  )
// Reads the counters again and shows them; true when this chat's numbers changed.
export async function ververs($: EngineInterface) {
  const nu = await meet($)
  const was = await read($, stand)
  if (JSON.stringify(was) !== JSON.stringify(nu)) await update($, stand, () => nu)
  $.ui.status(`tokensaver.ai: ${bedrag(nu.chatUsd)}`)
  return was.chatIn !== nu.chatIn || was.chatUit !== nu.chatUit
}
// Every ten seconds: what the other chats saved meanwhile, so every chat of an account shows the same sum. Until 0.61.1 the band
// kept the sum of the end of its chat's last turn, and a chat at rest showed an old one. This chat's own numbers stay as they were:
// ververs brings those at the end of its turn, and says them in the log.
export async function verversTotaal($: EngineInterface) {
  const tot = await meetTotaal($)
  const was = await read($, stand)
  const { perAccount: _oud, ...rest } = was
  const naar: Stand = { ...rest, ...tot }
  if (JSON.stringify(was) !== JSON.stringify(naar)) await update($, stand, ({ perAccount: _weg, ...nu }) => ({ ...nu, ...tot }))
}
